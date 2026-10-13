# Build context is the REPO ROOT so packages/content ships in the image:
#   docker build -f apps/backend/Dockerfile .
# The image mirrors the repo layout (/app/apps/backend, /app/packages/content)
# so the source tree's relative paths hold unchanged.
FROM python:3.13-slim

# Pin the tag after the first successful build (uv >= 0.6 reads this lockfile).
COPY --from=ghcr.io/astral-sh/uv:latest /uv /bin/uv

ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_PROJECT_ENVIRONMENT=/app/.venv \
    PYTHONUNBUFFERED=1

WORKDIR /app/apps/backend

# Dependencies first: this layer survives source edits.
COPY apps/backend/pyproject.toml apps/backend/uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project

COPY apps/backend/src ./src
COPY packages/content /app/packages/content
RUN uv sync --frozen --no-dev

RUN useradd --create-home --uid 1000 lei
USER lei

ENV PATH="/app/.venv/bin:$PATH" \
    BIND_HOST=0.0.0.0 \
    PORT=8080
EXPOSE 8080

# python -m, not the uvicorn CLI: main.py owns the access-log format (no bodies).
CMD ["python", "-m", "lei.main"]
