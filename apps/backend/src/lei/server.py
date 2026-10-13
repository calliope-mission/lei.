"""The internal HTTP surface.

Only the gateway talks to it, over TLS, presenting a shared secret. CORS is
browser-enforced and means nothing on a server-to-server hop; the constant-time
token compare is the boundary.

Nothing in this module logs a request body, and nothing may: uvicorn's access
line is method, path and status (see ``main.LOG_CONFIG``).
"""

import hmac
import json
import os
import re

from fastapi import FastAPI, Request, Response
from starlette.concurrency import run_in_threadpool

from .model import AnthropicClient, ModelClient, ModelResult, UpstreamError
from .pipeline import Failure, run_pipeline
from .prompts import PromptSpec
from .pseudo import warm
from .schemas import parse_request
from .settings import Settings
from .telemetry import emit_stdout
from .trace import TracingClient, annotate
from .trace import start as start_tracing

# Bounds the portrait plus history. Generous, not unbounded.
BODY_LIMIT = 64 * 1024


class _Unconfigured:
    """No key at startup: every call is a 502, never a crash and never a stub answer."""

    def complete(self, spec: PromptSpec, *, repair_note: str | None = None) -> ModelResult:
        raise UpstreamError(None)


def create_app(settings: Settings, client: ModelClient | None = None) -> FastAPI:
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    token = settings.internal_token.encode()
    if client is None:
        client = AnthropicClient() if os.environ.get("ANTHROPIC_API_KEY") else _Unconfigured()
    tracing = start_tracing()
    if tracing:
        client = TracingClient(client)
    # Load the NER models now, not on the first request (several seconds).
    warm()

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
        req = parse_request(body)
        if req is None:
            return _json(400, "invalid")
        # The model call blocks; off the event loop so /health keeps answering.
        session = request.headers.get("x-lei-session", "")
        res = await run_in_threadpool(
            run_pipeline,
            req,
            client=client,
            ui_lang=req.lang,
            emit=emit_stdout,
            session=session if tracing and _UUID.fullmatch(session) else None,
        )
        if isinstance(res, Failure):
            return _json(502, res.code)
        return Response(
            content=res.model_dump_json(exclude_none=True),
            status_code=200,
            media_type="application/json",
        )

    @app.post("/v1/feedback")
    async def feedback(request: Request) -> Response:
        """Preview tracing only: his thumb and his words on one trace. Gone
        (404) when tracing is off, which is always in production."""
        if not tracing:
            return _json(404, "not_found")
        presented = request.headers.get("x-internal-token", "").encode()
        if not hmac.compare_digest(presented, token):
            return _json(401, "unauthorized")
        body = await _read_capped(request)
        try:
            data = json.loads(body or b"")
        except ValueError:
            return _json(400, "invalid")
        if not _valid_feedback(data):
            return _json(400, "invalid")
        await run_in_threadpool(annotate, data["trace"], data["rating"], data.get("reason"))
        return Response(status_code=204)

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


_UUID = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}")


def _valid_feedback(data: object) -> bool:
    if not isinstance(data, dict) or not set(data) <= {"trace", "rating", "reason"}:
        return False
    trace, reason = data.get("trace"), data.get("reason")
    return (
        isinstance(trace, str)
        and len(trace) == 16
        and all(c in "0123456789abcdef" for c in trace)
        and data.get("rating") in ("up", "down", "none")
        and (reason is None or (isinstance(reason, str) and len(reason) <= 500))
    )


def _json(status_code: int, code: str) -> Response:
    return Response(
        content=json.dumps({"code": code}),
        status_code=status_code,
        media_type="application/json",
    )
