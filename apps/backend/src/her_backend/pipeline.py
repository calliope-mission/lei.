"""The request pipeline, in one readable place:

    validate → safety floor → build prompt → call model → parse → lint → retry once → ship

The ordering is the point. The floor runs *before* the model, so a message
describing coercion or a medical emergency never reaches the character at all.
The lint runs *after*, so a line that slipped past the prompt still gets one
chance to be repaired before he sees it.

Ported from the retired ``apps/backend/src/pipeline.ts`` (2026-08-18).
"""

import json
import time
from typing import Callable

from .model import ModelClient, ModelResult, ModelUsage
from .prompts import build_prompt
from .safety_floor import check_safety_floor
from .schemas import GatewayRequest, parse_gateway_request, redact_telemetry
from .voice_lint import Violation, describe_violations, lint_voice

TelemetryLogger = Callable[[dict], None]

_REFUSED_MESSAGE = "Esta no ha salido. Prueba otra vez."
_SCHEMA_REPAIR_NOTE = "El JSON anterior no cumplía el esquema. Devuélvelo bien, sin texto alrededor."


def _new_input(req: GatewayRequest) -> str | None:
    """The new free text he just typed, if any. Only this needs screening."""
    if req.kind == "chat":
        return req.mensaje
    if req.kind == "extract":
        return req.respuesta
    return None


def _lint_targets(kind: str, data: dict) -> list[str]:
    """The strings he will actually read, so they are the strings we lint.

    `extract` is absent on purpose: its output is stored observations, not her
    speaking, so voice rules do not apply to it."""
    if kind == "tip":
        return [str(data.get("frase", "")), str(data.get("apoyo", ""))]
    if kind == "chat":
        return [str(data.get("texto", ""))]
    if kind == "ask":
        return [str(data.get("pregunta", ""))]
    if kind == "portrait":
        return [str(data.get("retrato", ""))]
    return []


def parse_json(text: str) -> object | None:
    trimmed = text.strip()
    try:
        return json.loads(trimmed)
    except ValueError:
        # Structured outputs make this rare, but a stray fence is cheap to survive.
        first = trimmed.find("{")
        last = trimmed.rfind("}")
        if first == -1 or last == -1:
            return None
        try:
            return json.loads(trimmed[first : last + 1])
        except ValueError:
            return None


def _add_usage(a: ModelUsage, b: ModelUsage) -> ModelUsage:
    return ModelUsage(
        input_tokens=a.input_tokens + b.input_tokens,
        output_tokens=a.output_tokens + b.output_tokens,
        cache_read_tokens=a.cache_read_tokens + b.cache_read_tokens,
        cache_write_tokens=a.cache_write_tokens + b.cache_write_tokens,
    )


def _validate(spec_schema, data: object) -> dict | None:
    if not isinstance(data, dict):
        return None
    try:
        return spec_schema.model_validate(data).model_dump()
    except Exception:
        return None


def run_pipeline(
    raw: object,
    model: ModelClient,
    log: TelemetryLogger,
    now: Callable[[], float] = time.monotonic,
) -> dict:
    started = now()

    req = parse_gateway_request(raw)
    if req is None:
        return {"status": "error", "code": "invalid", "message": "Petición mal formada."}

    usage = ModelUsage()

    def emit(over: dict) -> None:
        log(
            redact_telemetry(
                {
                    "kind": req.kind,
                    "model": "claude-opus-5",
                    "phase": req.cycle.phase or "none",
                    "effort": "medium",
                    "inputTokens": usage.input_tokens,
                    "outputTokens": usage.output_tokens,
                    "cacheReadTokens": usage.cache_read_tokens,
                    "cacheWriteTokens": usage.cache_write_tokens,
                    "latencyMs": int((now() - started) * 1000),
                    "lintRules": [],
                    "retried": False,
                    "refused": False,
                    "blocked": "none",
                    "portraitChars": len(req.personal.retrato or ""),
                    **over,
                }
            )
        )

    # ── The floor. Before the model, always. ─────────────────────────────────
    new_input = _new_input(req)
    if new_input is not None:
        verdict = check_safety_floor(new_input)
        if verdict.status == "blocked":
            emit({"blocked": verdict.category})
            # Ships verbatim: the floor firing is a valid, intended answer.
            return {
                "status": "blocked",
                "category": verdict.category,
                "response": verdict.response,
            }

    spec = build_prompt(req)

    def attempt(repair_note: str | None = None) -> ModelResult:
        nonlocal usage
        result = model.complete(spec, repair_note)
        usage = _add_usage(usage, result.usage)
        return result

    result = attempt()

    if result.status == "refused":
        emit({"model": spec.model, "effort": spec.effort, "refused": True})
        return {"status": "error", "code": "refused", "message": _REFUSED_MESSAGE}

    validated = _validate(spec.schema, parse_json(result.text))
    retried = False
    violations: list[Violation] = []

    if validated is None:
        retried = True
        result = attempt(_SCHEMA_REPAIR_NOTE)
        if result.status == "refused":
            emit({"model": spec.model, "effort": spec.effort, "refused": True, "retried": True})
            return {"status": "error", "code": "refused", "message": _REFUSED_MESSAGE}
        validated = _validate(spec.schema, parse_json(result.text))
        if validated is None:
            emit({"model": spec.model, "effort": spec.effort, "retried": True})
            return {"status": "error", "code": "upstream", "message": "No ha entrado. Vuelve a intentarlo."}

    # ── The lint. One repair retry, then ship what we get. ───────────────────
    violations = [v for t in _lint_targets(req.kind, validated) for v in lint_voice(t)]

    if violations and not retried:
        retried = True
        note = (
            f"La respuesta anterior rompía estas reglas de voz: {describe_violations(violations)}. "
            "Reescríbela sin eso, misma idea, mismo formato JSON."
        )
        repair = attempt(note)
        if repair.status == "ok":
            reparsed = _validate(spec.schema, parse_json(repair.text))
            if reparsed is not None:
                after = [v for t in _lint_targets(req.kind, reparsed) for v in lint_voice(t)]
                # A second retry costs more latency than it buys. Ship the
                # better of the two rather than looping.
                if len(after) <= len(violations):
                    validated = reparsed
                    violations = after

    emit(
        {
            "model": spec.model,
            "effort": spec.effort,
            "retried": retried,
            "lintRules": [v.rule for v in violations],
        }
    )

    return {"status": "ok", "data": validated}
