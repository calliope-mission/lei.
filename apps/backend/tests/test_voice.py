"""Each language's voice module keeps the contract the prompt builders compose:
sectioned, big enough to cache, and free of anything volatile."""

import re

import pytest

from lei.voice import LANGS, voice

# A date, a name or a day count interpolated into VOICE would break the
# byte-identical system block and the cache with it.
_PLACEHOLDER = re.compile(r"[{}]|%[sd(]|<(?:name|day|date)>", re.IGNORECASE)
_QUESTION_WORD = re.compile(r"pregunt|question|domand", re.IGNORECASE)
_ONE_QUESTION = re.compile(
    r"(?:one|a single|una|un|1)\s+(?:\w+\s+)?(?:question|pregunta|domanda)", re.IGNORECASE
)


@pytest.fixture(params=LANGS)
def v(request):
    return voice(request.param)


def test_sections_appear_in_order(v) -> None:
    assert v.SECTIONS and all(s == s.upper() for s in v.SECTIONS)
    pos = -1
    for section in v.SECTIONS:
        i = v.VOICE.find(section, pos + 1)
        assert i > pos, f"{section!r} missing or out of order"
        pos = i


def test_voice_clears_the_cache_floor(v) -> None:
    # ~512 tokens, the smallest prefix Opus will cache.
    assert len(v.VOICE) >= 2200


def test_nothing_volatile_in_the_system_block(v) -> None:
    for name in ("VOICE", "VOICE_TIPS", "VOICE_CHAT", "PORTRAIT_RULES"):
        text = getattr(v, name)
        assert isinstance(text, str) and text.strip(), name
        assert not _PLACEHOLDER.search(text), f"{name} carries a placeholder"


def test_voice_states_the_fertility_ban(v) -> None:
    assert re.search("fertil", v.VOICE, re.IGNORECASE)


def test_four_fixed_refusals(v) -> None:
    assert isinstance(v.REFUSALS, tuple) and len(v.REFUSALS) == 4
    assert all(isinstance(r, str) and r.strip() for r in v.REFUSALS)


def test_tips_forbid_questions(v) -> None:
    assert _QUESTION_WORD.search(v.VOICE_TIPS)


def test_chat_allows_one_question(v) -> None:
    assert _ONE_QUESTION.search(v.VOICE_CHAT), v.VOICE_CHAT


def test_json_only_names_json(v) -> None:
    assert "JSON" in v.JSON_ONLY


def test_unknown_language_is_refused() -> None:
    with pytest.raises(ValueError):
        voice("fr")
