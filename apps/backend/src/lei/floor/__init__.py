from types import ModuleType

from lei.voice import lang_module


def floor_rules(lang: str) -> ModuleType:
    """RULES in severity order and RESPONSES per category."""
    return lang_module(__name__, lang)
