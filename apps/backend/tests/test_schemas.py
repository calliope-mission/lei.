"""The wire, as pydantic: round-trips, the caps from spec-personalization §7,
``parse_request`` never raising, the discriminator, and the telemetry
no-free-text guard with its runtime redaction twin."""

import json
from typing import Any

import pytest
from pydantic import ValidationError

from lei.schemas import (
    OUTPUT_MODELS,
    TELEMETRY_KEYS,
    ChatRequest,
    ChatTurn,
    Extraction,
    ExtractRequest,
    Portrait,
    PortraitRequest,
    TelemetryEvent,
    Tip,
    TipRequest,
    no_free_text_fields,
    parse_request,
    redact_telemetry,
)

OBS = {
    "id": "o1",
    "text": "Le gusta el jazz noruego.",
    "category": "music",
    "attribution": "said",
    "source": "jazz noruego",
    "at": "2026-08-28",
}
PERSONAL: dict[str, Any] = {
    "name": "Marta",
    "portrait": "Un hombre que se fija.",
    "observations": [OBS],
    "closedTopics": ["events"],
}
CYCLE: dict[str, Any] = {
    "day": 22,
    "phase": "luteal",
    "band": "luteal-early",
    "late": False,
    "stale": False,
}
TIP: dict[str, Any] = {
    "kind": "tip",
    "lang": "es",
    "cycle": CYCLE,
    "personal": PERSONAL,
    "previous": ["una"],
    "shownGeneric": ["el héroe de hoy"],
}
CHAT: dict[str, Any] = {
    "kind": "chat",
    "lang": "en",
    "cycle": CYCLE,
    "personal": PERSONAL,
    "history": [{"role": "him", "text": "hi"}, {"role": "her", "text": "go on"}],
    "message": "She's quiet today.",
}
EXTRACT: dict[str, Any] = {
    "kind": "extract",
    "lang": "it",
    "personal": PERSONAL,
    "question": None,
    "answer": "Adora il cinema coreano.",
}
PORTRAIT: dict[str, Any] = {"kind": "portrait", "lang": "es", "personal": PERSONAL}


def _bytes(d: dict[str, Any]) -> bytes:
    return json.dumps(d).encode()


def _with(d: dict[str, Any], path: str, value: Any) -> dict[str, Any]:
    """A deep copy of ``d`` with the dotted ``path`` set to ``value``."""
    out = json.loads(json.dumps(d))
    node = out
    *head, last = path.split(".")
    for key in head:
        node = node[key]
    node[last] = value
    return out


class TestRoundTrip:
    @pytest.mark.parametrize(
        "raw,cls",
        [
            (TIP, TipRequest),
            (CHAT, ChatRequest),
            (EXTRACT, ExtractRequest),
            (PORTRAIT, PortraitRequest),
        ],
        ids=["tip", "chat", "extract", "portrait"],
    )
    def test_each_kind_round_trips_through_its_discriminated_class(self, raw, cls) -> None:
        req = parse_request(_bytes(raw))
        assert isinstance(req, cls)
        assert req.model_dump() == raw


class TestCaps:
    @pytest.mark.parametrize(
        "base,path,value",
        [
            (TIP, "personal.name", "x" * 41),
            (TIP, "personal.portrait", "x" * 1601),
            (TIP, "personal.observations", [OBS] * 41),
            (TIP, "personal.closedTopics", ["food"] * 9),
            (TIP, "personal.observations", [{**OBS, "text": "x" * 201}]),
            (TIP, "personal.observations", [{**OBS, "source": "x" * 201}]),
            (TIP, "personal.observations", [{**OBS, "id": ""}]),
            (TIP, "personal.observations", [{**OBS, "category": "family"}]),
            (TIP, "cycle.day", 0),
            (TIP, "cycle.day", 61),
            (TIP, "cycle.band", "fertile"),
            (TIP, "previous", ["x"] * 13),
            (TIP, "previous", ["x" * 401]),
            (TIP, "shownGeneric", ["x"] * 3),
            (CHAT, "history", [{"role": "him", "text": "x"}] * 9),
            (CHAT, "history", [{"role": "them", "text": "x"}]),
            (CHAT, "history", [{"role": "him", "text": "x" * 2001}]),
            (CHAT, "message", ""),
            (CHAT, "message", "x" * 2001),
            (EXTRACT, "question", "x" * 401),
            (EXTRACT, "answer", "x" * 2001),
            (TIP, "lang", "fr"),
        ],
    )
    def test_over_cap_is_rejected(self, base, path, value) -> None:
        assert parse_request(_bytes(_with(base, path, value))) is None

    @pytest.mark.parametrize(
        "base,path,value",
        [
            (TIP, "personal.name", "x" * 40),
            (TIP, "personal.portrait", "x" * 1600),
            (TIP, "personal.observations", [OBS] * 40),
            (TIP, "personal.closedTopics", ["food"] * 8),
            (TIP, "cycle.day", 60),
            (TIP, "previous", ["x" * 400] * 12),
            (TIP, "shownGeneric", ["x"] * 2),
            (CHAT, "history", [{"role": "him", "text": "x" * 2000}] * 8),
            (CHAT, "message", "x" * 2000),
            (EXTRACT, "question", "x" * 400),
            (EXTRACT, "answer", ""),
        ],
    )
    def test_at_cap_is_accepted(self, base, path, value) -> None:
        assert parse_request(_bytes(_with(base, path, value))) is not None


class TestParseRequestNeverRaises:
    @pytest.mark.parametrize(
        "raw",
        [
            b"",
            b"not json",
            b"\xff\xfe",
            b"[]",
            b"null",
            b'{"kind": "ask"}',
            b'{"kind": "tip"}',
            _bytes({**TIP, "extra": 1}),
            _bytes(_with(TIP, "cycle.anchor", "2026-08-01")),
            _bytes({**EXTRACT, "cycle": CYCLE}),
            _bytes({k: v for k, v in TIP.items() if k != "lang"}),
        ],
    )
    def test_returns_none(self, raw: bytes) -> None:
        assert parse_request(raw) is None


class TestOutputs:
    def test_four_output_models_keyed_by_kind(self) -> None:
        assert set(OUTPUT_MODELS) == {"tip", "chat", "extract", "portrait"}

    @pytest.mark.parametrize(
        "model,bad",
        [
            (Tip, {"title": "x" * 61, "body": "b", "tags": []}),
            (Tip, {"title": "", "body": "b", "tags": []}),
            (Tip, {"title": "t", "body": "x" * 321, "tags": []}),
            (Tip, {"title": "t", "body": "b", "tags": ["a", "b", "c"]}),
            (ChatTurn, {"text": "x" * 401, "deflect": False, "closeTopic": None}),
            (ChatTurn, {"text": "x", "deflect": False}),
            (ChatTurn, {"text": "x", "deflect": False, "closeTopic": "work"}),
            (
                Extraction,
                {
                    "observations": [
                        {"text": "x", "category": "food", "attribution": "said", "source": ""}
                    ]
                    * 7,
                    "closeTopic": None,
                },
            ),
            (
                Extraction,
                {
                    "observations": [
                        {"text": "x", "category": "food", "attribution": "guessed", "source": ""}
                    ],
                    "closeTopic": None,
                },
            ),
            (Portrait, {"text": "x" * 1201}),
            (Portrait, {"text": "x", "extra": 1}),
        ],
    )
    def test_bounds_are_enforced_in_python(self, model, bad) -> None:
        # The wire schema handed to the API loses every bound; these must hold here.
        with pytest.raises(ValidationError):
            model.model_validate(bad)


class TestTelemetryCannotCarryContent:
    def test_the_event_has_no_free_text_field(self) -> None:
        no_free_text_fields(TelemetryEvent)

    def test_a_widened_copy_fails(self) -> None:
        class Widened(TelemetryEvent):
            model: str  # type: ignore[assignment]

        with pytest.raises(TypeError, match="model"):
            no_free_text_fields(Widened)

    def test_optional_and_list_widening_also_fail(self) -> None:
        class Optional_(TelemetryEvent):
            note: str | None

        class Listed(TelemetryEvent):
            rules: list[str]

        for cls in (Optional_, Listed):
            with pytest.raises(TypeError):
                no_free_text_fields(cls)

    def test_redact_strips_everything_off_the_allowlist(self) -> None:
        leaky = {"kind": "tip", "portrait": "PORTRAIT_CANARY", "message": "MESSAGE_CANARY"}
        redacted = redact_telemetry(leaky)
        assert redacted == {"kind": "tip"}
        assert "CANARY" not in json.dumps(redacted)

    def test_allowlist_matches_the_model(self) -> None:
        assert set(TELEMETRY_KEYS) == set(TelemetryEvent.model_fields)
        assert "portraitChars" in TELEMETRY_KEYS
        assert "text" not in TELEMETRY_KEYS


class TestGeneratedMarker:
    """Art. 50(2) of the AI Act: generated text must be machine-readable as
    generated. The chip and `data-ai-generated` are the visible half; this is
    the half a machine reads, and it has to travel with the content rather
    than be inferred from which endpoint answered.
    `docs/compliance/ai-act-memo.md` names this test as the pin."""

    def test_every_ok_response_is_marked(self) -> None:
        from lei.schemas import OkResponse

        for kind in ("tip", "chat", "extract", "portrait"):
            body = OkResponse(status="ok", kind=kind, output={}).model_dump()
            assert body["generated"] is True, kind

    def test_the_marker_cannot_be_turned_off(self) -> None:
        from pydantic import ValidationError

        from lei.schemas import OkResponse

        with pytest.raises(ValidationError):
            OkResponse(status="ok", kind="tip", generated=False, output={})

    def test_fixed_copy_is_not_marked_as_generated(self) -> None:
        from lei.schemas import BlockedResponse

        # The floor's strings are ours, not the model's: marking them would be
        # a false claim in the other direction.
        blocked = BlockedResponse(status="blocked", category="medical", text="…").model_dump()
        assert "generated" not in blocked
