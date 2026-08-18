"""Internal HTTP surface tests, ported from the retired server.test.ts."""

import json

from fastapi.testclient import TestClient

from her_backend.model import ModelResult, ModelUsage
from her_backend.server import create_app

TOKEN = "test-internal-token"

TIP_BODY = {
    "kind": "tip",
    "cycle": {"day": 22, "phase": "lutea", "stale": False},
    "personal": {"nombre": None, "retrato": None, "observaciones": [], "temasCerrados": []},
    "anteriores": [],
}


class FakeModel:
    def __init__(self) -> None:
        self.calls = 0

    def complete(self, spec, extra_note=None) -> ModelResult:
        self.calls += 1
        return ModelResult(
            status="ok",
            text=json.dumps({"frase": "Trae chocolate.", "apoyo": "Déjalo cerca y calla."}),
            usage=ModelUsage(1, 1, 0, 0),
        )


def build():
    model = FakeModel()
    events: list[dict] = []
    app = create_app(TOKEN, model, events.append)
    return TestClient(app), model, events


def test_health() -> None:
    client, _, _ = build()
    assert client.get("/health").status_code == 200


def test_401_without_token_and_model_never_called() -> None:
    client, model, _ = build()
    res = client.post("/v1/generate", json=TIP_BODY)
    assert res.status_code == 401
    assert model.calls == 0


def test_401_wrong_token_of_right_length() -> None:
    client, _, _ = build()
    res = client.post("/v1/generate", json=TIP_BODY, headers={"x-internal-token": "x" * len(TOKEN)})
    assert res.status_code == 401


def test_generates_with_the_token() -> None:
    client, _, _ = build()
    res = client.post("/v1/generate", json=TIP_BODY, headers={"x-internal-token": TOKEN})
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_400_malformed_body() -> None:
    client, _, _ = build()
    res = client.post("/v1/generate", json={"kind": "tip"}, headers={"x-internal-token": TOKEN})
    assert res.status_code == 400


def test_413_oversized_body() -> None:
    client, model, _ = build()
    huge = dict(TIP_BODY, anteriores=["x" * 400] * 12)
    huge["padding"] = "y" * (70 * 1024)
    res = client.post("/v1/generate", json=huge, headers={"x-internal-token": TOKEN})
    assert res.status_code == 413
    assert model.calls == 0


def test_floor_response_is_200_content_not_an_error() -> None:
    # The floor firing is a valid answer. A 4xx would make the client render it
    # as a failure, which is the opposite of what it is.
    client, model, _ = build()
    res = client.post(
        "/v1/generate",
        json={
            "kind": "chat",
            "cycle": {"day": 22, "phase": "lutea", "stale": False},
            "personal": {"nombre": None, "retrato": None, "observaciones": [], "temasCerrados": []},
            "historial": [],
            "mensaje": "Se ha desmayado del dolor.",
        },
        headers={"x-internal-token": TOKEN},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "blocked"
    assert body["category"] == "medical"
    assert model.calls == 0
