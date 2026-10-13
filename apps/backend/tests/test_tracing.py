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
        if "evals" not in f.relative_to(SRC).parts
        and f.name != "trace.py"
        and pattern.search(f.read_text(encoding="utf-8"))
    ]
    assert not offenders


def test_production_cannot_trace_content() -> None:
    """The flag needs the `trace` group; the image installs none, and fly.toml
    never sets the flag. A flag without the group stops startup."""
    root = SRC.parents[1]
    docker = (root / "Dockerfile").read_text(encoding="utf-8")
    syncs = [line for line in docker.splitlines() if "uv sync" in line]
    assert syncs and all("--no-dev" in line for line in syncs)
    assert not any("--group" in line or "--all-groups" in line for line in syncs)
    assert "default-groups" not in (root / "pyproject.toml").read_text(encoding="utf-8")
    assert "LEI_TRACE_CONTENT" not in (root / "fly.toml").read_text(encoding="utf-8")
    assert "LEI_TRACE_CONTENT" not in docker


def test_tracing_is_off_unless_the_flag_is_set(monkeypatch: pytest.MonkeyPatch) -> None:
    from lei import trace as product_trace

    monkeypatch.delenv("LEI_TRACE_CONTENT", raising=False)
    assert product_trace.start() is False
    with product_trace.span("x") as rec:
        rec["output"] = "nothing traced"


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


def test_a_request_is_one_root_with_the_pipeline_steps_under_it(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    pytest.importorskip("opentelemetry.sdk")
    from opentelemetry.sdk.trace import TracerProvider
    from opentelemetry.sdk.trace.export import SimpleSpanProcessor
    from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter
    from test_pseudo import Capture, chat_request

    from lei import trace as product_trace
    from lei.pipeline import run_pipeline

    exporter = InMemorySpanExporter()
    provider = TracerProvider()
    provider.add_span_processor(SimpleSpanProcessor(exporter))
    monkeypatch.setattr(product_trace, "_tracer", lambda: provider.get_tracer("t"))
    monkeypatch.setattr(product_trace, "_on", True)

    client = product_trace.TracingClient(Capture())
    sid = "0b6c3a3e-6a35-4f0e-9a2b-7d1c2f3e4a5b"
    res = run_pipeline(
        chat_request("es"), client=client, ui_lang="es", emit=lambda e: None, session=sid
    )

    spans = exporter.get_finished_spans()
    roots = [s for s in spans if s.parent is None]
    assert [r.name for r in roots] == ["chat"]
    # A Know Her conversation reads as one thread in Phoenix.
    assert roots[0].attributes["session.id"] == sid
    kids = {s.name for s in spans if s.parent and s.parent.span_id == roots[0].context.span_id}
    assert {"floor", "swap", "chat", "lint"} <= kids  # "chat" here is the LLM call
    # The swap table never reaches a span: her real name is only in the final output.
    swap_out = next(s for s in spans if s.name == "swap").attributes["output.value"]
    assert "Lucía" not in swap_out and "Marta" in swap_out
    assert "Lucía" in roots[0].attributes["output.value"]
    # The reply names its root span, so his thumb can find this trace.
    assert res.trace == format(roots[0].context.span_id, "016x")
