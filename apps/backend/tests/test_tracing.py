"""Eval traces: the product never imports the tracer, and a traced fixture is
one root span with its model calls nested under it."""

import json
import re
from pathlib import Path

import pytest
from test_run_live import FakeClient

from lei.evals import tracing
from lei.evals.run_live import Runner

pytestmark = pytest.mark.gate

SRC = Path(__file__).resolve().parents[1] / "src" / "lei"


def test_nothing_outside_evals_imports_a_tracer() -> None:
    pattern = re.compile(
        r"^\s*(from|import)\s+(opentelemetry|phoenix|openinference|lei\.evals|\.+evals)\b", re.M
    )
    offenders = [
        str(f.relative_to(SRC))
        for f in SRC.rglob("*.py")
        if "evals" not in f.relative_to(SRC).parts and pattern.search(f.read_text(encoding="utf-8"))
    ]
    assert not offenders


def test_untraced_run_needs_no_opentelemetry() -> None:
    # The trace group is not installed in CI; `case(False, ...)` must not reach for it.
    with tracing.case(False, "x", "in") as rec:
        rec["output"] = "out"
    assert rec == {"output": "out"}


def test_a_fixture_is_one_root_with_its_model_calls_under_it() -> None:
    pytest.importorskip("opentelemetry.sdk")
    from opentelemetry import trace
    from opentelemetry.sdk.trace import TracerProvider
    from opentelemetry.sdk.trace.export import SimpleSpanProcessor
    from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter

    exporter = InMemorySpanExporter()
    provider = TracerProvider()
    provider.add_span_processor(SimpleSpanProcessor(exporter))
    trace.set_tracer_provider(provider)

    client = tracing.TracingClient(FakeClient("es", fail_first=1))
    Runner("es", client, trace=True).fixtures(2, "chat")

    spans = exporter.get_finished_spans()
    roots = [s for s in spans if s.parent is None]
    assert len(roots) == 2
    for root in roots:
        assert root.attributes["openinference.span.kind"] == "CHAIN"
        assert root.attributes["input.value"].startswith("HIM: ")
        assert root.attributes["output.value"]
        kids = [s for s in spans if s.parent and s.parent.span_id == root.context.span_id]
        assert {k.attributes["openinference.span.kind"] for k in kids} == {"LLM"}
        assert len(kids) >= 2  # the reply and the judge
    verdicts = sorted(json.loads(r.attributes["metadata"])["judge"] for r in roots)
    assert verdicts == ["fail", "pass"]
