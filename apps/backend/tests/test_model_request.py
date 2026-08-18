"""The per-model request shape, pinned without a key or a network.

Why this file exists: on 2026-08-18 the web app called `extractObservations` for
the first time against a real key and got two consecutive 400s — "adaptive
thinking is not supported on this model", then "This model does not support the
effort parameter". Both parameters are Claude 5 features, and extraction is the
one function routed to Haiku 4.5.

It had passed every test in the suite, because every test hands the pipeline a
model double. The live eval exercises the four generative functions; extraction
never left a stub. So the request body — the thing a 400 is actually made of —
had no test at all for the one model that rejects half of it.
"""

import pytest

from her_backend.model import request_extras
from her_backend.prompts import (
    build_ask_prompt,
    build_chat_prompt,
    build_extract_prompt,
    build_portrait_prompt,
    build_tip_prompt,
)
from her_backend.schemas import (
    AskRequest,
    ChatRequest,
    CycleContext,
    ExtractRequest,
    PersonalContext,
    PortraitRequest,
    TipRequest,
)

_CLAUDE_5 = {"claude-opus-5", "claude-sonnet-5"}

EMPTY = PersonalContext(nombre=None, retrato=None, observaciones=[], temasCerrados=[])
CYCLE = CycleContext(day=12, phase="folicular", stale=False)


def _specs():
    """One built prompt per AI function, so a new function cannot skip this."""
    return [
        ("tip", build_tip_prompt(TipRequest(kind="tip", cycle=CYCLE, personal=EMPTY, anteriores=[]))),
        (
            "chat",
            build_chat_prompt(
                ChatRequest(kind="chat", cycle=CYCLE, personal=EMPTY, historial=[], mensaje="Hoy está rara.")
            ),
        ),
        ("ask", build_ask_prompt(AskRequest(kind="ask", cycle=CYCLE, personal=EMPTY, historial=[]))),
        (
            "extract",
            build_extract_prompt(
                ExtractRequest(
                    kind="extract",
                    cycle=CYCLE,
                    personal=EMPTY,
                    pregunta=None,
                    respuesta="Le gusta cocinar sin receta.",
                )
            ),
        ),
        ("portrait", build_portrait_prompt(PortraitRequest(kind="portrait", cycle=CYCLE, personal=EMPTY))),
    ]


@pytest.mark.parametrize("kind,spec", _specs(), ids=[k for k, _ in _specs()])
def test_only_claude_5_models_receive_thinking_and_effort(kind: str, spec) -> None:
    extras = request_extras(spec)

    if spec.model in _CLAUDE_5:
        assert extras["thinking"] == {"type": "adaptive"}, kind
        assert extras["output_config"]["effort"] == spec.effort, kind
        assert extras["fallbacks"] == "default", kind
        assert extras["betas"] == ["server-side-fallback-2026-07-01"], kind
    else:
        # Haiku 4.5 rejects all three outright, each with its own 400 — they were
        # discovered one restart at a time, which is the argument for testing the
        # whole set rather than the parameter that happened to fail first.
        assert "thinking" not in extras, f"{kind}: {spec.model} cannot take adaptive thinking"
        assert "fallbacks" not in extras, f"{kind}: {spec.model} cannot take fallbacks"
        assert "betas" not in extras, f"{kind}: betas only accompanies fallbacks"
        assert "effort" not in extras["output_config"], (
            f"{kind}: {spec.model} cannot take the effort parameter"
        )


@pytest.mark.parametrize("kind,spec", _specs(), ids=[k for k, _ in _specs()])
def test_every_function_still_forces_structured_output(kind: str, spec) -> None:
    """The one part of the request that is never conditional."""
    fmt = request_extras(spec)["output_config"]["format"]
    assert fmt["type"] == "json_schema", kind
    assert fmt["schema"]["type"] == "object", kind


def test_at_least_one_function_runs_on_a_non_claude_5_model() -> None:
    """Guard against the branch above going untested if routing changes.

    If every function moves to Claude 5 this fails, and whoever moved it decides
    whether to delete the Haiku branch or keep it for the next cheap model.
    """
    models = {spec.model for _, spec in _specs()}
    assert models - _CLAUDE_5, "no function routes to a non-Claude-5 model any more"


def test_the_parametrisation_covers_every_function() -> None:
    assert len(_specs()) == 5
