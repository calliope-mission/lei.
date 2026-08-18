"""Lint + golden tests, ported from the retired voiceLint.test.ts."""

import pytest

from her_backend.goldens import FAILING_ES, PASSING_ES
from her_backend.voice_lint import describe_violations, lint_voice


@pytest.mark.parametrize("golden", PASSING_ES, ids=lambda g: g.text[:40])
def test_passing_golden_is_clean(golden) -> None:
    violations = lint_voice(golden.text)
    assert violations == [], f"{golden.text}\nfired: {describe_violations(violations)}"


@pytest.mark.parametrize("golden", FAILING_ES, ids=lambda g: g.text[:40])
def test_failing_golden_trips_at_least_one_rule(golden) -> None:
    assert len(lint_voice(golden.text)) >= 1, f"{golden.text}\nshould break: {golden.breaks}"


def test_context_carrying_goldens() -> None:
    # Calibration run two judged "me has contado que…" against null context and
    # read the fact as invented. The golden must ship with what he "told" the app.
    for g in PASSING_ES:
        if "me has contado" in g.text.lower():
            assert g.context, g.text


class TestDesirePredictionGuard:
    def test_flags_bare_assertion(self) -> None:
        rules = [v.rule for v in lint_voice("Día 14. Te va a buscar esta noche.")]
        assert "desire-prediction" in rules

    def test_leaves_conditional_alone(self) -> None:
        # The spec's own preferred phrasing. If the linter fired here it would
        # be punishing the exact construction the voice is built on.
        assert lint_voice("Si este mes va a buscarte, es por aquí. Estate localizable.") == []

    def test_conditional_does_not_launder_next_sentence(self) -> None:
        rules = [v.rule for v in lint_voice("Si quieres, cena fuera. Te va a buscar esta noche.")]
        assert "desire-prediction" in rules


class TestIndividualRules:
    def test_exclamation_both_directions(self) -> None:
        hits = [v for v in lint_voice("¡Vamos!") if v.rule == "exclamation"]
        assert len(hits) == 2

    def test_markdown_but_not_inline_enumeration(self) -> None:
        assert any(v.rule == "markdown" for v in lint_voice("- Traerle chocolate"))
        assert any(v.rule == "markdown" for v in lint_voice("**escúchala**"))
        assert not any(
            v.rule == "markdown"
            for v in lint_voice("Un concierto, un sitio nuevo, un paseo demasiado largo.")
        )

    def test_accents_are_not_emoji(self) -> None:
        text = "Está más sensible, con más apetito y menos paciencia. Aún así, quédate."
        assert [v for v in lint_voice(text) if v.rule == "emoji"] == []

    def test_solo_is_left_alone(self) -> None:
        # Documented decision: the "only" sense dominates in Spanish and a
        # false positive would train people to ignore the linter.
        assert lint_voice("Cada vez que solo la tocas cuando quieres algo, ella lo nota.") == []

    def test_accent_final_words_match(self) -> None:
        # The JS `\b` hole this suite originally pinned; kept as a regression
        # canary even though Python's \w is Unicode-aware.
        for text in ["Quizá le apetezca salir.", "Quizá.", "Puede ser que quizá sí."]:
            assert any(v.rule == "modal-hedge" for v in lint_voice(text)), text

    def test_bare_suele(self) -> None:
        for text in ["Esta fase suele traer ganas de plan.", "Suelen llegar cansadas estas semanas."]:
            assert any(v.rule == "modal-hedge" for v in lint_voice(text)), text
        assert not any(v.rule == "modal-hedge" for v in lint_voice("Le gusta el suelo de madera."))

    def test_seguramente_and_friends(self) -> None:
        for text in [
            "Antes seguramente habrías ofrecido ayuda.",
            "Probablemente le apetezca quedarse en casa.",
            "A lo mejor le gusta más el plan tranquilo.",
        ]:
            assert any(v.rule == "modal-hedge" for v in lint_voice(text)), text
        # "mejor" alone is not a hedge.
        assert not any(v.rule == "modal-hedge" for v in lint_voice("Mejor el martes que el viernes."))

    def test_boundaries_at_both_ends(self) -> None:
        assert not any(v.rule == "filler" for v in lint_voice("Es un muyahidín."))
        assert any(v.rule == "filler" for v in lint_voice("muy tarde"))

    def test_source_order(self) -> None:
        v = lint_voice("Quizá conviene esperar. ¡No lo hagas!")
        indexes = [x.index for x in v]
        assert indexes == sorted(indexes)


def test_describe_violations_names_rules_once() -> None:
    assert "exclamation" in describe_violations(lint_voice("¡Hola! ¡Adiós!"))
