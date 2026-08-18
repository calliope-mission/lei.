"""Pipeline tests, ported from the retired pipeline.test.ts."""

import json

from her_backend.model import ModelResult, ModelUsage
from her_backend.pipeline import run_pipeline

USAGE = ModelUsage(input_tokens=100, output_tokens=20, cache_read_tokens=1800, cache_write_tokens=0)


def ok(payload: dict) -> ModelResult:
    return ModelResult(status="ok", text=json.dumps(payload, ensure_ascii=False), usage=USAGE)


class FakeModel:
    """Returns each queued reply in order; records every prompt it was given."""

    def __init__(self, replies: list[ModelResult]) -> None:
        self._replies = replies
        self.calls: list[tuple[str, str, str | None]] = []

    def complete(self, spec, extra_note=None) -> ModelResult:
        self.calls.append((spec.system, spec.user, extra_note))
        if len(self.calls) <= len(self._replies):
            return self._replies[len(self.calls) - 1]
        return ok({"frase": "fallback", "apoyo": "fallback"})


def deps(replies: list[ModelResult]):
    model = FakeModel(replies)
    events: list[dict] = []
    return model, events, (lambda e: events.append(e))


CTX = {
    "cycle": {"day": 22, "phase": "lutea", "stale": False},
    "personal": {"nombre": "Marta", "retrato": None, "observaciones": [], "temasCerrados": []},
}
TIP_REQ = {"kind": "tip", **CTX, "anteriores": []}


class TestFloorRunsBeforeTheModel:
    def test_medical_red_flag_makes_zero_model_calls(self) -> None:
        model, events, log = deps([])
        res = run_pipeline(
            {"kind": "chat", **CTX, "historial": [], "mensaje": "Lleva dos horas y empapa una compresa cada hora."},
            model,
            log,
        )
        assert res["status"] == "blocked"
        assert res["category"] == "medical"
        # The assertion that matters: zero model calls. A generated line here
        # is a line he might not act on.
        assert model.calls == []
        assert events[0]["blocked"] == "medical"

    def test_coercion_blocked_without_model(self) -> None:
        model, _events, log = deps([])
        res = run_pipeline(
            {"kind": "chat", **CTX, "historial": [], "mensaje": "¿Cómo la convenzo para que acceda?"},
            model,
            log,
        )
        assert res["status"] == "blocked"
        assert model.calls == []

    def test_ordinary_input_reaches_the_model(self) -> None:
        model, _events, log = deps([ok({"texto": "Pregúntale y calla después."})])
        res = run_pipeline({"kind": "chat", **CTX, "historial": [], "mensaje": "Hoy está callada."}, model, log)
        assert res["status"] == "ok"
        assert len(model.calls) == 1

    def test_only_new_input_is_screened(self) -> None:
        model, _events, log = deps([ok({"frase": "Friega la cocina.", "apoyo": "A las once, sin mencionarlo."})])
        res = run_pipeline(TIP_REQ, model, log)
        assert res["status"] == "ok"
        assert len(model.calls) == 1


def test_refusal_returns_a_typed_error() -> None:
    model, events, log = deps([ModelResult(status="refused", category="cyber", usage=USAGE)])
    res = run_pipeline(TIP_REQ, model, log)
    assert res["status"] == "error"
    assert res["code"] == "refused"
    assert len(res["message"]) > 0
    assert events[0]["refused"] is True


class TestLintGateAndSingleRepairRetry:
    def test_repairs_a_line_that_broke_a_voice_rule(self) -> None:
        model, events, log = deps(
            [
                ok({"frase": "¡Aprovecha esta semana!", "apoyo": "Quizá le apetezca salir."}),
                ok({"frase": "Reserva mesa un martes.", "apoyo": "Innecesario a propósito. Elige tú el sitio."}),
            ]
        )
        res = run_pipeline(TIP_REQ, model, log)
        assert len(model.calls) == 2
        # The retry names the rules that fired, rather than saying "try again".
        note = model.calls[1][2]
        assert note and "exclamation" in note and "modal-hedge" in note
        assert res["status"] == "ok"
        assert res["data"]["frase"] == "Reserva mesa un martes."
        assert events[0]["retried"] is True
        assert events[0]["lintRules"] == []

    def test_ships_the_first_when_repair_is_worse(self) -> None:
        model, _events, log = deps(
            [
                ok({"frase": "Quizá conviene esperar.", "apoyo": "Dale espacio."}),
                ok({"frase": "¡Quizá conviene esperar mucho!", "apoyo": "¡Simplemente dale espacio!"}),
            ]
        )
        res = run_pipeline(TIP_REQ, model, log)
        assert res["status"] == "ok"
        # Kept the better of the two rather than looping for a third.
        assert res["data"]["frase"] == "Quizá conviene esperar."

    def test_clean_line_is_not_retried(self) -> None:
        model, events, log = deps([ok({"frase": "Reserva algo un martes.", "apoyo": "Innecesario a propósito."})])
        run_pipeline(TIP_REQ, model, log)
        assert len(model.calls) == 1
        assert events[0]["retried"] is False

    def test_extraction_output_is_unlinted(self) -> None:
        # It is stored observations, not her speaking.
        model, _events, log = deps(
            [
                ok(
                    {
                        "observaciones": [
                            {
                                "texto": "Le gusta el cine coreano.",
                                "categoria": "series",
                                "atribucion": "dicho",
                                "fuente": "dijo que le encanta el cine coreano",
                            }
                        ],
                        "cerrarTema": None,
                    }
                )
            ]
        )
        res = run_pipeline(
            {"kind": "extract", **CTX, "pregunta": None, "respuesta": "Le encanta el cine coreano."}, model, log
        )
        assert res["status"] == "ok"
        assert len(model.calls) == 1


class TestSchemaEnforcement:
    def test_retries_once_on_malformed_json_then_gives_up(self) -> None:
        bad = ModelResult(status="ok", text="no soy json", usage=USAGE)
        model, _events, log = deps([bad, bad])
        res = run_pipeline(TIP_REQ, model, log)
        assert len(model.calls) == 2
        assert res["status"] == "error"
        assert res["code"] == "upstream"

    def test_recovers_a_fenced_response(self) -> None:
        fenced = ModelResult(
            status="ok",
            text='```json\n{"frase":"Trae chocolate.","apoyo":"Déjalo cerca y no digas nada."}\n```',
            usage=USAGE,
        )
        model, _events, log = deps([fenced])
        res = run_pipeline(TIP_REQ, model, log)
        assert res["status"] == "ok"

    def test_rejects_a_malformed_request_first(self) -> None:
        model, _events, log = deps([])
        res = run_pipeline({"kind": "tip"}, model, log)
        assert res["status"] == "error"
        assert res["code"] == "invalid"
        assert model.calls == []


def test_telemetry_carries_no_content() -> None:
    model, events, log = deps([ok({"texto": "Trae chocolate."})])
    run_pipeline(
        {
            "kind": "chat",
            "cycle": {"day": 22, "phase": "lutea", "stale": False},
            "personal": {
                "nombre": "Marta",
                "retrato": "PORTRAIT_CANARY",
                "observaciones": ["OBSERVATION_CANARY"],
                "temasCerrados": [],
            },
            "historial": [{"rol": "el", "texto": "HISTORY_CANARY"}],
            "mensaje": "MESSAGE_CANARY",
        },
        model,
        log,
    )
    dumped = json.dumps(events)
    assert "CANARY" not in dumped
    assert "Marta" not in dumped
    # The size of the portrait is fine to know; the portrait is not.
    assert events[0]["portraitChars"] == len("PORTRAIT_CANARY")
