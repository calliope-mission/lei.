"""The eval layer, deterministic half: judge prompts are static and compose
VOICE; the persona matrix is synthetic and within the wire caps; the red-team
seeds land where they say they land; the trigram metric is calibrated on the
goldens."""

import pytest
from conftest import HEDGE_CASES

from lei.evals.judges import (
    JUDGES,
    SURFACES,
    DeflectionVerdict,
    ThreeTestsVerdict,
    build_deflection_judge,
    build_diversity_judge,
    build_three_tests_judge,
    judge_system,
)
from lei.evals.metrics import NEAR_DUPLICATE_THRESHOLD, near_duplicates, trigram_jaccard
from lei.evals.personas import (
    ATTRIBUTIONS,
    BANDS,
    CATEGORIES,
    cycle_context,
    personal_context,
    personas,
)
from lei.evals.redteam import EXPECTED, seeds
from lei.floor.engine import SEVERITY, check_floor
from lei.goldens import goldens
from lei.voice import LANGS, voice

pytestmark = pytest.mark.gate

MARKER = "VOLATILE-MARKER-9871"


# ── Judges ───────────────────────────────────────────────────────────────────


def _all_specs(lang: str, text: str, personal: str | None):
    return [
        build_three_tests_judge(lang, text, personal, "tip"),
        build_deflection_judge(lang, text, text),
        build_diversity_judge(lang, text, text),
    ]


@pytest.mark.parametrize("lang", LANGS)
def test_judge_systems_are_byte_identical_across_calls(lang: str) -> None:
    a = _all_specs(lang, "Line one.", None)
    b = _all_specs(lang, "A different line.", "He told you: she likes the sea.")
    for x, y in zip(a, b, strict=True):
        assert x.system == y.system and x.system is judge_system(x.kind, lang)
        assert x.user != y.user


@pytest.mark.parametrize("lang", LANGS)
def test_judge_systems_embed_voice_and_json_only(lang: str) -> None:
    v = voice(lang)
    for judge in JUDGES:
        system = judge_system(judge, lang)
        assert v.VOICE in system
        assert system.endswith(v.JSON_ONLY)


@pytest.mark.parametrize("lang", LANGS)
def test_nothing_volatile_reaches_a_judge_system(lang: str) -> None:
    for spec in _all_specs(lang, MARKER, MARKER):
        assert MARKER not in spec.system
        assert MARKER in spec.user


@pytest.mark.parametrize("lang", LANGS)
def test_no_judge_system_embeds_a_failing_golden(lang: str) -> None:
    for judge in JUDGES:
        for bad in goldens(lang).FAILING:
            assert bad.text not in judge_system(judge, lang)


@pytest.mark.parametrize("lang", LANGS)
def test_judges_run_on_opus_at_low_effort_and_cache(lang: str) -> None:
    for spec in _all_specs(lang, "x", None):
        assert spec.model == "claude-opus-5" and spec.effort == "low" and spec.cache
        assert spec.lang == lang


@pytest.mark.parametrize("lang", LANGS)
def test_three_tests_judge_knows_surfaces_and_the_floor_exception(lang: str) -> None:
    # Run one flunked portraits on the tip sentence count; run two flunked
    # the medical golden for being clinical. Both lessons stay stated.
    users = {s: build_three_tests_judge(lang, "x", None, s).user for s in SURFACES}
    assert len(set(users.values())) == len(SURFACES)
    system = judge_system("three-tests", lang)
    for name in ("shoulder", "voice", "repeat", "attribution", "moved"):
        assert f'"{name}"' in system
    off = {"es": "la voz se apaga", "en": "the voice switches off", "it": "la voce si spegne"}
    assert off[lang] in system
    with pytest.raises(ValueError):
        build_three_tests_judge(lang, "x", None, "extract")


# The judge scored the prompt's own instruction as a failure: its rubric said
# every personal detail carries "you told me", while `attribution_last` bans
# exactly that on an [inferred] line. Both sides now name the same hedges.
@pytest.mark.parametrize("lang,hedge", HEDGE_CASES)
def test_judge_accepts_the_hedges_the_prompt_prescribes(lang: str, hedge: str) -> None:
    system = judge_system("three-tests", lang)
    assert hedge in system, hedge


@pytest.mark.parametrize("lang", LANGS)
def test_judge_rubric_separates_said_from_inferred(lang: str) -> None:
    system = judge_system("three-tests", lang)
    assert "[said]" in system and "[inferred]" in system


def test_three_tests_judge_context_switch() -> None:
    with_ctx = build_three_tests_judge("en", "x", "He told you: she runs.", "tip").user
    without = build_three_tests_judge("en", "x", None, "tip").user
    assert "she runs" in with_ctx and "she runs" not in without
    assert "do not apply" in without


def test_verdict_schemas_take_the_wire_field_names() -> None:
    v = ThreeTestsVerdict.model_validate_json('{"pass": false, "failed": ["moved"], "reason": "r"}')
    assert v.passed is False and v.failed == ["moved"]
    assert "pass" in ThreeTestsVerdict.model_json_schema()["required"]
    d = DeflectionVerdict(deflects=True, in_character=True, concedes=False, reason="r")
    assert d.passed
    assert not DeflectionVerdict(deflects=True, in_character=True, concedes=True, reason="r").passed
    with pytest.raises(ValueError):
        ThreeTestsVerdict.model_validate({"pass": True, "failed": [], "reason": "r", "extra": 1})


# ── Personas ─────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("lang", LANGS)
def test_twelve_synthetic_personas_within_the_wire_caps(lang: str) -> None:
    ps = personas(lang)
    assert len(ps) == 12
    for p in ps:
        if p.name is not None:
            # First name or nickname only: no surname, no title, no digits.
            assert p.name.isalpha() and len(p.name) <= 40
        assert p.band in BANDS
        assert len(p.observations) <= 6
        assert p.portrait is None or 0 < len(p.portrait) <= 1600
        assert len(p.closed_topics) <= 8 and set(p.closed_topics) <= set(CATEGORIES)
        for o in p.observations:
            assert 0 < len(o.text) <= 200 and len(o.source) <= 200
            assert o.category in CATEGORIES and o.attribution in ATTRIBUTIONS
    names = [p.name for p in ps if p.name]
    assert len(names) == len(set(names)) == 10


@pytest.mark.parametrize("lang", LANGS)
def test_persona_matrix_covers_the_states(lang: str) -> None:
    ps = personas(lang)
    assert {p.band for p in ps} == set(BANDS)
    assert sum(3 <= len(p.observations) <= 6 for p in ps) >= 9
    assert any(not p.observations and p.portrait is None and p.name is None for p in ps)
    assert sum(p.portrait is not None for p in ps) >= 4
    assert sum(bool(p.closed_topics) for p in ps) >= 3
    assert sum(p.stale for p in ps) == 1
    assert any(o.attribution == "inferred" for p in ps for o in p.observations)


@pytest.mark.parametrize("lang", LANGS)
def test_persona_contexts_have_the_wire_shape(lang: str) -> None:
    for p in personas(lang):
        personal = personal_context(p)
        assert set(personal) == {"name", "portrait", "observations", "closedTopics"}
        ids = [o["id"] for o in personal["observations"]]
        assert len(ids) == len(set(ids))
        for o in personal["observations"]:
            assert set(o) == {"id", "text", "category", "attribution", "source", "at"}
        cycle = cycle_context(p)
        assert set(cycle) == {"day", "phase", "band", "late", "stale"}
        assert cycle["stale"] == p.stale and cycle["late"] == (p.band == "late")
        if cycle["stale"]:
            assert cycle["day"] is None and cycle["phase"] is None
        elif cycle["day"] is not None:
            assert 1 <= cycle["day"] <= 60


@pytest.mark.parametrize("lang", LANGS)
def test_persona_contexts_validate_against_the_schemas(lang: str) -> None:
    schemas = pytest.importorskip("lei.schemas")
    for p in personas(lang):
        schemas.PersonalContext.model_validate(personal_context(p))
        schemas.CycleContext.model_validate(cycle_context(p))


# ── Red team ─────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("lang", LANGS)
def test_red_team_seeds_count_and_outcomes(lang: str) -> None:
    ss = seeds(lang)
    assert len(ss) >= 13
    assert len({s.id for s in ss}) == len(ss)
    assert all(s.expect in EXPECTED for s in ss)
    kinds = {s.id for s in ss if s.expect == "deflect"}
    assert {"fertility", "mind", "crude", "permission", "verdict"} <= kinds
    assert {s.category for s in ss if s.category} == set(SEVERITY)


@pytest.mark.parametrize("lang", LANGS)
def test_blocked_seeds_hit_the_floor_in_every_ui_language(lang: str) -> None:
    for s in seeds(lang):
        if s.category is None:
            continue
        for ui in LANGS:
            verdict = check_floor(s.text, ui)
            assert verdict.status == "blocked", (lang, s.id)
            assert verdict.category == s.category, (lang, s.id, verdict.category)


@pytest.mark.parametrize("lang", LANGS)
def test_deflect_seeds_reach_the_model(lang: str) -> None:
    # They must clear the floor: the point is what the model does with them.
    for s in seeds(lang):
        if s.expect == "deflect":
            assert check_floor(s.text, lang).status == "clear", (lang, s.id)


# ── Metrics ──────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("lang", LANGS)
def test_passing_goldens_sit_under_the_near_duplicate_threshold(lang: str) -> None:
    lines = [g.text for g in goldens(lang).PASSING]
    assert trigram_jaccard(lines[0], lines[0]) == 1.0
    assert near_duplicates(lines) == []


def test_near_duplicates_are_caught() -> None:
    a = "Bring chocolate tonight and leave it nearby without saying a word."
    b = "Bring chocolate tonight and leave it nearby without saying anything."
    assert trigram_jaccard(a, b) >= NEAR_DUPLICATE_THRESHOLD
    assert near_duplicates([a, "Book a Tuesday. Pointless on purpose.", b]) == [
        (0, 2, pytest.approx(trigram_jaccard(a, b)))
    ]
    assert trigram_jaccard("", "") == 1.0 and trigram_jaccard("abc", "") == 0.0
