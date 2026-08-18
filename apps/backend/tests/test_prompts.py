"""Prompt invariants, ported from the retired functions.test.ts and
build.test.ts, plus the voice-single-source rule from boundaries.test.ts."""

from pathlib import Path

import pytest

from her_backend.goldens import FAILING_ES
from her_backend.prompts import (
    build_ask_prompt,
    build_chat_prompt,
    build_extract_prompt,
    build_portrait_prompt,
    build_prompt,
    build_tip_prompt,
    few_shot,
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
from her_backend.voice import VOICE

EMPTY = PersonalContext(nombre=None, retrato=None, observaciones=[], temasCerrados=[])
FULL = PersonalContext(
    nombre="Marta",
    retrato="Se ha dado cuenta de que ella se calla antes de decir que algo va mal.",
    observaciones=["Le gusta el jazz noruego.", "Odia madrugar."],
    temasCerrados=["familia"],
)
CONFIDENT = CycleContext(day=22, phase="lutea", stale=False)
STALE = CycleContext(day=None, phase=None, stale=True)


def _all_builders(personal: PersonalContext):
    """One builder per AI function, so a new function cannot skip these gates."""
    return [
        ("tip", build_tip_prompt(TipRequest(kind="tip", cycle=CONFIDENT, personal=personal, anteriores=[]))),
        ("chat", build_chat_prompt(ChatRequest(kind="chat", cycle=CONFIDENT, personal=personal, historial=[], mensaje="Hoy está rara."))),
        ("ask", build_ask_prompt(AskRequest(kind="ask", cycle=CONFIDENT, personal=personal, historial=[]))),
        ("extract", build_extract_prompt(ExtractRequest(kind="extract", cycle=CONFIDENT, personal=personal, pregunta=None, respuesta="Le encanta el cine coreano."))),
        ("portrait", build_portrait_prompt(PortraitRequest(kind="portrait", cycle=CONFIDENT, personal=personal))),
    ]


class TestSystemBlockIsTheCachePrefix:
    def test_byte_identical_across_contexts(self) -> None:
        # The system block is the cache prefix: no day number, name, portrait
        # or date may appear in it, so it must not vary with the request.
        for (_, a), (_, b) in zip(_all_builders(EMPTY), _all_builders(FULL)):
            assert a.system == b.system

    def test_no_volatile_content_leaks_into_system(self) -> None:
        # "Día 22 del ciclo" is renderCycle's exact output; a bare "Día 22"
        # would false-positive on the few-shot goldens, which are static.
        for name, spec in _all_builders(FULL):
            assert "Marta" not in spec.system, name
            assert "Día 22 del ciclo" not in spec.system, name
            assert "jazz noruego" not in spec.system, name

    def test_composes_voice_verbatim(self) -> None:
        # extract is exempt by design: its output is stored observations, not
        # her speaking, so it carries a registro prompt instead of the voice.
        for name, spec in _all_builders(EMPTY):
            if name == "extract":
                assert VOICE not in spec.system
                continue
            assert VOICE in spec.system, name

    def test_system_is_large_enough_to_cache(self) -> None:
        # Opus 5's minimum cacheable prefix is 512 tokens; ~4 chars/token in
        # Spanish puts the floor around 2k characters. Well clear, but pinned.
        spec = build_tip_prompt(TipRequest(kind="tip", cycle=CONFIDENT, personal=EMPTY, anteriores=[]))
        assert len(spec.system) > 3000

    def test_no_failing_golden_in_any_prompt(self) -> None:
        # FAILING_ES is a set of negative fixtures and nothing else.
        for name, spec in _all_builders(FULL):
            for bad in FAILING_ES:
                assert bad.text not in spec.system, name
                assert bad.text not in spec.user, name
        for bad in FAILING_ES:
            assert bad.text not in few_shot()


class TestStaleState:
    def test_tells_the_model_not_to_invent(self) -> None:
        spec = build_tip_prompt(TipRequest(kind="tip", cycle=STALE, personal=EMPTY, anteriores=[]))
        assert "No inventes" in spec.user
        assert "Día " not in spec.user

    def test_never_routes_the_fix_through_her(self) -> None:
        # Eval run one, shoulder-test failure: "dile que se lo pregunte"
        # produced a tip that had him interrogate her mid-walk about the app's
        # stale date. Updating the date is config-screen business.
        spec = build_tip_prompt(TipRequest(kind="tip", cycle=STALE, personal=EMPTY, anteriores=[]))
        assert "pregunte" not in spec.user
        assert "nunca le mandes preguntarle a ella" in spec.user
        assert "configuración" in spec.user


class TestAttribution:
    def test_frames_observations_as_his_account(self) -> None:
        spec = build_tip_prompt(TipRequest(kind="tip", cycle=CONFIDENT, personal=FULL, anteriores=[]))
        assert "su versión" in spec.user
        assert "atribúyelo" in spec.user
        assert "Nunca adoptes su adjetivo" in spec.user

    def test_closed_topics_are_a_hard_exclusion(self) -> None:
        spec = build_ask_prompt(AskRequest(kind="ask", cycle=CONFIDENT, personal=FULL, historial=[]))
        assert "Temas cerrados" in spec.user
        assert "familia" in spec.user

    def test_never_asks_to_fill_a_gap(self) -> None:
        spec = build_ask_prompt(AskRequest(kind="ask", cycle=CONFIDENT, personal=EMPTY, historial=[]))
        assert "no hay huecos que rellenar" in spec.system
        assert "No lo eches en falta" in spec.user

    def test_attribution_rule_repeated_last_on_every_voiced_surface(self) -> None:
        # Eval run one: two fixtures asserted stored observations as fact.
        # extract is exempt: its output is stored observations, not her speaking.
        for name, spec in _all_builders(FULL):
            if name == "extract":
                continue
            assert "la atribución va DENTRO de la frase" in spec.user, name
            assert 'Mal: "Se queda callada' in spec.user, name
            assert 'Bien: "Me has contado que se queda callada' in spec.user, name

    def test_omitted_when_nothing_to_attribute(self) -> None:
        spec = build_tip_prompt(TipRequest(kind="tip", cycle=CONFIDENT, personal=EMPTY, anteriores=[]))
        assert "la atribución va DENTRO de la frase" not in spec.user


class TestPortrait:
    def test_forbids_inventing_observations(self) -> None:
        # Eval run three: a portrait wove in scenes nobody gave it ("vuelve del
        # jardín con otra cara") after a correct "me has contado" opening.
        spec = build_portrait_prompt(PortraitRequest(kind="portrait", cycle=CONFIDENT, personal=FULL))
        assert "No inventes ninguna observación nueva" in spec.system


def test_exactly_five_ai_functions() -> None:
    # Adding a sixth breaks the dispatch loudly; this pins the count so the
    # docs rule ("Five. Adding a sixth breaks the build.") survives the port.
    from her_backend.prompts import _BUILDERS

    assert set(_BUILDERS) == {"tip", "chat", "ask", "extract", "portrait"}
    with pytest.raises(ValueError):
        class _Fake:
            kind = "sixth"
        build_prompt(_Fake())  # type: ignore[arg-type]


def test_voice_has_one_source() -> None:
    # The failure this prevents: a new AI function written in a hurry with its
    # own "be warm and witty" preamble, which then drifts from voice.py.
    src = (Path(__file__).parents[1] / "src" / "her_backend" / "prompts.py").read_text(encoding="utf-8")
    assert "mujer de cincuenta" not in src
    assert "ostura de barra" not in src
