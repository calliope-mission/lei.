"""Content traces, preview only (``docs/plans/evals.md``).

Off unless ``LEI_TRACE_CONTENT=1`` *and* the ``trace`` dependency group is
installed. The production image installs no group (``uv sync --no-dev``), so
there the flag fails startup instead of tracing: ``tests/test_tracing.py``.

On, every request is one CHAIN span with the pipeline steps under it and one
LLM span per model call, sent to the local Phoenix on the preview PC. The
spans hold what the model saw (already pseudonymized) and the reply as he
read it. Never the swap table.

This is the one module outside ``lei.evals`` allowed to import OpenTelemetry,
and only inside functions, so an untraced process never loads it.
"""

from __future__ import annotations

import os
from collections.abc import Iterator
from contextlib import contextmanager
from typing import TYPE_CHECKING, Any

# Type-only: ``lei.model`` loads the Anthropic SDK, and the review CLI
# (``lei.evals.review``) imports this module without needing it.
if TYPE_CHECKING:
    from .model import ModelClient, ModelResult
    from .prompts import PromptSpec

# Shared with ``lei.evals.review``, which reads these back out of Phoenix.
PROJECT = "lei-preview"
THUMBS = "thumbs"

_on = False


def enable() -> None:
    global _on
    _on = True


def start() -> bool:
    """Register the Phoenix exporter when the flag is set. Fails loudly if the
    flag is set where the tracer is not installed (the production image)."""
    if os.environ.get("LEI_TRACE_CONTENT") != "1":
        return False
    try:
        from phoenix.otel import register
    except ImportError as e:
        raise SystemExit(
            "LEI_TRACE_CONTENT=1 but the trace group is not installed. "
            "Content tracing is preview only."
        ) from e
    register(project_name=PROJECT, batch=True, verbose=False)
    enable()
    return True


def span_id() -> str | None:
    """The current span's id (16 hex), or None when tracing is off."""
    if not _on:
        return None
    from opentelemetry import trace

    ctx = trace.get_current_span().get_span_context()
    return format(ctx.span_id, "016x") if ctx.is_valid else None


def annotate(span: str, rating: str, reason: str | None) -> None:
    """His thumb on that request's trace, as a human annotation in Phoenix.
    Same name on the same span updates it: "none" is a thumb taken back."""
    from phoenix.client import Client

    Client().spans.add_span_annotation(
        span_id=span,
        annotation_name=THUMBS,
        annotator_kind="HUMAN",
        label=rating,
        score={"up": 1.0, "down": 0.0}.get(rating),
        explanation=reason,
    )


def _tracer() -> Any:
    from opentelemetry import trace

    return trace.get_tracer("lei")


@contextmanager
def span(
    name: str,
    kind: str = "CHAIN",
    input_text: str | None = None,
    attrs: dict[str, str] | None = None,
) -> Iterator[dict]:
    """A span when tracing is on; a plain dict either way. Put ``output`` and
    any metadata in the dict."""
    rec: dict = {}
    if not _on:
        yield rec
        return
    import json

    with _tracer().start_as_current_span(name) as s:
        s.set_attribute("openinference.span.kind", kind)
        if input_text is not None:
            s.set_attribute("input.value", input_text)
        for k, v in (attrs or {}).items():
            s.set_attribute(k, v)
        try:
            yield rec
        finally:
            s.set_attribute("output.value", str(rec.pop("output", "")))
            if rec:
                s.set_attribute("metadata", json.dumps(rec, ensure_ascii=False, default=str))


class TracingClient:
    """One LLM span per model call. Nests under whatever span is current."""

    def __init__(self, inner: ModelClient) -> None:
        self._inner = inner

    def complete(self, spec: PromptSpec, *, repair_note: str | None = None) -> ModelResult:
        messages = [("system", spec.system), ("user", spec.user)]
        if repair_note:
            messages.append(("repair", repair_note))
        with _tracer().start_as_current_span(spec.kind) as s:
            s.set_attribute("openinference.span.kind", "LLM")
            s.set_attribute("llm.model_name", spec.model)
            for i, (role, content) in enumerate(messages):
                s.set_attribute(f"llm.input_messages.{i}.message.role", role)
                s.set_attribute(f"llm.input_messages.{i}.message.content", content)
            s.set_attribute("input.value", spec.user)
            result = self._inner.complete(spec, repair_note=repair_note)
            s.set_attribute("output.value", result.text or f"[{result.stop_reason}]")
            s.set_attribute("llm.output_messages.0.message.role", "assistant")
            s.set_attribute("llm.output_messages.0.message.content", result.text or "")
            s.set_attribute("llm.token_count.prompt", result.usage.input_tokens)
            s.set_attribute("llm.token_count.completion", result.usage.output_tokens)
            return result
