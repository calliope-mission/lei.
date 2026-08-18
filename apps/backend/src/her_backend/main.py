"""Entry point. Fails loudly at startup on missing configuration rather than
degrading to something insecure at request time.

Run from the repo root:  apps/backend/.venv/Scripts/python -m her_backend.main
"""

import json
import os
import sys
from pathlib import Path

from dotenv import load_dotenv

from .model import AnthropicClient
from .schemas import redact_telemetry
from .server import create_app

_BACKEND_DIR = Path(__file__).resolve().parents[2]

# The backend's own .env first, then the repo root's as a fallback — the same
# resolution order the eval runner uses.
load_dotenv(_BACKEND_DIR / ".env")
load_dotenv(_BACKEND_DIR.parents[1] / ".env")


def _required(name: str) -> str:
    value = os.environ.get(name, "")
    if not value:
        raise SystemExit(
            f"Missing required environment variable {name}. See apps/backend/.env.example."
        )
    return value


def _log_telemetry(event: dict) -> None:
    # Structured, metadata only. redact_telemetry is belt to the schema's
    # braces: it strips anything not on the allowlist, so a future **state
    # spread at a call site cannot leak content into a log sink.
    sys.stdout.write(json.dumps({"t": "ai", **redact_telemetry(event)}) + "\n")
    sys.stdout.flush()


def build_app():
    return create_app(
        internal_token=_required("INTERNAL_TOKEN"),
        model=AnthropicClient(_required("ANTHROPIC_API_KEY")),
        log_telemetry=_log_telemetry,
    )


if __name__ == "__main__":
    import uvicorn

    port = int(os.environ.get("PORT", "8081"))
    # Loopback by default: this service must never be internet-reachable. The
    # gateway is its only caller.
    host = os.environ.get("BIND_HOST", "127.0.0.1")
    uvicorn.run(build_app(), host=host, port=port, log_level=os.environ.get("LOG_LEVEL", "info"))
