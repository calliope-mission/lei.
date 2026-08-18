"""The only place in the codebase that talks to Anthropic.

Neither ``apps/web`` nor ``apps/gateway`` may import the SDK or name the
provider — ``tests/boundaries.test.ts`` asserts that, and pins that the only
``import anthropic`` in the repository lives in this file. The API key lives
here and nowhere else, which is the whole reason the private backend exists.

Ported from the retired ``apps/backend/src/model.ts`` (2026-08-18).
"""

from dataclasses import dataclass
from typing import Protocol

import anthropic
from pydantic import BaseModel

from .prompts import PromptSpec

# Keywords the structured-output validator rejects (length, size and numeric
# bounds). They are stripped from the wire schema and still enforced client
# side: the pipeline validates every response against the original pydantic
# model, with one repair retry.
_UNSUPPORTED_KEYWORDS = {
    "minLength",
    "maxLength",
    "pattern",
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
    # pydantic decoration with no meaning to the validator.
    "title",
}

# Keys whose values are name→schema maps, where names must never be filtered.
_SCHEMA_MAPS = {"properties", "$defs", "definitions"}


def _inline_refs(node: object, defs: dict) -> object:
    """pydantic dedupes reused models into `$ref: "#/$defs/X"`. The refs are
    legal, but inlining them keeps the wire schema identical in spirit to the
    TS version (zod-to-json-schema with $refStrategy 'none') and lets the
    parity test assert `$ref` never reaches the API. None of our schemas are
    recursive, so inlining terminates."""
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
        if key in _UNSUPPORTED_KEYWORDS:
            continue
        if key in _SCHEMA_MAPS and isinstance(value, dict):
            out[key] = {name: _sanitize(sub) for name, sub in value.items()}
        else:
            out[key] = _sanitize(value)
    return out


def to_output_schema(schema: type[BaseModel]) -> dict:
    """pydantic model → the JSON Schema handed to ``output_config.format``."""
    raw = schema.model_json_schema()
    defs = raw.pop("$defs", {})
    inlined = _inline_refs(raw, defs)
    return _sanitize(inlined)  # type: ignore[return-value]


@dataclass(frozen=True)
class ModelUsage:
    input_tokens: int = 0
    output_tokens: int = 0
    cache_read_tokens: int = 0
    cache_write_tokens: int = 0


@dataclass(frozen=True)
class ModelResult:
    # 'ok' | 'refused'. `stop_reason: "refusal"` is an HTTP 200, not an error:
    # Opus 5 runs safety classifiers and this app's content is deliberately
    # intimacy-adjacent, so benign requests will occasionally trip them. Code
    # that reads content[0] unconditionally renders a blank card at exactly the
    # moment the product is being judged.
    status: str
    text: str = ""
    category: str | None = None
    usage: ModelUsage = ModelUsage()


class ModelClient(Protocol):
    """Injectable so the pipeline can be tested without a key or a network."""

    def complete(self, spec: PromptSpec, extra_note: str | None = None) -> ModelResult: ...


# Mid-conversation `role: "system"` messages are supported on Opus 5 (no beta
# header) and preserve the cached prefix. Haiku does not support them, so the
# extract function's repair note travels as user text instead — same content,
# different channel. (The TS version sent role:"system" unconditionally; on
# Haiku that would have been a 400 the first time an extract repair fired.)
_MID_SYSTEM_MODELS = {"claude-opus-5"}

# Adaptive thinking AND the effort parameter are both Claude 5 features. Sending
# either to Haiku 4.5 is a hard 400 — "adaptive thinking is not supported on this
# model", then "This model does not support the effort parameter" — which is what
# the web app hit the first time `extractObservations` ran against a real key
# (2026-08-18). It is the only one of the five functions routed to Haiku, and so
# the only one no live run had ever exercised: the eval harness covers the four
# generative functions, and extraction had never left a test double.
#
# Effort is therefore advisory, not guaranteed. Extraction is mechanical work, so
# losing depth control on it costs nothing; the alternative was moving it to
# Sonnet 5 and paying more for a job Haiku already does.
_CLAUDE_5_MODELS = {"claude-opus-5", "claude-sonnet-5"}


def request_extras(spec: PromptSpec) -> dict:
    """The per-model half of the request body.

    Split out so `tests/test_model_request.py` can pin it without a key or a
    network — the shape of this dict is what a 400 from the API is made of, and
    the only previous check on it was a live call that four of the five
    functions happened to make.

    `output_config.format` is unconditional: structured output is the contract
    the pipeline validates against, and every model in `AiModel` supports it.
    """
    output_config: dict = {
        "format": {"type": "json_schema", "schema": to_output_schema(spec.schema)},
    }
    extras: dict = {"output_config": output_config}

    if spec.model in _CLAUDE_5_MODELS:
        # budget_tokens is rejected on the 5 series, as are temperature/top_p/
        # top_k. Depth is controlled by effort alone.
        extras["thinking"] = {"type": "adaptive"}
        output_config["effort"] = spec.effort
        # Server-side fallback by refusal category rather than a pinned model,
        # so there is no migration owed when a pinned fallback is deprecated.
        # Also Claude 5 only: Haiku 4.5 answers `fallbacks` with a 400.
        extras["betas"] = ["server-side-fallback-2026-07-01"]
        extras["fallbacks"] = "default"

    return extras


class AnthropicClient:
    def __init__(self, api_key: str) -> None:
        self._client = anthropic.Anthropic(api_key=api_key)

    def complete(self, spec: PromptSpec, extra_note: str | None = None) -> ModelResult:
        messages: list[dict] = [{"role": "user", "content": spec.user}]
        if extra_note:
            # Voice re-injection for the repair retry, appended *after* the
            # turn so the cached prefix survives.
            role = "system" if spec.model in _MID_SYSTEM_MODELS else "user"
            messages.append({"role": role, "content": extra_note})

        response = self._client.beta.messages.create(
            model=spec.model,
            max_tokens=spec.max_tokens,
            **request_extras(spec),
            system=[
                {
                    "type": "text",
                    "text": spec.system,
                    # The cache breakpoint. spec.system is byte-identical per
                    # kind — tests/test_prompts.py asserts it — so this is a
                    # read on every call after the first.
                    "cache_control": {"type": "ephemeral"},
                }
            ],
            messages=messages,
        )

        usage = ModelUsage(
            input_tokens=getattr(response.usage, "input_tokens", 0) or 0,
            output_tokens=getattr(response.usage, "output_tokens", 0) or 0,
            cache_read_tokens=getattr(response.usage, "cache_read_input_tokens", 0) or 0,
            cache_write_tokens=getattr(response.usage, "cache_creation_input_tokens", 0) or 0,
        )

        if response.stop_reason == "refusal":
            details = getattr(response, "stop_details", None)
            return ModelResult(
                status="refused",
                category=getattr(details, "category", None) if details else None,
                usage=usage,
            )

        text = "".join(block.text for block in response.content if block.type == "text")
        return ModelResult(status="ok", text=text, usage=usage)
