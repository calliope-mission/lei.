import re
from pathlib import Path

import pytest

from lei.server import BODY_LIMIT
from lei.settings import Settings

SRC = Path(__file__).resolve().parents[1] / "src" / "lei"
GENERATE = "/v1/generate"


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


def test_501_with_token_and_tiny_body(client, token) -> None:
    res = client.post(GENERATE, json={"kind": "tip"}, headers={"x-internal-token": token})
    assert res.status_code == 501
    assert res.json() == {"code": "not_implemented"}


def test_413_oversized_body(client, token) -> None:
    huge = b"x" * (BODY_LIMIT + 1)
    res = client.post(GENERATE, content=huge, headers={"x-internal-token": token})
    assert res.status_code == 413
    # Token first: an unauthenticated caller learns nothing about limits.
    assert client.post(GENERATE, content=huge).status_code == 401


def test_body_at_the_limit_is_accepted(client, token) -> None:
    res = client.post(GENERATE, content=b"x" * BODY_LIMIT, headers={"x-internal-token": token})
    assert res.status_code == 501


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
