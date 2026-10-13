"""The request pipeline, in one readable place:

    floor → swap → build_prompt → call → parse → lint → repair once → ship better-of-two → unswap

The ordering is the point. The floor runs *before* the model, on the new free
text only, so a message describing coercion or a medical emergency never
reaches the character. The lint runs *after*, with exactly one repair: a second
retry costs more latency than it buys, so the better of the two ships.

Between the floor and the prompt, ``pseudo.swap`` replaces her name, other
people's names, addresses and contact details with fakes; ``unswap`` puts them
back in what he reads. The model never sees them (``docs/plans/done/pseudonymize.md``).

Telemetry leaves on every exit, through ``redact_telemetry``; the event carries
enums and numbers and nothing he typed.
"""

import json
import re
import time
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any, Literal, get_args

from pydantic import BaseModel, ValidationError

from .floor.engine import check_floor
from .lint.engine import HARD_RULES, describe_violations, lint_voice
from .lint.types import Violation
from .model import ModelClient, ModelResult, UpstreamError
from .prompts import HAIKU, OPUS, build_prompt
from .pseudo import swap, unswap
from .schemas import (
    AiResponse,
    BlockedResponse,
    ChatTurn,
    GenerateRequest,
    OkResponse,
    StopReason,
    redact_telemetry,
)
from .trace import span, span_id
from .voice import voice

# Read by the model, never by him. The repair channel is the model layer's call
# (role:system on Opus 5, user text on Haiku). The schema note names the exact
# field and bound: the wire schema loses maxLength (``to_output_schema``), so
# "did not match the schema" alone sent the model back to write the same
# length again. It is followed by the request language's JSON_ONLY line.
SCHEMA_REPAIR = {
    "es": (
        "La respuesta anterior no cumplía el esquema JSON — {why}. "
        "Devuelve la misma idea, corregida."
    ),
    "en": (
        "The previous answer did not match the JSON schema — {why}. "
        "Return the same idea, corrected."
    ),
    "it": (
        "La risposta precedente non rispettava lo schema JSON — {why}. "
        "Restituisci la stessa idea, corretta."
    ),
}
LINT_REPAIR = (
    "The previous answer broke these voice rules: {rules}. "
    "Rewrite it without them — same idea, same JSON shape."
)

_STOP_REASONS = frozenset(get_args(StopReason))

# The one free-text field per kind that may be sentence-trimmed as a last
# resort when the repaired answer is still over its cap by at most this much.
# Beyond it the answer is invalid: a clean sentence cut beats a blank card, a
# half card does not.
_TRIMMABLE = {"tip": "body", "chat": "text", "portrait": "text"}
_SOFT_MARGIN = 1.15
_SENTENCE_END = re.compile(r"[.!?…]+[\"»”)]?(?=\s)")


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


def _load(text: str | None) -> Any:
    """The answer's outer braces as JSON, or None. Structured outputs make a
    stray fence rare; slicing to the outer braces survives one for free."""
    if text is None:
        return None
    first, last = text.find("{"), text.rfind("}")
    if first == -1 or last == -1:
        return None
    try:
        return json.loads(text[first : last + 1])
    except ValueError:
        return None


def _parse(schema: type[BaseModel], text: str | None) -> tuple[BaseModel | None, str]:
    """(model, why). ``why`` is the pydantic error rendered compactly per field
    for the repair note — "body: String should have at most 320 characters
    (you wrote 431)" — and empty on success."""
    data = _load(text)
    if data is None:
        return None, "no JSON object in the answer"
    try:
        return schema.model_validate(data), ""
    except ValidationError as e:
        return None, _describe(e)


def _describe(e: ValidationError) -> str:
    parts = []
    for err in e.errors():
        loc = ".".join(str(x) for x in err["loc"]) or "root"
        msg = err["msg"]
        if err["type"].startswith("string_too_") and isinstance(err.get("input"), str):
            msg += f" (you wrote {len(err['input'])})"
        parts.append(f"{loc}: {msg}")
    return "; ".join(parts)


def _cap(schema: type[BaseModel], field: str) -> int:
    return next(
        m.max_length for m in schema.model_fields[field].metadata if hasattr(m, "max_length")
    )


def _soft_trim(schema: type[BaseModel], kind: str, data: Any) -> BaseModel | None:
    """Cut the trimmable field at its last sentence boundary before the cap,
    only when it is over by at most ``_SOFT_MARGIN``; None otherwise."""
    field = _TRIMMABLE.get(kind)
    if field is None or not isinstance(data, dict) or not isinstance(data.get(field), str):
        return None
    text, cap = data[field], _cap(schema, field)
    if not cap < len(text) <= cap * _SOFT_MARGIN:
        return None
    ends = [m.end() for m in _SENTENCE_END.finditer(text) if m.end() <= cap]
    if not ends:
        return None
    try:
        return schema.model_validate({**data, field: text[: ends[-1]]})
    except ValidationError:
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
    session: str | None = None,
) -> AiResponse | Failure:
    """One request. Traced as one CHAIN span when preview tracing is on;
    ``session`` threads a Know Her conversation (chat turns and their extract)."""
    with span(req.kind, attrs={"session.id": session} if session else None) as rec:
        res = _run(req, client=client, ui_lang=ui_lang, emit=emit, rec=rec)
        if (sid := span_id()) and isinstance(res, (OkResponse, BlockedResponse)):
            res = res.model_copy(update={"trace": sid})
        rec["outcome"] = getattr(res, "status", None) or getattr(res, "code", None)
        rec["output"] = res.model_dump_json() if isinstance(res, BaseModel) else repr(res)
        return res


def _run(
    req: GenerateRequest,
    *,
    client: ModelClient,
    ui_lang: str,
    emit: Callable[[dict], None],
    rec: dict,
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
        with span("floor") as f:
            verdict = check_floor(new_text, ui_lang)
            f["output"] = verdict.status
            f["category"] = getattr(verdict, "category", None)
        if verdict.status == "blocked":
            finish("blocked")
            # Ships verbatim: the floor firing is the intended answer.
            return BlockedResponse(
                status="blocked",
                category=verdict.category,  # type: ignore[arg-type]
                text=verdict.response or "",
            )

    with span("swap") as sw:
        masked, table = swap(req)
        # What the model sees. The table (fake -> real) never leaves this frame.
        sw["output"] = masked.model_dump_json()
        sw["swapped"] = len(table.back)
    rec["lang"], rec["band"] = req.lang, event["band"]
    spec = build_prompt(masked)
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
        parsed, why = _parse(spec.schema, result.text)
        if parsed is None and not result.refused:
            event["retried"] = True
            note = SCHEMA_REPAIR[req.lang].format(why=why)
            result = attempt(f"{note} {voice(req.lang).JSON_ONLY}")
            parsed, _ = _parse(spec.schema, result.text)
            if parsed is None:
                parsed = _soft_trim(spec.schema, req.kind, _load(result.text))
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
        return Failure("invalid")

    # ── The lint. One repair, then ship the better of the two. ───────────────
    # Gated on itself, not on `retried`. A turn that needed the schema repair is
    # the one most likely to be over the sentence cap as well: `_soft_trim` cuts
    # on characters and the cap counts sentences, so the trimmed text arrives
    # here still too long. Those turns used to ship unrepaired. The cost is a
    # third call, on that path only.
    violations = _lint(req.kind, parsed, req.lang)
    with span("lint") as li:
        li["output"] = sorted({v.rule for v in violations})
    if violations:
        event["retried"] = True
        try:
            again = attempt(LINT_REPAIR.format(rules=describe_violations(violations)))
            fixed, _ = _parse(spec.schema, again.text)
            if fixed is not None:
                after = _lint(req.kind, fixed, req.lang)
                # Strictly fewer, and no hard-floor rule that was not already
                # there. A tie is a paid call that changed nothing, and trading
                # one `length` for one `fertility` is not an improvement.
                # Register rules may trade freely: the `em-dash` repair turns a
                # dash into a full stop, which is how a three-beat turn becomes
                # three sentences, and that legitimately swaps one rule for
                # another on the way to a better line.
                introduced = {v.rule for v in after} - {v.rule for v in violations}
                if len(after) < len(violations) and not (introduced & HARD_RULES):
                    parsed, violations = fixed, after
        except UpstreamError:
            pass  # a valid answer is already in hand; ship it
    event["lintRules"] = len(violations)
    rec["lintAfterRepair"] = sorted({v.rule for v in violations})
    finish("ok")
    return OkResponse(status="ok", kind=req.kind, output=unswap(parsed.model_dump(), table))
