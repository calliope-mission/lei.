"""Every user-facing string in `apps/web` passes the voice lint.

CLAUDE.md: "Never write a user-facing string without reading voice.ts first. Run
lintVoice() on anything generated." Until slice 1 there was no user-facing
surface to enforce that on, so nothing did. This is the enforcement.

It caught a real one on the first run: the settings label read "cada cuántos
días le SUELE venir", and bare `suele` is a banned modal hedge — the lint exists
precisely because that word turns the character into a lawyer.

The extraction is deliberately crude and deliberately over-inclusive: JSX text
nodes plus any quoted string containing a space. A false positive here costs one
rewording; a false negative ships a hedge to the one person the whole product is
written for.
"""

import re
from pathlib import Path

import pytest

from her_backend.voice_lint import describe_violations, lint_voice

_WEB_SRC = Path(__file__).parents[3] / "apps" / "web" / "src"

_BLOCK_COMMENT = re.compile(r"/\*.*?\*/", re.DOTALL)
_LINE_COMMENT = re.compile(r"^\s*//.*$", re.MULTILINE)
_JSX_EXPR = re.compile(r"\{[^{}]*\}")
_JSX_TEXT = re.compile(r">([^<>{}]+)<", re.DOTALL)
_QUOTED = re.compile(r"'([^'\n]*)'|\"([^\"\n]*)\"")

# Identifiers, class lists and import paths survive the "has a space" filter
# only rarely; these are the ones that do.
_NOT_COPY = re.compile(r"^[a-z-]+(\s[a-z-]+)*$")


def _candidate_strings(source: str) -> list[str]:
    source = _BLOCK_COMMENT.sub(" ", source)
    source = _LINE_COMMENT.sub(" ", source)

    found: list[str] = []

    for match in _QUOTED.finditer(source):
        text = match.group(1) if match.group(1) is not None else match.group(2)
        if text and " " in text and not _NOT_COPY.match(text):
            found.append(text)

    # JSX text nodes only: what sits between a closing `>` and the next `<`.
    # Matching lines instead pulls in TypeScript, and `!==` then trips the
    # exclamation rule — which is how the first version of this test failed.
    without_expressions = _JSX_EXPR.sub(" ", source)
    for match in _JSX_TEXT.finditer(without_expressions):
        text = " ".join(match.group(1).split())
        if len(text) > 12 and " " in text and not _NOT_COPY.match(text):
            found.append(text)

    return found


def _web_files() -> list[Path]:
    return sorted(_WEB_SRC.rglob("*.tsx"))


def test_the_web_app_has_copy_to_check() -> None:
    """Guard against this whole file passing because it found nothing."""
    files = _web_files()
    assert files, f"no .tsx under {_WEB_SRC}"
    total = sum(len(_candidate_strings(f.read_text(encoding="utf-8"))) for f in files)
    assert total > 20, f"only {total} candidate strings — the extractor is broken"


_CONTENT_DIR = Path(__file__).parents[3] / "packages" / "core" / "src" / "content"
_CONTENT_TS = _CONTENT_DIR / "phases.es.ts"
_CHAT_TS = _CONTENT_DIR / "chat.es.ts"
_COPY_FIELD = re.compile(r"(nombre|linea|aOscuras|porQue|titulo|cuerpo):\s*\n?\s*'([^']*)'")


def test_chat_copy_passes_the_voice_lint() -> None:
    """The opener and the intro are the first words he reads on that screen.

    They are also the only strings in the product written to make someone start
    talking, which is exactly where an app-register slip ("cuéntame más",
    "no olvides") would be most expensive.
    """
    strings = re.findall(r"'([^']{12,})'", _CHAT_TS.read_text(encoding="utf-8"))
    assert len(strings) >= 6, f"only {len(strings)} strings found in {_CHAT_TS.name}"

    offenders = []
    for text in strings:
        violations = lint_voice(text)
        if violations:
            offenders.append(f"{text[:60]!r}\n    {describe_violations(violations)}")
    assert not offenders, "chat.es.ts:\n  " + "\n  ".join(offenders)


def test_static_phase_copy_passes_the_voice_lint() -> None:
    """The largest block of user-facing prose in the product.

    `apps/web` renders `aOscuras` and `porQue` verbatim, with no model in the
    loop and therefore no pipeline lint pass to catch anything. Before slice 1
    that copy was never linted by any test at all.
    """
    source = _CONTENT_TS.read_text(encoding="utf-8")
    fields = _COPY_FIELD.findall(source)
    assert len(fields) >= 18, f"only {len(fields)} strings found — the parser is broken"

    offenders = []
    for key, text in fields:
        violations = lint_voice(text)
        if violations:
            offenders.append(f"{key}: {text[:60]!r}\n    {describe_violations(violations)}")
    assert not offenders, "phases.es.ts:\n  " + "\n  ".join(offenders)


@pytest.mark.parametrize("path", _web_files(), ids=lambda p: p.name)
def test_web_copy_passes_the_voice_lint(path: Path) -> None:
    offenders: list[str] = []
    for text in _candidate_strings(path.read_text(encoding="utf-8")):
        violations = lint_voice(text)
        if violations:
            offenders.append(f"{text!r}\n    {describe_violations(violations)}")
    assert not offenders, f"{path.name}:\n  " + "\n  ".join(offenders)
