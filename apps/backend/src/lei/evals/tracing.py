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

from lei.trace import TracingClient

__all__ = ["TracingClient", "case", "start"]


def start(project: str) -> Any:
    """Register the Phoenix exporter; returns the provider, to flush at the end."""
    from phoenix.otel import register

    from lei import trace

    # The pipeline's own spans (floor, swap, lint) nest under each fixture too.
    trace.enable()
    return register(project_name=project, batch=True, verbose=False)


def _tracer() -> Any:
    from opentelemetry import trace

    return trace.get_tracer("lei.evals")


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
