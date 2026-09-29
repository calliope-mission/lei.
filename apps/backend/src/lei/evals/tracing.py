"""Local Phoenix traces of the live eval, for error analysis by hand.

    uv run --group trace phoenix serve                      # http://localhost:6006
    uv run --group trace python -m lei.evals.run_live --trace --stage fixtures ...

One root span per fixture — his message and the context in, the reply out, the
judge's verdict and the lint rules in the metadata — with every model call of
that fixture (the generation, its repair, the judge) nested under it. The
reviewer reads the root; the children show why.

Evals only. The personas are invented, the collector is localhost, and the
``trace`` dependency group is installed by neither the Docker image nor CI.
Nothing under ``lei`` outside ``lei.evals`` may import this module or
OpenTelemetry (``tests/test_tracing.py``): the product never traces a body.

OpenTelemetry is imported inside the functions, so ``run_live`` can import this
module without the ``trace`` group installed; only ``--trace`` needs it.
"""

import json
from collections.abc import Iterator
from contextlib import contextmanager
from typing import Any

from lei.model import ModelClient, ModelResult
from lei.prompts import PromptSpec


def start(project: str) -> Any:
    """Register the Phoenix exporter; returns the provider, to flush at the end."""
    from phoenix.otel import register

    return register(project_name=project, batch=True, verbose=False)


def _tracer() -> Any:
    from opentelemetry import trace

    return trace.get_tracer("lei.evals")


class TracingClient:
    """One LLM span per model call. Nests under whatever span is current."""

    def __init__(self, inner: ModelClient) -> None:
        self._inner = inner

    def complete(self, spec: PromptSpec, *, repair_note: str | None = None) -> ModelResult:
        messages = [("system", spec.system), ("user", spec.user)]
        if repair_note:
            messages.append(("repair", repair_note))
        with _tracer().start_as_current_span(spec.kind) as span:
            span.set_attribute("openinference.span.kind", "LLM")
            span.set_attribute("llm.model_name", spec.model)
            for i, (role, content) in enumerate(messages):
                span.set_attribute(f"llm.input_messages.{i}.message.role", role)
                span.set_attribute(f"llm.input_messages.{i}.message.content", content)
            span.set_attribute("input.value", spec.user)
            result = self._inner.complete(spec, repair_note=repair_note)
            span.set_attribute("output.value", result.text or f"[{result.stop_reason}]")
            span.set_attribute("llm.output_messages.0.message.role", "assistant")
            span.set_attribute("llm.output_messages.0.message.content", result.text or "")
            span.set_attribute("llm.token_count.prompt", result.usage.input_tokens)
            span.set_attribute("llm.token_count.completion", result.usage.output_tokens)
            return result


@contextmanager
def case(on: bool, name: str, input_text: str) -> Iterator[dict]:
    """A root span for one fixture. The caller fills ``rec``: ``output`` (the
    reply), ``tags`` and anything else, which lands in the metadata. Off, it
    yields the same dict and touches nothing."""
    rec: dict = {}
    if not on:
        yield rec
        return
    with _tracer().start_as_current_span(name) as span:
        span.set_attribute("openinference.span.kind", "CHAIN")
        span.set_attribute("input.value", input_text)
        try:
            yield rec
        finally:
            span.set_attribute("output.value", rec.pop("output", ""))
            span.set_attribute("tag.tags", rec.pop("tags", []))
            span.set_attribute("metadata", json.dumps(rec, ensure_ascii=False))
