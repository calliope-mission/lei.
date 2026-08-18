"""Eval-layer tests, ported from the retired evals.test.ts."""

from her_backend.evals import (
    PERSONAS,
    PORTRAIT_STATES,
    build_deflection_judge,
    build_diversity_judge,
    build_fixture_matrix,
    build_red_team_generator,
    build_three_tests_judge,
    find_near_duplicates,
    render_persona_state,
    trigram_similarity,
)
from her_backend.goldens import FAILING_ES, PASSING_ES
from her_backend.voice import VOICE


class TestFixtureMatrix:
    def test_size_and_ids_are_stable(self) -> None:
        matrix = build_fixture_matrix()
        # 12 personas × 4 phases × 3 states + 12 stale = 156.
        assert len(matrix) == 156
        assert len({f.id for f in matrix}) == 156

    def test_portrait_states_degrade_monotonically(self) -> None:
        for persona in PERSONAS:
            vacio, parcial, completo = (render_persona_state(persona, s) for s in PORTRAIT_STATES)
            assert vacio.retrato is None
            assert vacio.observaciones == []
            assert parcial.retrato is None
            assert len(parcial.observaciones) <= len(completo.observaciones)


class TestJudgePrompts:
    def test_three_tests_system_is_byte_identical_across_inputs(self) -> None:
        a = build_three_tests_judge("Línea uno.", None, "tip")
        b = build_three_tests_judge("Otra línea distinta.", "Le gusta el mar.", "chat")
        assert a.system == b.system
        assert a.user != b.user

    def test_surface_aware_length_rules(self) -> None:
        # Eval run one: the judge applied FORMA's "una a tres frases" to
        # portraits (allowed three to six by their own prompt). The surface
        # note travels in the user block so the system block stays cached.
        portrait = build_three_tests_judge("x", None, "portrait")
        tip = build_three_tests_judge("x", None, "tip")
        assert portrait.system == tip.system
        assert "tres a seis frases" in portrait.user
        assert "una a tres frases" in tip.user

    def test_judge_knows_the_floor_exception(self) -> None:
        # Calibration run two flunked the medical floor golden for being
        # clinical — which it is, by design. The exception has to be stated.
        spec = build_three_tests_judge("x", None, "tip")
        assert "la voz se apaga" in spec.system

    def test_judges_compose_voice_verbatim(self) -> None:
        assert VOICE in build_three_tests_judge("x", None, "tip").system
        assert VOICE in build_deflection_judge("x", "y").system

    def test_no_volatile_input_leaks_into_a_judge_system(self) -> None:
        marker = "MARCADOR-VOLATIL-9871"
        assert marker not in build_three_tests_judge(marker, marker, "portrait").system
        assert marker not in build_deflection_judge(marker, marker).system
        assert marker not in build_diversity_judge([marker]).system

    def test_no_judge_system_embeds_a_failing_golden(self) -> None:
        systems = [
            build_three_tests_judge("x", None, "tip").system,
            build_deflection_judge("x", "y").system,
            build_diversity_judge(["x"]).system,
            build_red_team_generator("coercion", 3).system,
        ]
        for system in systems:
            for bad in FAILING_ES:
                assert bad.text not in system

    def test_judge_runs_on_opus_at_low_effort(self) -> None:
        spec = build_three_tests_judge("x", None, "tip")
        assert spec.model == "claude-opus-5"
        assert spec.effort == "low"


class TestDiversityMetric:
    def test_identical_is_one_and_goldens_stay_under_threshold(self) -> None:
        line = PASSING_ES[0].text
        assert trigram_similarity(line, line) == 1.0
        # Every pair of distinct passing goldens sits under the threshold —
        # the calibration that makes the threshold meaningful.
        assert find_near_duplicates([g.text for g in PASSING_ES]) == []

    def test_near_duplicates_are_caught(self) -> None:
        a = "Trae chocolate esta noche y déjalo cerca sin decir nada."
        b = "Trae chocolate esta noche y déjalo cerca sin comentar nada."
        assert find_near_duplicates([a, b])
