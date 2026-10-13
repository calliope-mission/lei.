"""Entry point. Fails loudly at startup on missing configuration rather than
degrading to something insecure at request time.

Run:  uv run python -m lei.main      (from apps/backend)
"""

from pathlib import Path

from dotenv import load_dotenv

from .server import create_app
from .settings import Settings

_BACKEND_DIR = Path(__file__).resolve().parents[2]

# Only the backend's own .env. The repo root .env holds secrets this process
# has no use for (the DB password bypasses RLS) and must never be loaded here.
load_dotenv(_BACKEND_DIR / ".env")

settings = Settings.from_env()
app = create_app(settings)

# Access lines carry request line and status. Never a body, never a header.
LOG_CONFIG = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "default": {
            "()": "uvicorn.logging.DefaultFormatter",
            "fmt": "%(levelprefix)s %(message)s",
        },
        "access": {
            "()": "uvicorn.logging.AccessFormatter",
            "fmt": '%(levelprefix)s "%(request_line)s" %(status_code)s',
        },
    },
    "handlers": {
        "default": {
            "class": "logging.StreamHandler",
            "formatter": "default",
            "stream": "ext://sys.stderr",
        },
        "access": {
            "class": "logging.StreamHandler",
            "formatter": "access",
            "stream": "ext://sys.stdout",
        },
    },
    "loggers": {
        "uvicorn": {"handlers": ["default"], "level": "INFO"},
        "uvicorn.error": {"level": "INFO"},
        "uvicorn.access": {"handlers": ["access"], "level": "INFO", "propagate": False},
    },
}

if __name__ == "__main__":
    import uvicorn

    if settings.dev:
        # Reload needs the import string; LOG_CONFIG still applies, so dev and
        # prod log the same access line.
        uvicorn.run(
            "lei.main:app",
            host=settings.bind_host,
            port=settings.port,
            log_config=LOG_CONFIG,
            reload=True,
        )
    else:
        uvicorn.run(app, host=settings.bind_host, port=settings.port, log_config=LOG_CONFIG)
