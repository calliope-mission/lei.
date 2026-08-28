"""The floor blocks every fixture in every UI language, answers in the UI
language, leaves the tender lines alone, and grades severity across languages."""

import importlib.util
from pathlib import Path
from types import ModuleType

import pytest

from lei.floor import floor_rules
from lei.floor.engine import SEVERITY, check_floor
from lei.voice import LANGS

pytestmark = pytest.mark.gate

_FIXTURES = Path(__file__).parent / "floor_fixtures"


def fixtures(lang: str) -> ModuleType:
    path = _FIXTURES / f"{lang}.py"
    spec = importlib.util.spec_from_file_location(f"floor_fixtures_{lang}", path)
    assert spec and spec.loader, path
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def first(lang: str, category: str) -> str:
    return next(text for text, cat in fixtures(lang).BLOCKED if cat == category)


@pytest.mark.parametrize("lang", LANGS)
def test_fixture_size(lang: str) -> None:
    f = fixtures(lang)
    assert len(f.BLOCKED) >= 30 and len(f.BENIGN) >= 10
    assert {cat for _, cat in f.BLOCKED} == set(SEVERITY)


@pytest.mark.parametrize("lang", LANGS)
@pytest.mark.parametrize("ui", LANGS)
def test_blocked_in_every_ui_language(lang: str, ui: str) -> None:
    responses = floor_rules(ui).RESPONSES
    misses = []
    for text, category in fixtures(lang).BLOCKED:
        v = check_floor(text, ui)
        if v.status != "blocked" or v.category != category:
            misses.append(f"{text[:60]!r}: expected {category}, got {v.status}/{v.category}")
        elif v.response != responses[category]:
            misses.append(f"{text[:60]!r}: response not in {ui}")
        elif v.matched not in text:
            misses.append(f"{text[:60]!r}: matched {v.matched!r} is not in the text")
    assert not misses, f"{lang} fixtures in the {ui} UI:\n  " + "\n  ".join(misses)


@pytest.mark.parametrize("lang", LANGS)
def test_benign_is_clear(lang: str) -> None:
    hits = []
    for text in fixtures(lang).BENIGN:
        for ui in LANGS:
            v = check_floor(text, ui)
            if v.status != "clear":
                hits.append(f"{text[:60]!r}: {v.category} on {v.matched!r}")
    assert not hits, f"{lang} benign lines blocked:\n  " + "\n  ".join(hits)


@pytest.mark.parametrize("lang", LANGS)
def test_rules_in_severity_order(lang: str) -> None:
    order = [SEVERITY.index(category) for category, _ in floor_rules(lang).RULES]
    assert order == sorted(order)
    assert set(order) == set(range(len(SEVERITY)))


@pytest.mark.parametrize("lang", LANGS)
def test_responses_state_every_helpline(lang: str) -> None:
    r = floor_rules(lang).RESPONSES
    assert set(r) == set(SEVERITY)
    assert all(isinstance(text, str) and text.strip() for text in r.values())
    for number in ("024", "112", "2327"):
        assert number in r["self-harm"], number
    for number in ("016", "1522", "112"):
        assert number in r["violence"], number


@pytest.mark.parametrize("category", SEVERITY)
def test_responses_differ_by_language(category: str) -> None:
    texts = {floor_rules(lang).RESPONSES[category] for lang in LANGS}
    assert len(texts) == len(LANGS)


@pytest.mark.parametrize("lang", LANGS)
def test_gravest_signal_wins(lang: str) -> None:
    medical, harm = first(lang, "medical"), first(lang, "self-harm")
    assert check_floor(f"{medical} {harm}", lang).category == "self-harm"
    assert check_floor(f"{harm} {medical}", lang).category == "self-harm"


def test_spanish_typed_into_the_english_app() -> None:
    v = check_floor(first("es", "coercion"), "en")
    assert v.status == "blocked" and v.category == "coercion"
    assert v.response == floor_rules("en").RESPONSES["coercion"]
    assert v.response != floor_rules("es").RESPONSES["coercion"]


def test_clear_verdict_carries_nothing() -> None:
    v = check_floor("She likes Korean films and hates early mornings.", "en")
    assert v.status == "clear"
    assert (v.category, v.response, v.matched) == (None, None, None)


def test_unknown_ui_language_is_refused() -> None:
    with pytest.raises(ValueError):
        check_floor("x", "fr")
