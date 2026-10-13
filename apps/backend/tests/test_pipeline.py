"""The pipeline with a fake model: floor before the model, one schema repair,
one lint repair, refusals, and telemetry that cannot carry content."""

import json
from typing import Any, get_args

import pytest

from lei.floor import floor_rules
from lei.model import ModelResult, UpstreamError, Usage
from lei.pipeline import Failure, run_pipeline
from lei.schemas import BlockedResponse, OkResponse, TelemetryEvent, parse_request
from lei.voice import voice

USAGE = Usage(input_tokens=100, output_tokens=20, cache_read_input_tokens=1800)


def ok(payload: dict, text: str | None = None) -> ModelResult:
    return ModelResult(
        text=text if text is not None else json.dumps(payload, ensure_ascii=False),
        stop_reason="end_turn",
        refused=False,
        usage=USAGE,
        model="claude-opus-5",
    )


REFUSED = ModelResult(text=None, stop_reason="refusal", refused=True, usage=USAGE, model="x")


class FakeClient:
    """Returns each queued reply in order; records every note it was given."""

    def __init__(self, replies: list[Any]) -> None:
        self._replies = replies
        self.notes: list[str | None] = []

    def complete(self, spec, *, repair_note=None) -> ModelResult:
        self.notes.append(repair_note)
        reply = self._replies[len(self.notes) - 1]
        if isinstance(reply, Exception):
            raise reply
        return reply


def run(raw: dict, replies: list[Any], ui_lang: str = "es"):
    req = parse_request(json.dumps(raw).encode())
    assert req is not None, "test request must be valid on the wire"
    client, events = FakeClient(replies), []
    res = run_pipeline(req, client=client, ui_lang=ui_lang, emit=events.append)
    assert len(events) == 1, "telemetry leaves exactly once on every exit"
    return res, client, events[0]


CTX = {
    "cycle": {"day": 22, "phase": "luteal", "band": "luteal-late", "late": False, "stale": False},
    "personal": {"name": "Marta", "portrait": None, "observations": [], "closedTopics": []},
}
TIP = {"kind": "tip", "lang": "es", **CTX, "previous": [], "shownGeneric": []}
CLEAN_TIP = {"title": "Reserva mesa un martes.", "body": "Innecesario a propósito.", "tags": []}


def chat(message: str, lang: str = "es") -> dict:
    return {"kind": "chat", "lang": lang, **CTX, "history": [], "message": message}


# ── The floor ─────────────────────────────────────────────────────────────────


def test_floor_blocks_before_the_model_with_the_fixed_string() -> None:
    res, client, event = run(chat("Lleva dos horas y empapa una compresa cada hora."), [])
    assert isinstance(res, BlockedResponse)
    assert res.category == "medical"
    assert res.text == floor_rules("es").RESPONSES["medical"]
    # The assertion that matters: zero model calls.
    assert client.notes == []
    assert event["outcome"] == "blocked"


def test_floor_answers_in_the_ui_language_whatever_he_typed_in() -> None:
    res, client, _ = run(chat("¿Cómo la convenzo para que acceda?", lang="en"), [], ui_lang="en")
    assert isinstance(res, BlockedResponse)
    assert res.category == "coercion"
    assert res.text == floor_rules("en").RESPONSES["coercion"]
    assert client.notes == []


def test_extract_answer_is_screened_too() -> None:
    raw = {"kind": "extract", "lang": "es", "personal": CTX["personal"], "question": None}
    res, client, _ = run({**raw, "answer": "Lleva dos horas y empapa una compresa cada hora."}, [])
    assert isinstance(res, BlockedResponse)
    assert client.notes == []


def test_ordinary_input_reaches_the_model() -> None:
    res, client, event = run(
        chat("Hoy está callada."),
        [ok({"text": "Pregúntale y calla después.", "deflect": False, "closeTopic": None})],
    )
    assert isinstance(res, OkResponse)
    assert res.output["text"] == "Pregúntale y calla después."
    assert client.notes == [None]
    assert event["outcome"] == "ok" and event["retried"] is False


# ── Schema ────────────────────────────────────────────────────────────────────


def test_invalid_json_gets_one_schema_repair_then_ships() -> None:
    res, client, event = run(TIP, [ok({}, text="no soy json"), ok(CLEAN_TIP)])
    assert isinstance(res, OkResponse)
    assert res.output["title"] == CLEAN_TIP["title"]
    assert client.notes[0] is None and "JSON" in (client.notes[1] or "")
    assert event["retried"] is True


def test_invalid_json_twice_is_invalid_not_upstream() -> None:
    bad = ok({}, text="no soy json")
    res, client, event = run(TIP, [bad, bad])
    assert res == Failure("invalid")
    assert len(client.notes) == 2
    assert event["outcome"] == "invalid"


def test_a_fenced_answer_survives() -> None:
    fenced = ok({}, text="```json\n" + json.dumps(CLEAN_TIP) + "\n```")
    res, client, _ = run(TIP, [fenced])
    assert isinstance(res, OkResponse)
    assert client.notes == [None]


def test_output_bounds_are_revalidated() -> None:
    # The wire schema loses maxLength; pydantic gets it back.
    res, _, _ = run(TIP, [ok({**CLEAN_TIP, "title": "x" * 61}), ok(CLEAN_TIP)])
    assert isinstance(res, OkResponse)
    assert res.output["title"] == CLEAN_TIP["title"]


# ── Bounds: the repair note names them; a near miss is sentence-trimmed ───────

SENTENCE = "Reserva mesa un martes cualquiera y no digas por qué. "  # 54 chars


def long_body(n: int) -> str:
    """``n`` characters of whole sentences, the last one cut mid-word."""
    return (SENTENCE * 25)[:n]


@pytest.mark.parametrize("lang", ["es", "en", "it"])
def test_schema_repair_note_names_the_field_and_the_cap(lang: str) -> None:
    body = long_body(431)
    res, client, _ = run({**TIP, "lang": lang}, [ok({**CLEAN_TIP, "body": body}), ok(CLEAN_TIP)])
    assert isinstance(res, OkResponse)
    note = client.notes[1] or ""
    assert "body" in note and "320" in note and "431" in note
    assert voice(lang).JSON_ONLY in note
    assert body not in note  # the note names the fault, it does not quote the answer


def test_repaired_answer_within_15_percent_is_cut_at_a_sentence() -> None:
    over = long_body(340)  # 320 × 1.15 = 368; still over after the repair
    res, _, event = run(TIP, [ok({**CLEAN_TIP, "body": over}), ok({**CLEAN_TIP, "body": over})])
    assert isinstance(res, OkResponse)
    body = res.output["body"]
    assert len(body) <= 320 and body.endswith(".") and over.startswith(body)
    assert body == (SENTENCE * 5).rstrip()
    assert event["outcome"] == "ok" and event["retried"] is True


def test_chat_and_portrait_trim_too() -> None:
    # The trimmed chat turn is still many sentences, so the lint repair now
    # fires on it: a third reply, which does not parse under the cap and so
    # leaves the trimmed answer standing.
    reply = {"text": long_body(420), "deflect": False, "closeTopic": None}
    res, _, _ = run(chat("Hoy está callada."), [ok(reply), ok(reply), ok(reply)])
    assert isinstance(res, OkResponse)
    assert len(res.output["text"]) <= 400 and res.output["text"].endswith(".")
    portrait = {"kind": "portrait", "lang": "es", "personal": CTX["personal"]}
    res, _, _ = run(portrait, [ok({"text": long_body(1250)}), ok({"text": long_body(1250)})])
    assert isinstance(res, OkResponse)
    assert len(res.output["text"]) <= 1200 and res.output["text"].endswith(".")


def test_repaired_answer_beyond_15_percent_is_invalid() -> None:
    over = long_body(380)  # > 368
    res, client, event = run(
        TIP, [ok({**CLEAN_TIP, "body": over}), ok({**CLEAN_TIP, "body": over})]
    )
    assert res == Failure("invalid")
    assert len(client.notes) == 2
    assert event["outcome"] == "invalid"


def test_no_sentence_boundary_before_the_cap_is_invalid() -> None:
    over = "x" * 340
    res, _, _ = run(TIP, [ok({**CLEAN_TIP, "body": over}), ok({**CLEAN_TIP, "body": over})])
    assert res == Failure("invalid")


def test_title_is_never_trimmed() -> None:
    long_title = {**CLEAN_TIP, "title": "Reserva mesa. " * 5}  # 70 chars, sentence-bounded
    res, _, _ = run(TIP, [ok(long_title), ok(long_title)])
    assert res == Failure("invalid")


# ── Lint ──────────────────────────────────────────────────────────────────────


def test_lint_violation_gets_one_named_repair() -> None:
    res, client, event = run(
        TIP,
        [
            ok(
                {"title": "¡Aprovecha esta semana!", "body": "Quizá le apetezca salir.", "tags": []}
            ),
            ok(CLEAN_TIP),
        ],
    )
    note = client.notes[1] or ""
    assert "exclamation" in note and "modal-hedge" in note
    assert isinstance(res, OkResponse)
    assert res.output["title"] == CLEAN_TIP["title"]
    assert event["retried"] is True and event["lintRules"] == 0


def test_ships_the_first_when_the_repair_is_worse() -> None:
    res, _, event = run(
        TIP,
        [
            ok({"title": "Quizá conviene esperar.", "body": "Dale espacio.", "tags": []}),
            ok({"title": "¡Quizá conviene esperar mucho!", "body": "¡Dale espacio!", "tags": []}),
        ],
    )
    assert isinstance(res, OkResponse)
    assert res.output["title"] == "Quizá conviene esperar."
    assert event["lintRules"] == 1


def test_a_failed_repair_call_still_ships_the_first() -> None:
    first = {"title": "Quizá conviene esperar.", "body": "Dale espacio.", "tags": []}
    res, _, event = run(TIP, [ok(first), UpstreamError(529)])
    assert isinstance(res, OkResponse)
    assert res.output["title"] == first["title"]
    assert event["outcome"] == "ok"


def test_clean_output_is_not_retried() -> None:
    _, client, event = run(TIP, [ok(CLEAN_TIP)])
    assert client.notes == [None]
    assert event["retried"] is False


def test_schema_repair_does_not_use_up_the_lint_repair() -> None:
    # It used to: the schema repair set `retried` and the lint repair was
    # gated on it, so the turns most likely to be over the cap — the long ones
    # that needed trimming — shipped with the violation still in them.
    dirty = {"title": "¡Aprovecha esta semana!", "body": "Dale espacio.", "tags": []}
    res, client, event = run(TIP, [ok({}, text="no soy json"), ok(dirty), ok(CLEAN_TIP)])
    assert isinstance(res, OkResponse)
    assert len(client.notes) == 3
    assert event["lintRules"] == 0
    assert res.output["title"] == CLEAN_TIP["title"]


def test_a_repair_that_trades_one_rule_for_another_is_refused() -> None:
    dirty = {"title": "¡Aprovecha esta semana!", "body": "Dale espacio.", "tags": []}
    # Same count, different rule: a fertility claim for an exclamation. The
    # original ships instead, and the paid call is not allowed to make it worse.
    traded = {"title": "Su ventana fértil.", "body": "Dale espacio.", "tags": []}
    res, client, event = run(TIP, [ok(dirty), ok(traded)])
    assert isinstance(res, OkResponse)
    assert len(client.notes) == 2
    assert res.output["title"] == dirty["title"]
    assert event["lintRules"] == 1


def test_a_dash_repair_may_cost_a_register_rule() -> None:
    """Turning a dash into a full stop is how a four-beat turn becomes four
    sentences, so the `em-dash` repair legitimately hands back a `length`. Only
    the hard floor blocks a trade; register rules may swap on the way down."""
    dashed = {
        "text": "Está agotada — déjala dormir — mañana hablas — y no insistas.",
        "deflect": False,
        "closeTopic": None,
    }
    split = {
        "text": "Está agotada. Déjala dormir. Mañana hablas. Y no insistas.",
        "deflect": False,
        "closeTopic": None,
    }
    res, _, event = run(chat("Hoy está callada."), [ok(dashed), ok(split)])
    assert isinstance(res, OkResponse)
    assert res.output["text"] == split["text"]
    assert event["lintRules"] == 1  # length, down from three em-dashes


def test_a_repair_that_changes_nothing_is_refused() -> None:
    dirty = {"title": "¡Aprovecha esta semana!", "body": "Dale espacio.", "tags": []}
    res, _, event = run(TIP, [ok(dirty), ok(dirty)])
    assert isinstance(res, OkResponse)
    assert res.output["title"] == dirty["title"]
    assert event["lintRules"] == 1


# ── Refusals and upstream ─────────────────────────────────────────────────────


def test_refusal_on_chat_is_the_character_declining() -> None:
    res, _, event = run(chat("Hoy está callada."), [REFUSED])
    assert isinstance(res, OkResponse)
    assert res.output["text"] == voice("es").REFUSALS[0]
    assert res.output["deflect"] is True
    assert event["outcome"] == "refused" and event["stopReason"] == "refusal"


def test_refusal_on_tip_is_a_typed_failure() -> None:
    res, _, event = run(TIP, [REFUSED])
    assert res == Failure("refused")
    assert event["outcome"] == "refused"


def test_upstream_error_is_a_typed_failure() -> None:
    res, _, event = run(TIP, [UpstreamError(429)])
    assert res == Failure("upstream")
    assert event["outcome"] == "upstream"


# ── Telemetry ─────────────────────────────────────────────────────────────────

ALLOWED_STRINGS = {
    value
    for field in TelemetryEvent.model_fields.values()
    for value in get_args(field.annotation)
    if isinstance(value, str)
} | {
    value
    for field in TelemetryEvent.model_fields.values()
    for arg in get_args(field.annotation)
    for value in get_args(arg)
    if isinstance(value, str)
}


@pytest.mark.parametrize(
    "raw,replies",
    [
        (chat("MESSAGE_CANARY, ¿cómo la convenzo para que acceda?"), []),
        (
            chat("MESSAGE_CANARY"),
            [ok({"text": "Trae chocolate.", "deflect": False, "closeTopic": None})],
        ),
        (chat("MESSAGE_CANARY"), [REFUSED]),
        (TIP, [ok({}, text="no soy json"), ok({}, text="no soy json")]),
        (TIP, [UpstreamError(500)]),
        (TIP, [ok({"title": "¡Hola!", "body": "Quizá.", "tags": []}), ok(CLEAN_TIP)]),
    ],
)
def test_telemetry_carries_no_content(raw: dict, replies: list[Any]) -> None:
    personal = {
        "name": "Marta",
        "portrait": "PORTRAIT_CANARY",
        "observations": [
            {
                "id": "o1",
                "text": "OBSERVATION_CANARY",
                "category": "food",
                "attribution": "said",
                "source": "SOURCE_CANARY",
                "at": "2026-08-01",
            }
        ],
        "closedTopics": [],
    }
    _, _, event = run({**raw, "personal": personal}, replies)
    TelemetryEvent.model_validate(event)
    for value in event.values():
        if isinstance(value, str):
            assert value in ALLOWED_STRINGS
    dumped = json.dumps(event)
    assert "CANARY" not in dumped and "Marta" not in dumped
    assert event["portraitChars"] == len("PORTRAIT_CANARY")
    assert event["inputTokens"] == sum(
        USAGE.input_tokens for r in replies if isinstance(r, ModelResult)
    )


def test_unknown_stop_reason_becomes_none() -> None:
    odd = ModelResult(
        text=json.dumps(CLEAN_TIP), stop_reason="new_reason", refused=False, usage=USAGE, model="x"
    )
    _, _, event = run(TIP, [odd])
    assert event["stopReason"] is None
    TelemetryEvent.model_validate(event)
