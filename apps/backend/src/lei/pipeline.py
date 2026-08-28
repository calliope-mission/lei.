"""The request pipeline, in one readable place:

    floor → build_prompt → call → parse → lint → repair once → ship better-of-two

The ordering is the point. The floor runs *before* the model, on the new free
text only, so a message describing coercion or a medical emergency never
reaches the character. The lint runs *after*, with exactly one repair: a second
retry costs more latency than it buys, so the better of the two ships.

Telemetry leaves on every exit, through ``redact_telemetry``; the event carries
enums and numbers and nothing he typed.
"""

import json
import time
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any, Literal, get_args

from pydantic import BaseModel

from .floor.engine import check_floor
from .lint.engine import describe_violations, lint_voice
from .lint.types import Violation
from .model import ModelClient, ModelResult, UpstreamError
from .prompts import HAIKU, OPUS, build_prompt
from .schemas import (
    AiResponse,
    BlockedResponse,
    ChatTurn,
    GenerateRequest,
    OkResponse,
    StopReason,
    redact_telemetry,
)
from .voice import voice

# Read by the model, never by him. The repair channel is the model layer's call
# (role:system on Opus 5, user text on Haiku).
SCHEMA_REPAIR = (
    "The previous answer did not match the JSON schema. "
    "Return the same idea as valid JSON only, nothing around it."
)
LINT_REPAIR = (
    "The previous answer broke these voice rules: {rules}. "
    "Rewrite it without them — same idea, same JSON shape."
)

_STOP_REASONS = frozenset(get_args(StopReason))


@dataclass(frozen=True)
class Failure:
    code: Literal["invalid", "refused", "upstream"]


def _new_text(req: GenerateRequest) -> str | None:
    """The free text he just typed, if any. Only this is screened: the rest of
    the request was screened when it was typed."""
    if req.kind == "chat":
        return req.message
    if req.kind == "extract":
        return req.answer
    return None


def _parse(schema: type[BaseModel], text: str | None) -> BaseModel | None:
    """Structured outputs make a stray fence rare; slicing to the outer braces
    survives one for free."""
    if text is None:
        return None
    first, last = text.find("{"), text.rfind("}")
    if first == -1 or last == -1:
        return None
    try:
        return schema.model_validate(json.loads(text[first : last + 1]))
    except Exception:
        return None


def _lint(kind: str, out: Any, lang: str) -> list[Violation]:
    """The strings he will read, on the surface he reads them. Extracted
    observations are stored lines, not her speaking: the ui surface."""
    if kind == "tip":
        pairs = [(out.title, "tip"), (out.body, "tip")]
    elif kind == "chat":
        pairs = [(out.text, "chat")]
    elif kind == "portrait":
        pairs = [(out.text, "tip")]
    else:
        pairs = [(o.text, "ui") for o in out.observations]
    return [v for text, surface in pairs for v in lint_voice(text, lang, surface=surface)]


def run_pipeline(
    req: GenerateRequest,
    *,
    client: ModelClient,
    ui_lang: str,
    emit: Callable[[dict], None],
) -> AiResponse | Failure:
    started = time.monotonic()
    cycle = getattr(req, "cycle", None)
    event: dict[str, Any] = {
        "kind": req.kind,
        "lang": req.lang,
        "model": HAIKU if req.kind == "extract" else OPUS,
        "phase": cycle.phase if cycle else None,
        "band": cycle.band if cycle else "any",
        "effort": None,
        "outcome": "ok",
        "stopReason": None,
        "inputTokens": 0,
        "outputTokens": 0,
        "cacheReadTokens": 0,
        "cacheWriteTokens": 0,
        "latencyMs": 0,
        "lintRules": 0,
        "retried": False,
        "portraitChars": len(req.personal.portrait or ""),
    }

    def finish(outcome: str) -> None:
        event["outcome"] = outcome
        event["latencyMs"] = int((time.monotonic() - started) * 1000)
        emit(redact_telemetry(event))

    # ── The floor. Before the model, always. ─────────────────────────────────
    new_text = _new_text(req)
    if new_text is not None:
        verdict = check_floor(new_text, ui_lang)
        if verdict.status == "blocked":
            finish("blocked")
            # Ships verbatim: the floor firing is the intended answer.
            return BlockedResponse(
                status="blocked",
                category=verdict.category,  # type: ignore[arg-type]
                text=verdict.response or "",
            )

    spec = build_prompt(req)
    event["model"], event["effort"] = spec.model, spec.effort

    def attempt(note: str | None = None) -> ModelResult:
        r = client.complete(spec, repair_note=note)
        event["inputTokens"] += r.usage.input_tokens
        event["outputTokens"] += r.usage.output_tokens
        event["cacheReadTokens"] += r.usage.cache_read_input_tokens
        event["cacheWriteTokens"] += r.usage.cache_creation_input_tokens
        event["stopReason"] = r.stop_reason if r.stop_reason in _STOP_REASONS else None
        return r

    try:
        result = attempt()
        parsed = _parse(spec.schema, result.text)
        if parsed is None and not result.refused:
            event["retried"] = True
            result = attempt(SCHEMA_REPAIR)
            parsed = _parse(spec.schema, result.text)
    except UpstreamError:
        finish("upstream")
        return Failure("upstream")

    if result.refused:
        finish("refused")
        if req.kind == "chat":
            # A blank card here lands at exactly the moment the product is
            # being judged. The character declines instead.
            line = ChatTurn(text=voice(req.lang).REFUSALS[0], deflect=True, closeTopic=None)
            return OkResponse(status="ok", kind="chat", output=line.model_dump())
        return Failure("refused")
    if parsed is None:
        finish("invalid")
        return Failure("upstream")

    # ── The lint. One repair, then ship the better of the two. ───────────────
    violations = _lint(req.kind, parsed, req.lang)
    if violations and not event["retried"]:
        event["retried"] = True
        try:
            again = attempt(LINT_REPAIR.format(rules=describe_violations(violations)))
            fixed = _parse(spec.schema, again.text)
            if fixed is not None:
                after = _lint(req.kind, fixed, req.lang)
                if len(after) <= len(violations):
                    parsed, violations = fixed, after
        except UpstreamError:
            pass  # a valid answer is already in hand; ship it
    event["lintRules"] = len(violations)
    finish("ok")
    return OkResponse(status="ok", kind=req.kind, output=parsed.model_dump())
