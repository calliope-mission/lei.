"""The internal HTTP surface of the private backend.

Only the gateway talks to it, authenticated by a shared secret header — CORS is
browser-enforced and means nothing on a server-to-server hop, so it plays no
part here. What keeps this service private is the loopback/private bind in
``main.py`` plus this token check as defence in depth.

No request body is ever logged: uvicorn's access log carries method, path and
status only, and nothing in this module prints payloads. That is not a default
to rely on — it is the difference between "sent once to write your suggestion,
never kept" being true and being marketing copy.

Ported from the retired ``apps/backend/src/server.ts`` (2026-08-18).
"""

import hmac
import json

from fastapi import FastAPI, Request, Response

from .model import ModelClient
from .pipeline import TelemetryLogger, run_pipeline

# Bounds the portrait plus history. Generous, but not unbounded.
BODY_LIMIT = 64 * 1024

_INVALID = {"status": "error", "code": "invalid", "message": "Sesión no válida."}


def create_app(internal_token: str, model: ModelClient, log_telemetry: TelemetryLogger) -> FastAPI:
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)

    @app.get("/health")
    def health() -> dict:
        return {"ok": True}

    @app.post("/v1/generate")
    async def generate(request: Request) -> Response:
        presented = request.headers.get("x-internal-token", "")
        if not hmac.compare_digest(presented.encode(), internal_token.encode()):
            return _json(401, _INVALID)

        body = await request.body()
        if len(body) > BODY_LIMIT:
            return _json(413, {"status": "error", "code": "invalid", "message": "Petición demasiado grande."})

        try:
            raw = json.loads(body)
        except ValueError:
            raw = None

        result = run_pipeline(raw, model, log_telemetry)

        if result["status"] == "ok":
            return _json(200, result)
        if result["status"] == "blocked":
            # 200, not 4xx: the floor firing is a valid, intended answer, and
            # the client renders it as content rather than as a failure.
            return _json(200, result)
        return _json(400 if result["code"] == "invalid" else 502, result)

    return app


def _json(status_code: int, payload: dict) -> Response:
    return Response(
        content=json.dumps(payload, ensure_ascii=False),
        status_code=status_code,
        media_type="application/json",
    )
