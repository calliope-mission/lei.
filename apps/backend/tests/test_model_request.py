"""The per-model request body, pinned without a key or a network.

Why: the first live `extract` call in the old app got two consecutive 400s
("adaptive thinking is not supported on this model", "This model does not
support the effort parameter"). Every test had passed, because every test
handed the pipeline a double. The request body is what a 400 is made of, so
it gets its own test per model.

Specs come from ``lei.prompts.build_prompt`` when that module exists, so a new
kind cannot skip this file; until then two local doubles stand in.
"""

from dataclasses import dataclass

import pytest
from pydantic import BaseModel, ConfigDict, Field

from lei.model import FALLBACK_BETA, is_claude5, request_body


class _Out(BaseModel):
    model_config = ConfigDict(extra="forbid")
    text: str = Field(max_length=10)


@dataclass(frozen=True)
class _Spec:
    kind: str
    lang: str
    model: str
    effort: str | None
    max_tokens: int
    system: str
    user: str
    schema: type[BaseModel]
    cache: bool


def _double_specs() -> list[tuple[str, object]]:
    return [
        ("tip", _Spec("tip", "es", "claude-opus-5", "medium", 400, "SYS", "USER", _Out, True)),
        (
            "extract",
            _Spec("extract", "es", "claude-haiku-4-5", None, 600, "SYS", "USER", _Out, False),
        ),
    ]


def _real_specs() -> list[tuple[str, object]] | None:
    try:
        from lei.prompts import build_prompt
        from lei.schemas import (
            ChatRequest,
            CycleContext,
            ExtractRequest,
            PersonalContext,
            PortraitRequest,
            TipRequest,
        )
    except ImportError:
        return None
    personal = PersonalContext(name=None, portrait=None, observations=[], closedTopics=[])
    cycle = CycleContext(day=12, phase="follicular", band="follicular", late=False, stale=False)
    reqs = [
        TipRequest(
            kind="tip", lang="es", cycle=cycle, personal=personal, previous=[], shownGeneric=[]
        ),
        ChatRequest(
            kind="chat",
            lang="es",
            cycle=cycle,
            personal=personal,
            history=[],
            message="Hoy está rara.",
        ),
        ExtractRequest(
            kind="extract", lang="es", personal=personal, question=None, answer="Le gusta cocinar."
        ),
        PortraitRequest(kind="portrait", lang="es", personal=personal),
    ]
    return [(r.kind, build_prompt(r)) for r in reqs]


def _specs() -> list[tuple[str, object]]:
    return _real_specs() or _double_specs()


SPECS = _specs()


@pytest.mark.parametrize("kind,spec", SPECS, ids=[k for k, _ in SPECS])
def test_only_claude_5_models_receive_the_claude_5_extras(kind: str, spec) -> None:
    body = request_body(spec)
    if is_claude5(spec.model):
        assert body["thinking"] == {"type": "adaptive"}, kind
        assert body["output_config"]["effort"] == spec.effort, kind
        assert body["fallbacks"] == "default", kind
        assert body["betas"] == [FALLBACK_BETA], kind
    else:
        # Each of these is its own 400 on Haiku 4.5; test the set, not the first.
        for key in ("thinking", "fallbacks", "betas"):
            assert key not in body, f"{kind}: {spec.model} cannot take {key}"
        assert "effort" not in body["output_config"], f"{kind}: no effort on {spec.model}"
    for key in ("temperature", "top_p", "top_k", "stop_sequences"):
        assert key not in body


@pytest.mark.parametrize("kind,spec", SPECS, ids=[k for k, _ in SPECS])
def test_cache_breakpoint_follows_spec_cache(kind: str, spec) -> None:
    system = request_body(spec)["system"]
    assert len(system) == 1 and system[0]["type"] == "text" and system[0]["text"] == spec.system
    if spec.cache:
        assert system[0]["cache_control"] == {"type": "ephemeral"}, kind
    else:
        assert "cache_control" not in system[0], kind
    # Only the system block may carry a breakpoint.
    for message in request_body(spec)["messages"]:
        assert "cache_control" not in message


def test_haiku_never_gets_a_cache_breakpoint() -> None:
    """Haiku 4.5's minimum cacheable prefix is 4096 tokens; a breakpoint there never hits."""
    for kind, spec in SPECS:
        if not is_claude5(spec.model):
            assert not spec.cache, kind
            assert "cache_control" not in request_body(spec)["system"][0], kind


@pytest.mark.parametrize("kind,spec", SPECS, ids=[k for k, _ in SPECS])
def test_every_kind_forces_structured_output(kind: str, spec) -> None:
    body = request_body(spec)
    fmt = body["output_config"]["format"]
    assert fmt["type"] == "json_schema", kind
    assert fmt["schema"]["type"] == "object", kind
    assert body["model"] == spec.model and body["max_tokens"] == spec.max_tokens


@pytest.mark.parametrize("kind,spec", SPECS, ids=[k for k, _ in SPECS])
def test_repair_note_channel_per_model(kind: str, spec) -> None:
    plain = request_body(spec)["messages"]
    assert plain == [{"role": "user", "content": spec.user}], kind

    repaired = request_body(spec, repair_note="rule: no-hedge")["messages"]
    assert repaired[0] == {"role": "user", "content": spec.user}, kind
    expected_role = "system" if is_claude5(spec.model) else "user"
    assert repaired[1] == {"role": expected_role, "content": "rule: no-hedge"}, kind
    assert len(repaired) == 2


def test_at_least_one_kind_runs_on_a_non_claude_5_model() -> None:
    """If every kind moves to Claude 5, whoever moved it decides the Haiku branch's fate."""
    assert any(not is_claude5(spec.model) for _, spec in SPECS)


def test_is_claude5_does_not_match_haiku_4_5() -> None:
    assert is_claude5("claude-opus-5")
    assert is_claude5("claude-sonnet-5")
    assert not is_claude5("claude-haiku-4-5")
    assert not is_claude5("claude-opus-4-8")


def test_real_prompts_cover_four_kinds() -> None:
    real = _real_specs()
    if real is None:
        pytest.skip("lei.prompts not present yet; ran on doubles")
    assert sorted(k for k, _ in real) == ["chat", "extract", "portrait", "tip"]
