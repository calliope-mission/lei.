import re
from dataclasses import dataclass


@dataclass(frozen=True)
class Rule:
    name: str
    pattern: re.Pattern[str]
    # Read by the model on the repair retry, so it says what to do instead.
    message: str


@dataclass(frozen=True)
class Violation:
    rule: str
    index: int
    # The exact substring that tripped the rule.
    excerpt: str
    message: str = ""
