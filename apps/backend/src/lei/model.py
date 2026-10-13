"""The only module that imports ``anthropic``.

The key lives here and nowhere else; ``tests/boundaries.test.ts`` pins that no
other file in the repository names the provider. Everything above this module
talks to a ``ModelClient`` and can be tested with a double.

Hard-won API facts this module encodes (each was a live 400 or a blank card once):

- Haiku 4.5 rejects ``thinking``, ``output_config.effort``, ``fallbacks`` and
  ``betas`` outright; they are Claude 5 features. ``request_body`` gates them on
  the model and ``tests/test_model_request.py`` pins which model gets what.
- Structured outputs reject ``$ref`` outside ``$defs``, min/max bounds and tuple
  items. ``to_output_schema`` inlines the defs and strips the bounds; the
  pipeline re-validates against the original pydantic model.
- One ``cache_control`` breakpoint, on the system block, and only when the spec
  asks for it: Haiku 4.5's minimum cacheable prefix is 4096 tokens, which the
  registrar prompt never reaches.
- ``fallbacks: "default"`` needs ``betas: ["server-side-fallback-2026-07-01"]``,
  and both only exist on ``client.beta.messages.create`` (SDK 1.2.x).
- A mid-conversation ``role: "system"`` message works on Opus 5, not on Haiku,
  so the repair note changes channel per model.
- A refusal is HTTP 200 with ``stop_reason: "refusal"``; it is a result, not an
  exception.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import TYPE_CHECKING, Protocol

import anthropic
from pydantic import BaseModel

if TYPE_CHECKING:
    from .prompts import PromptSpec

FALLBACK_BETA = "server-side-fallback-2026-07-01"

# Models that take adaptive thinking, effort, fallbacks and role:"system" turns.
_CLAUDE_5_PREFIXES = ("claude-opus-5", "claude-sonnet-5", "claude-fable-5")

# Keywords the structured-output validator rejects, plus pydantic decoration.
_STRIPPED_KEYWORDS = frozenset(
    {
        "minLength",
        "maxLength",
        "pattern",
        "format",
        "minimum",
        "maximum",
        "exclusiveMinimum",
        "exclusiveMaximum",
        "multipleOf",
        "minItems",
        "maxItems",
        "uniqueItems",
        "minProperties",
        "maxProperties",
        "default",
        "title",
    }
)

# Keys whose values are name -> schema maps; the names themselves are never filtered.
_SCHEMA_MAPS = frozenset({"properties", "$defs", "definitions"})


def is_claude5(model: str) -> bool:
    return model.startswith(_CLAUDE_5_PREFIXES)


def _inline_refs(node: object, defs: dict) -> object:
    """Replace every ``$ref`` with its definition. None of our schemas are
    recursive, so this terminates."""
    if isinstance(node, list):
        return [_inline_refs(item, defs) for item in node]
    if not isinstance(node, dict):
        return node
    if "$ref" in node:
        name = node["$ref"].split("/")[-1]
        merged = {**defs[name], **{k: v for k, v in node.items() if k != "$ref"}}
        return _inline_refs(merged, defs)
    return {k: _inline_refs(v, defs) for k, v in node.items()}


def _sanitize(node: object) -> object:
    if isinstance(node, list):
        return [_sanitize(item) for item in node]
    if not isinstance(node, dict):
        return node
    out: dict = {}
    for key, value in node.items():
        if key in _STRIPPED_KEYWORDS:
            continue
        if key in _SCHEMA_MAPS and isinstance(value, dict):
            out[key] = {name: _sanitize(sub) for name, sub in value.items()}
        else:
            out[key] = _sanitize(value)
    if out.get("type") == "object" or "properties" in out:
        out["additionalProperties"] = False
    return out


def to_output_schema(model: type[BaseModel]) -> dict:
    """pydantic model -> the JSON Schema handed to ``output_config.format``."""
    raw = model.model_json_schema()
    defs = raw.pop("$defs", {})
    return _sanitize(_inline_refs(raw, defs))  # type: ignore[return-value]


def request_body(spec: PromptSpec, *, repair_note: str | None = None) -> dict:
    """Exactly what ``client.beta.messages.create`` would be called with. Pure."""
    system: dict = {"type": "text", "text": spec.system}
    if spec.cache:
        system["cache_control"] = {"type": "ephemeral"}
    messages: list[dict] = [{"role": "user", "content": spec.user}]
    claude5 = is_claude5(spec.model)
    if repair_note:
        messages.append({"role": "system" if claude5 else "user", "content": repair_note})
    output_config: dict = {
        "format": {"type": "json_schema", "schema": to_output_schema(spec.schema)},
    }
    body: dict = {
        "model": spec.model,
        "max_tokens": spec.max_tokens,
        "system": [system],
        "messages": messages,
        "output_config": output_config,
    }
    if claude5:
        body["thinking"] = {"type": "adaptive"}
        if spec.effort:
            output_config["effort"] = spec.effort
        body["betas"] = [FALLBACK_BETA]
        body["fallbacks"] = "default"
    return body


@dataclass(frozen=True)
class Usage:
    input_tokens: int = 0
    output_tokens: int = 0
    cache_read_input_tokens: int = 0
    cache_creation_input_tokens: int = 0


@dataclass(frozen=True)
class ModelResult:
    text: str | None
    stop_reason: str | None
    refused: bool
    usage: Usage
    model: str


class ModelClient(Protocol):
    """Injectable so the pipeline and the evals run without a key or a network."""

    def complete(self, spec: PromptSpec, *, repair_note: str | None = None) -> ModelResult: ...


class UpstreamError(Exception):
    """The SDK raised. Carries the status only; never a body."""

    def __init__(self, status: int | None) -> None:
        super().__init__(f"upstream {status if status is not None else 'connection'}")
        self.status = status

    @property
    def retryable(self) -> bool:
        return self.status is None or self.status in (408, 409, 429) or self.status >= 500


class AnthropicClient:
    def __init__(self, api_key: str | None = None) -> None:
        # None lets the SDK resolve ANTHROPIC_API_KEY / an `ant auth` profile.
        self._client = anthropic.Anthropic(api_key=api_key)

    def complete(self, spec: PromptSpec, *, repair_note: str | None = None) -> ModelResult:
        try:
            response = self._client.beta.messages.create(
                **request_body(spec, repair_note=repair_note)
            )
        except anthropic.APIStatusError as e:
            raise UpstreamError(e.status_code) from e
        except anthropic.APIError as e:
            raise UpstreamError(None) from e

        u = getattr(response, "usage", None)
        usage = Usage(
            input_tokens=getattr(u, "input_tokens", 0) or 0,
            output_tokens=getattr(u, "output_tokens", 0) or 0,
            cache_read_input_tokens=getattr(u, "cache_read_input_tokens", 0) or 0,
            cache_creation_input_tokens=getattr(u, "cache_creation_input_tokens", 0) or 0,
        )
        stop_reason = getattr(response, "stop_reason", None)
        refused = stop_reason == "refusal"
        text = None
        if not refused:
            text = "".join(
                block.text for block in response.content if getattr(block, "type", None) == "text"
            )
        return ModelResult(
            text=text,
            stop_reason=stop_reason,
            refused=refused,
            usage=usage,
            model=getattr(response, "model", None) or spec.model,
        )
