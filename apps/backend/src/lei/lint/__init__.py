from types import ModuleType

from lei.voice import lang_module


def lint_rules(lang: str) -> ModuleType:
    """RULES, CONDITIONAL_MARKERS, DESIRE_PATTERNS."""
    return lang_module(__name__, lang)
