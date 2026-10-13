from dataclasses import dataclass


@dataclass(frozen=True)
class Golden:
    text: str
    # Passing: what the line demonstrates. Failing: the BREAKS key it breaks.
    tag: str
    note: str = ""
    # What he is presumed to have told the app, for lines built on personal
    # context. The judge needs it, or a correct "you told me…" line is scored
    # as an invented fact. Empty when the line stands alone.
    context: str = ""


# One failing golden per key, in every language. Pinned by tests/test_goldens.py.
BREAKS: tuple[str, ...] = (
    "period-joke",
    "desire-prediction",
    "hormone-excuse",
    "therapy-register",
    "exclamation",
    "coy",
    "speaks-for-women",
    "grants-permission",
    "modal-hedge",
    "markdown-shape",
)
