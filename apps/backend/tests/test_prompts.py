"""Prompt invariants per (kind, lang), ported from ``main``'s test_prompts.py:
the system block is the cache prefix and carries nothing volatile; VOICE is
composed everywhere but extract; FAILING goldens never enter a prompt; the
stale rendering never routes the fix through her; the attribution rule comes
last and keeps the said/inferred mark."""

import string
from pathlib import Path

import pytest

from lei.content import content
from lei.goldens import goldens
from lei.lint.engine import SURFACES, lint_voice
from lei.prompts import (
    BUILDERS,
    PromptSpec,
    build_prompt,
    few_shot,
    prompt_text,
    render_cycle,
    render_personal,
)
from lei.schemas import (
    ChatRequest,
    CycleContext,
    ExtractRequest,
    Observation,
    PersonalContext,
    PortraitRequest,
    TipRequest,
    Turn,
)
from lei.voice import LANGS, voice

EMPTY = PersonalContext(name=None, portrait=None, observations=[], closedTopics=[])
FULL = PersonalContext(
    name="Marta",
    portrait="PORTRAIT_CANARY: se ha dado cuenta de que se calla antes de decir que algo va mal.",
    observations=[
        Observation(
            id="o1",
            text="Le gusta el jazz noruego.",
            category="music",
            attribution="said",
            source="SOURCE_CANARY",
            at="2026-08-28",
        ),
        Observation(
            id="o2",
            text="Odia madrugar.",
            category="general",
            attribution="inferred",
            source="SOURCE_CANARY",
            at="2026-08-28",
        ),
    ],
    closedTopics=["events"],
)
CLOSED_ONLY = PersonalContext(name=None, portrait=None, observations=[], closedTopics=["food"])
CONFIDENT = CycleContext(day=22, phase="luteal", band="luteal-early", late=False, stale=False)
LATE = CycleContext(day=31, phase="luteal", band="late", late=True, stale=False)
STALE = CycleContext(day=None, phase=None, band="stale", late=False, stale=True)

OPUS_KINDS = ("tip", "chat", "portrait")
KINDS = (*OPUS_KINDS, "extract")


def _all(
    lang: str, personal: PersonalContext, cycle: CycleContext = CONFIDENT
) -> dict[str, PromptSpec]:
    """One spec per AI function, so a new function cannot skip these gates."""
    reqs = [
        TipRequest(
            kind="tip",
            lang=lang,
            cycle=cycle,
            personal=personal,
            previous=["PREVIOUS_CANARY"],
            shownGeneric=["HERO_CANARY"],
        ),
        ChatRequest(
            kind="chat",
            lang=lang,
            cycle=cycle,
            personal=personal,
            history=[
                Turn(role="him", text="HISTORY_CANARY"),
                Turn(role="her", text="REPLY_CANARY"),
            ],
            message="MESSAGE_CANARY",
        ),
        ExtractRequest(
            kind="extract",
            lang=lang,
            personal=personal,
            question="QUESTION_CANARY",
            answer="ANSWER_CANARY",
        ),
        PortraitRequest(kind="portrait", lang=lang, personal=personal),
    ]
    return {r.kind: build_prompt(r) for r in reqs}


CANARIES = (
    "Marta",
    "PORTRAIT_CANARY",
    "SOURCE_CANARY",
    "jazz noruego",
    "PREVIOUS_CANARY",
    "HERO_CANARY",
    "HISTORY_CANARY",
    "REPLY_CANARY",
    "MESSAGE_CANARY",
    "QUESTION_CANARY",
    "ANSWER_CANARY",
    "2026",
)


@pytest.mark.parametrize("lang", LANGS)
class TestSystemBlockIsTheCachePrefix:
    def test_byte_identical_across_contexts(self, lang: str) -> None:
        a, b, c = _all(lang, EMPTY), _all(lang, FULL), _all(lang, FULL, STALE)
        for kind in KINDS:
            assert a[kind].system == b[kind].system == c[kind].system, kind

    def test_no_volatile_content_leaks_into_system(self, lang: str) -> None:
        for kind, spec in _all(lang, FULL).items():
            for canary in CANARIES:
                assert canary not in spec.system, (kind, canary)
            assert render_cycle(CONFIDENT, lang) not in spec.system, kind

    def test_composes_voice_verbatim_except_extract(self, lang: str) -> None:
        v = voice(lang).VOICE
        specs = _all(lang, EMPTY)
        for kind in OPUS_KINDS:
            assert v in specs[kind].system, kind
            assert specs[kind].system.startswith(v), kind
        assert v not in specs["extract"].system

    def test_opus_systems_are_large_enough_to_cache(self, lang: str) -> None:
        # Opus 5's cache floor is 512 tokens; ~4 chars/token puts it near 2k
        # characters. Well clear, but pinned.
        for kind, spec in _all(lang, EMPTY).items():
            if kind in OPUS_KINDS:
                assert len(spec.system) > 3000, kind

    def test_no_failing_golden_in_any_prompt(self, lang: str) -> None:
        failing = [g.text for g in goldens(lang).FAILING]
        for kind, spec in _all(lang, FULL).items():
            for bad in failing:
                assert bad not in spec.system and bad not in spec.user, kind
        shot = few_shot(lang)
        assert all(bad not in shot for bad in failing)
        assert all(g.text in shot for g in goldens(lang).PASSING)

    def test_no_exemplar_breaks_the_surface_it_is_pasted_into(self, lang: str) -> None:
        # Few-shot beats instruction: a golden that runs past the chat cap,
        # sitting under a block that states the cap, teaches the overrun.
        for surface in SURFACES:
            shot = few_shot(lang, surface)
            shown = [g for g in goldens(lang).PASSING if g.text in shot]
            assert shown, f"{lang}/{surface} has no exemplar left"
            for g in shown:
                assert not lint_voice(g.text, lang, surface=surface), (surface, g.text)


@pytest.mark.parametrize("lang", LANGS)
class TestRouting:
    def test_models_effort_tokens_and_cache(self, lang: str) -> None:
        specs = _all(lang, EMPTY)
        for kind, max_tokens in (("tip", 400), ("chat", 500), ("portrait", 700)):
            s = specs[kind]
            assert (s.model, s.effort, s.max_tokens, s.cache) == (
                "claude-opus-5",
                "medium",
                max_tokens,
                True,
            ), kind
        e = specs["extract"]
        assert (e.model, e.effort, e.max_tokens, e.cache) == ("claude-haiku-4-5", None, 600, False)
        assert all(s.lang == lang and s.kind == k for k, s in specs.items())


def test_exactly_four_ai_functions() -> None:
    assert set(BUILDERS) == set(KINDS)

    class _Fake:
        kind = "ask"

    with pytest.raises(ValueError):
        build_prompt(_Fake())  # type: ignore[arg-type]


# What "the fix is his, never routed through her" reads as, per language.
STALE_FIX_IS_HIS = {
    "es": ("nunca le mandes preguntarle a ella", "configuración"),
    "en": ("never send him to ask her", "settings"),
    "it": ("non mandarlo mai a chiedere a lei", "impostazioni"),
}


@pytest.mark.parametrize("lang", LANGS)
class TestRenderCycle:
    def test_stale_never_mentions_a_date_and_never_routes_the_fix_through_her(
        self, lang: str
    ) -> None:
        text = render_cycle(STALE, lang)
        assert not any(ch.isdigit() for ch in text)
        for phrase in STALE_FIX_IS_HIS[lang]:
            assert phrase in text
        # A day with a missing phase is stale too, whatever the flag says.
        assert (
            render_cycle(CycleContext(day=5, phase=None, band="any", late=False, stale=False), lang)
            == text
        )

    def test_confident_carries_day_phase_name_and_register(self, lang: str) -> None:
        text = render_cycle(CONFIDENT, lang)
        phases = content(lang)["phases"]
        assert "22" in text
        assert phases["phases"]["luteal"]["name"] in text
        assert all(line in text for line in phases["register"]["luteal-early"])

    def test_late_is_information_not_a_verdict(self, lang: str) -> None:
        text = render_cycle(LATE, lang)
        assert "31" in text
        assert text == prompt_text(lang)["cycle_late"].format(day=31)
        assert content(lang)["phases"]["phases"]["luteal"]["name"] not in text


@pytest.mark.parametrize("lang", LANGS)
class TestRenderPersonal:
    def test_attribution_rule_is_last_and_lines_carry_their_mark(self, lang: str) -> None:
        t = prompt_text(lang)
        text = render_personal(FULL, lang)
        assert text.endswith(t["attribution_last"])
        assert f"[said] {t['personal_said']} Le gusta el jazz noruego." in text
        assert f"[inferred] {t['personal_inferred']} Odia madrugar." in text
        assert "PORTRAIT_CANARY" in text and "Marta" in text
        assert "SOURCE_CANARY" not in text
        assert "events" in text

    def test_portrait_alone_still_gets_the_rule(self, lang: str) -> None:
        only_portrait = PersonalContext(name=None, portrait="x", observations=[], closedTopics=[])
        assert render_personal(only_portrait, lang).endswith(prompt_text(lang)["attribution_last"])

    def test_empty_says_so_and_omits_the_rule(self, lang: str) -> None:
        t = prompt_text(lang)
        text = render_personal(EMPTY, lang)
        assert t["personal_no_name"] in text and t["personal_empty"] in text
        assert t["attribution_last"] not in text
        closed = render_personal(CLOSED_ONLY, lang)
        assert "food" in closed and t["attribution_last"] not in closed

    def test_a_first_skip_does_not_promise_material_it_just_denied(self, lang: str) -> None:
        # Closed topic, nothing stored: the ordinary paragraph says what he has
        # already told you still works, two lines under "he has told you
        # nothing". `attribution_last` is withheld here, so a model filling
        # that gap has no rule telling it whose account the detail is.
        t = prompt_text(lang)
        closed = render_personal(CLOSED_ONLY, lang)
        assert t["personal_empty"] in closed
        assert t["personal_closed_empty"].format(topics="food") in closed
        assert t["personal_closed"].format(topics="food") not in closed
        # With material, the full paragraph is the right one.
        stocked = render_personal(
            PersonalContext(
                name=None, portrait="x", observations=[], closedTopics=["food"]
            ),
            lang,
        )
        assert t["personal_closed"].format(topics="food") in stocked

    def test_rule_reaches_every_voiced_user_block(self, lang: str) -> None:
        rule = prompt_text(lang)["attribution_last"]
        specs = _all(lang, FULL)
        for kind in OPUS_KINDS:
            assert rule in specs[kind].user, kind
        assert rule not in specs["extract"].user


# The previous_outro names the rotation the model kept skipping: touch, words, out.
ROTATION_NAMES = {
    "es": ("tacto", "palabras", "fuera de casa"),
    "en": ("touch", "words", "out of the house"),
    "it": ("tatto", "parole", "fuori casa"),
}


@pytest.mark.parametrize("lang", LANGS)
class TestSurfaceTails:
    def test_tip_gets_previous_and_shown_generic(self, lang: str) -> None:
        t = prompt_text(lang)
        user = _all(lang, FULL)["tip"].user
        assert "PREVIOUS_CANARY" in user and t["previous_outro"] in user
        assert "HERO_CANARY" in user
        assert user.index("HERO_CANARY") > user.index("PREVIOUS_CANARY")
        bare = build_prompt(
            TipRequest(
                kind="tip", lang=lang, cycle=CONFIDENT, personal=EMPTY, previous=[], shownGeneric=[]
            )
        ).user
        assert t["previous_intro"] not in bare and "{hero}" not in bare
        # The rotation is named, not implied: after "carry the load" tips the
        # outro must point at touch, words, or out of the house.
        for word in ROTATION_NAMES[lang]:
            assert word in t["previous_outro"], (lang, word)

    def test_chat_gets_history_labels_message_and_the_soften_line(self, lang: str) -> None:
        t = prompt_text(lang)
        user = _all(lang, FULL)["chat"].user
        assert f"{t['chat_him']}: HISTORY_CANARY" in user
        assert f"{t['chat_you']}: REPLY_CANARY" in user
        assert t["chat_last"].format(message="MESSAGE_CANARY") in user
        assert t["chat_soften"] in user

    def test_portrait_gets_only_material_he_gave(self, lang: str) -> None:
        t = prompt_text(lang)
        spec = _all(lang, FULL)["portrait"]
        assert voice(lang).PORTRAIT_RULES in spec.system
        assert t["portrait_only_material"] in spec.user

    def test_extract_gets_question_answer_and_stored(self, lang: str) -> None:
        t = prompt_text(lang)
        spec = _all(lang, FULL)["extract"]
        assert t["extract_system"] in spec.system
        assert "QUESTION_CANARY" in spec.user and "ANSWER_CANARY" in spec.user
        assert "jazz noruego" in spec.user
        bare = build_prompt(
            ExtractRequest(kind="extract", lang=lang, personal=EMPTY, question=None, answer="x")
        ).user
        assert t["extract_no_question"] in bare and t["extract_stored_empty"] in bare


# The output caps, in characters, stated to the model with a margin: the wire
# schema loses maxLength, so the prompt is the only place the model reads them.
# (Tip.body 320, Tip.title 60, ChatTurn.text 400, Portrait.text 1200.)
CAPS = {"task_tip": ("300", "55"), "task_chat": ("380",), "task_portrait": ("1100",)}


@pytest.mark.parametrize("lang", LANGS)
def test_task_lines_state_the_caps_in_characters(lang: str) -> None:
    t = prompt_text(lang)
    for key, numbers in CAPS.items():
        for n in numbers:
            assert n in t[key], (lang, key, n)
    specs = _all(lang, EMPTY)
    assert t["task_tip"] in specs["tip"].user
    assert t["task_chat"] in specs["chat"].user
    assert t["task_portrait"] in specs["portrait"].user


def _placeholders(text: str) -> set[str]:
    return {name for _, name, _, _ in string.Formatter().parse(text) if name}


def test_prompt_text_parity_across_languages() -> None:
    es = prompt_text("es")
    for lang in LANGS:
        t = prompt_text(lang)
        assert set(t) == set(es), lang
        for key in es:
            assert _placeholders(t[key]) == _placeholders(es[key]), (lang, key)
            assert t[key].strip(), (lang, key)


def test_voice_has_one_source() -> None:
    # The failure this prevents: a builder written in a hurry with its own
    # "be warm and witty" preamble, which then drifts from voice/.
    folder = Path(__file__).parents[1] / "src" / "lei" / "prompts"
    for path in folder.glob("*.py"):
        src = path.read_text(encoding="utf-8").lower()
        for marker in ("cincuenta", "fifties", "cinquant", "barra", "bartender", "bancone"):
            assert marker not in src, (path.name, marker)
