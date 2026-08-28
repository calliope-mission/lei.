"""The internal HTTP surface.

Only the gateway talks to it, over TLS, presenting a shared secret. CORS is
browser-enforced and means nothing on a server-to-server hop; the constant-time
token compare is the boundary.

Nothing in this module logs a request body, and nothing may: uvicorn's access
line is method, path and status (see ``main.LOG_CONFIG``).
"""

import hmac
import json

from fastapi import FastAPI, Request, Response

from .settings import Settings

# Bounds the portrait plus history. Generous, not unbounded.
BODY_LIMIT = 64 * 1024


def create_app(settings: Settings) -> FastAPI:
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    token = settings.internal_token.encode()

    @app.get("/health")
    def health() -> dict[str, bool]:
        return {"ok": True}

    @app.post("/v1/generate")
    async def generate(request: Request) -> Response:
        presented = request.headers.get("x-internal-token", "").encode()
        if not hmac.compare_digest(presented, token):
            return _json(401, "unauthorized")
        body = await _read_capped(request)
        if body is None:
            return _json(413, "too_large")
        return _json(501, "not_implemented")

    return app


async def _read_capped(request: Request) -> bytes | None:
    """The body, or None once it exceeds BODY_LIMIT: reading stops at that point."""
    declared = request.headers.get("content-length", "")
    if declared.isdigit() and int(declared) > BODY_LIMIT:
        return None
    chunks: list[bytes] = []
    size = 0
    async for chunk in request.stream():
        size += len(chunk)
        if size > BODY_LIMIT:
            return None
        chunks.append(chunk)
    return b"".join(chunks)


def _json(status_code: int, code: str) -> Response:
    return Response(
        content=json.dumps({"code": code}),
        status_code=status_code,
        media_type="application/json",
    )
