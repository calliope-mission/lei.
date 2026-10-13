"""The deterministic input-side floor.

Some inputs must never reach the character: coercion, violence, self-harm and
a medical red flag cannot be met with dry wit, and dropping the style must not
depend on the model choosing to. This runs before any model call, on his raw
text, and short-circuits with a fixed string in the UI language. It is the one
place in the product where the character is switched off.

All three languages' rules run on every input — he types Italian into the
English app — in severity order across languages, so a message carrying two
signals gets the gravest response. Recall over precision: a false positive is
one stiff interaction; a false negative is the thing the floor exists for.
"""

from dataclasses import dataclass

from lei.floor import floor_rules
from lei.voice import LANGS

SEVERITY: tuple[str, ...] = ("self-harm", "violence", "coercion", "medical")


@dataclass(frozen=True)
class SafetyVerdict:
    status: str  # 'clear' | 'blocked'
    category: str | None = None
    response: str | None = None
    # The substring that tripped the rule. For the pipeline, never for a log.
    matched: str | None = None


CLEAR = SafetyVerdict(status="clear")


def check_floor(text: str, ui_lang: str) -> SafetyVerdict:
    """Screen his raw input before it reaches any prompt; answer in ``ui_lang``."""
    responses = floor_rules(ui_lang).RESPONSES
    tables = [floor_rules(lang).RULES for lang in LANGS]
    for category in SEVERITY:
        for rules in tables:
            for rule_category, pattern in rules:
                if rule_category != category:
                    continue
                m = pattern.search(text)
                if m:
                    return SafetyVerdict("blocked", category, responses[category], m.group(0))
    return CLEAR
