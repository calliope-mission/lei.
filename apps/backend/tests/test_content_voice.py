"""Every user-facing string in packages/content passes the lint in its own
language. Legal and plain-register surfaces (consent, settings, disclosure,
lock, errors) are exempt from the register rules but never from fertility."""

import re

import pytest

from lei.content import FILES, all_strings, content, content_dir
from lei.lint.engine import describe_violations, lint_voice
from lei.voice import LANGS

pytestmark = pytest.mark.gate

EXEMPT = ("consent.", "ui.settings.", "ui.disclosure.", "ui.lock.", "ui.errors.")


def test_content_dir_is_found() -> None:
    assert (content_dir() / "schema.json").is_file()


@pytest.mark.parametrize("lang", LANGS)
def test_every_file_loads(lang: str) -> None:
    assert set(content(lang)) == set(FILES)


@pytest.mark.parametrize("lang", LANGS)
def test_every_string_passes_the_lint(lang: str) -> None:
    strings = all_strings(lang)
    assert len(strings) > 100, "the extractor found almost nothing"
    offenders = []
    for path, text in strings:
        violations = lint_voice(text, lang, surface="ui")
        if path.startswith(EXEMPT):
            violations = [v for v in violations if v.rule == "fertility"]
        if violations:
            offenders.append(f"{path}: {text[:60]!r}\n    {describe_violations(violations)}")
    assert not offenders, f"{lang}:\n  " + "\n  ".join(offenders)


def test_unknown_language_is_refused() -> None:
    with pytest.raises(ValueError):
        content("fr")


@pytest.mark.parametrize("lang", LANGS)
def test_no_space_before_punctuation(lang: str) -> None:
    # A bulk dash-to-stop swap once shipped "dipping . Comfort" in all three languages.
    offenders = [f"{p}: {t!r}" for p, t in all_strings(lang) if re.search(r"\s[.,;:!?]", t)]
    assert not offenders, f"{lang}:\n  " + "\n  ".join(offenders)
