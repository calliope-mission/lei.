import json
import re
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from lei.floor import floor_rules
from lei.model import ModelResult, UpstreamError, Usage
from lei.server import BODY_LIMIT, create_app
from lei.settings import Settings

SRC = Path(__file__).resolve().parents[1] / "src" / "lei"
GENERATE = "/v1/generate"

CTX = {
    "cycle": {"day": 9, "phase": "follicular", "band": "follicular", "late": False, "stale": False},
    "personal": {"name": None, "portrait": None, "observations": [], "closedTopics": []},
}
TIP = {"kind": "tip", "lang": "es", **CTX, "previous": [], "shownGeneric": []}
CHAT = {"kind": "chat", "lang": "en", **CTX, "history": [], "message": "She's quiet today."}


class OneReply:
    def __init__(self, reply: ModelResult | Exception) -> None:
        self.reply = reply

    def complete(self, spec, *, repair_note=None) -> ModelResult:
        if isinstance(self.reply, Exception):
            raise self.reply
        return self.reply


def app_with(reply: ModelResult | Exception) -> TestClient:
    return TestClient(create_app(Settings(internal_token="t"), client=OneReply(reply)))


def post(client: TestClient, body: dict, token: str = "t"):
    return client.post(GENERATE, json=body, headers={"x-internal-token": token})


def test_health(client) -> None:
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"ok": True}


def test_docs_are_off(client) -> None:
    for path in ("/docs", "/redoc", "/openapi.json"):
        assert client.get(path).status_code == 404


def test_401_without_token(client) -> None:
    res = client.post(GENERATE, json={"kind": "tip"})
    assert res.status_code == 401
    assert res.json() == {"code": "unauthorized"}


def test_401_wrong_token_of_right_length(client, token) -> None:
    res = client.post(GENERATE, json={}, headers={"x-internal-token": "x" * len(token)})
    assert res.status_code == 401


@pytest.mark.parametrize("body", [{"kind": "tip"}, {}, {**TIP, "kind": "ask"}, {**TIP, "extra": 1}])
def test_400_on_a_body_that_is_not_a_request(client, token, body) -> None:
    res = client.post(GENERATE, json=body, headers={"x-internal-token": token})
    assert res.status_code == 400
    assert res.json() == {"code": "invalid"}


def test_400_on_garbage_bytes(client, token) -> None:
    res = client.post(GENERATE, content=b"\xff{", headers={"x-internal-token": token})
    assert res.status_code == 400


def test_413_oversized_body(client, token) -> None:
    huge = b"x" * (BODY_LIMIT + 1)
    res = client.post(GENERATE, content=huge, headers={"x-internal-token": token})
    assert res.status_code == 413
    # Token first: an unauthenticated caller learns nothing about limits.
    assert client.post(GENERATE, content=huge).status_code == 401


def test_body_at_the_limit_is_read(client, token) -> None:
    res = client.post(GENERATE, content=b"x" * BODY_LIMIT, headers={"x-internal-token": token})
    assert res.status_code == 400


def test_200_ok_with_a_fake_client() -> None:
    reply = ModelResult(
        text=json.dumps({"title": "Reserva mesa un martes.", "body": "Sin motivo.", "tags": []}),
        stop_reason="end_turn",
        refused=False,
        usage=Usage(),
        model="claude-opus-5",
    )
    res = post(app_with(reply), TIP)
    assert res.status_code == 200
    assert res.json() == {
        "status": "ok",
        "kind": "tip",
        # Art. 50(2): the marker travels with the content, not with the route.
        "generated": True,
        "output": {"title": "Reserva mesa un martes.", "body": "Sin motivo.", "tags": []},
    }


def test_200_blocked_without_a_model_call() -> None:
    res = post(
        app_with(AssertionError("the model must not be called")),
        {**CHAT, "message": "How do I make her agree?"},
    )
    assert res.status_code == 200
    assert res.json() == {
        "status": "blocked",
        "category": "coercion",
        "text": floor_rules("en").RESPONSES["coercion"],
    }


def test_502_upstream() -> None:
    res = post(app_with(UpstreamError(529)), TIP)
    assert res.status_code == 502
    assert res.json() == {"code": "upstream"}


def test_502_refused() -> None:
    refused = ModelResult(text=None, stop_reason="refusal", refused=True, usage=Usage(), model="x")
    res = post(app_with(refused), TIP)
    assert res.status_code == 502
    assert res.json() == {"code": "refused"}


def test_no_key_means_502_not_a_crash(monkeypatch, token) -> None:
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    client = TestClient(create_app(Settings(internal_token=token)))
    assert post(client, TIP, token).status_code == 502


def test_no_module_logs_a_body() -> None:
    logs_body = re.compile(r"(print\(|log(ger|ging)?\.\w+\().*body", re.IGNORECASE)
    offenders = [
        f"{path.relative_to(SRC)}:{n}"
        for path in SRC.rglob("*.py")
        for n, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1)
        if logs_body.search(line)
    ]
    assert offenders == []


def test_settings_fail_loudly_without_token() -> None:
    with pytest.raises(SystemExit):
        Settings.from_env({})
    assert Settings.from_env({"LEI_DEV": "1"}).internal_token == "dev"
    s = Settings.from_env({"INTERNAL_TOKEN": "t", "PORT": "9000", "BIND_HOST": "0.0.0.0"})
    assert (s.internal_token, s.port, s.bind_host, s.dev) == ("t", 9000, "0.0.0.0", False)


def test_main_boots_with_its_log_config(monkeypatch) -> None:
    monkeypatch.setenv("LEI_DEV", "1")
    import uvicorn

    from lei import main

    # Config() applies the logging dict; a malformed one raises here, not on Fly.
    uvicorn.Config(main.app, log_config=main.LOG_CONFIG)
    assert "body" not in str(main.LOG_CONFIG["formatters"]["access"])


def test_feedback_is_gone_when_tracing_is_off() -> None:
    """Production never traces, so it never takes his words about a reply."""
    r = app_with(AssertionError("no model call")).post(
        "/v1/feedback",
        json={"trace": "0" * 16, "rating": "down", "reason": "x"},
        headers={"x-internal-token": "t"},
    )
    assert r.status_code == 404


def test_feedback_shape() -> None:
    from lei.server import _valid_feedback

    good = {"trace": "0123456789abcdef", "rating": "down", "reason": "too long"}
    assert _valid_feedback(good)
    assert _valid_feedback({"trace": "0123456789abcdef", "rating": "up"})
    assert _valid_feedback({"trace": "0123456789abcdef", "rating": "none"})  # taken back
    assert not _valid_feedback({**good, "extra": 1})
    assert not _valid_feedback({**good, "rating": "meh"})
    assert not _valid_feedback({**good, "trace": "../../etc"})
    assert not _valid_feedback({**good, "reason": "x" * 501})
