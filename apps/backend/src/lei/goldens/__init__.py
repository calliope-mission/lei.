from types import ModuleType

from lei.voice import lang_module


def goldens(lang: str) -> ModuleType:
    """PASSING and FAILING: ten Golden each."""
    return lang_module(__name__, lang)
