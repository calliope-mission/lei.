"""The golden set, both halves, in every language: ten passing lines that enter
the prompt as few-shot and must be lint-clean; ten failing lines that never
enter a prompt and must each trip the rule they were written to break."""

import pytest

from lei.goldens import goldens
from lei.goldens.types import BREAKS, Golden
from lei.lint import lint_rules
from lei.lint.engine import describe_violations, lint_voice
from lei.voice import LANGS

pytestmark = pytest.mark.gate


@pytest.mark.parametrize("lang", LANGS)
def test_ten_and_ten(lang: str) -> None:
    g = goldens(lang)
    assert len(g.PASSING) == 10 and len(g.FAILING) == 10
    assert all(isinstance(x, Golden) and x.text.strip() and x.tag for x in g.PASSING + g.FAILING)


@pytest.mark.parametrize("lang", LANGS)
def test_passing_goldens_are_clean(lang: str) -> None:
    offenders = []
    for g in goldens(lang).PASSING:
        violations = lint_voice(g.text, lang)
        if violations:
            offenders.append(f"{g.text[:60]!r}\n    {describe_violations(violations)}")
    assert not offenders, f"{lang} passing goldens:\n  " + "\n  ".join(offenders)


@pytest.mark.parametrize("lang", LANGS)
def test_failing_goldens_fire_the_rule_they_break(lang: str) -> None:
    offenders = []
    for g in goldens(lang).FAILING:
        fired = {v.rule for v in lint_voice(g.text, lang)}
        if not fired:
            offenders.append(f"{g.text[:60]!r}: nothing fired, should break {g.tag}")
        elif g.tag not in fired:
            offenders.append(f"{g.text[:60]!r}: fired {sorted(fired)}, tagged {g.tag}")
    assert not offenders, f"{lang} failing goldens:\n  " + "\n  ".join(offenders)


def test_breaks_are_ten_distinct_keys() -> None:
    assert len(BREAKS) == 10 and len(set(BREAKS)) == 10


@pytest.mark.parametrize("lang", LANGS)
def test_breaks_parity(lang: str) -> None:
    # Identical across languages, each key exactly once.
    assert sorted(g.tag for g in goldens(lang).FAILING) == sorted(BREAKS)


@pytest.mark.parametrize("lang", LANGS)
def test_every_break_is_a_lint_rule(lang: str) -> None:
    names = {r.name for r in lint_rules(lang).RULES} | {"desire-prediction"}
    assert set(BREAKS) <= names, set(BREAKS) - names
