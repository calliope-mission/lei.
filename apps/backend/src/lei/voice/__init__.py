"""The three languages and the lazy loader every per-language package shares.

Language modules are imported on first use so a missing or broken ``it.py``
fails the request that needs Italian, not the process at startup.
"""

import importlib
from types import ModuleType

LANGS: tuple[str, ...] = ("es", "en", "it")


def lang_module(package: str, lang: str) -> ModuleType:
    if lang not in LANGS:
        raise ValueError(f"unknown language {lang!r}; one of {LANGS}")
    return importlib.import_module(f"{package}.{lang}")


def voice(lang: str) -> ModuleType:
    """VOICE, SECTIONS, VOICE_TIPS, VOICE_CHAT, PORTRAIT_RULES, REFUSALS, JSON_ONLY."""
    return lang_module(__name__, lang)
