"""``lint_voice`` — a language's rule table plus the three rules that need
sentence structure: exclamation placement, question count and the desire
guard. Not clever, just present: it catches the ninety percent that fail
predictably, which is the difference between drift and no drift.

Surfaces, from spec-voice "What the register relaxes":
  tip   — one exclamation at most and never in the last sentence; no question
          (the tip is the answer; a question he is told to *say*, in quotes,
          is not the tip asking him one).
  chat  — no exclamation; at most one question per turn; three sentences at
          the outside, the question counted (the judge and ``task_chat`` both
          say three, and the model overran it in six of nineteen failures on
          2026-09-15 with the cap stated in prose alone).
  ui    — one exclamation at most; questions free.
Every other rule, fertility included, applies on every surface.
"""

import re

from lei.lint import lint_rules
from lei.lint.types import Violation

SURFACES = ("tip", "chat", "ui")

# A sentence runs to its closing punctuation or a line break. Spanish and
# Italian openers (¡ ¿) belong to the sentence they open, so they are
# neither closers nor counted: "¡Vamos!" is one exclamation, not two.
_SENTENCE = re.compile(r"[^.!?\n]+[.!?]*")
_EXCLAMATION = re.compile(r"[!¡]")
_QUESTION = re.compile(r"[?¿]")
_OPENERS = "¡¿"
_QUOTED = re.compile(r"\"[^\"]*\"|«[^»]*»|“[^”]*”|(?<!\w)'[^']*'(?!\w)")
_CHAT_SENTENCES = 3


def lint_voice(text: str, lang: str, *, surface: str = "tip") -> list[Violation]:
    """Every violation found, in source order. Empty list means clean."""
    if surface not in SURFACES:
        raise ValueError(f"unknown surface {surface!r}; one of {SURFACES}")
    table = lint_rules(lang)
    out: list[Violation] = []
    for rule in table.RULES:
        if rule.name == "exclamation":
            out.extend(_exclamations(text, surface, rule.message))
            continue
        for m in rule.pattern.finditer(text):
            out.append(Violation(rule.name, m.start(), m.group(0), rule.message))
    out.extend(_questions(text, surface))
    out.extend(_length(text, surface))
    out.extend(_desire(text, table.DESIRE_PATTERNS, table.CONDITIONAL_MARKERS))
    out.sort(key=lambda v: v.index)
    return out


def describe_violations(violations: list[Violation]) -> str:
    """For the repair retry: each rule named once, with what tripped it."""
    seen: list[str] = []
    for v in violations:
        label = f'{v.rule} ("{v.excerpt.strip()}")'
        if v.message:
            label += f" — {v.message}"
        if label not in seen:
            seen.append(label)
    return "; ".join(seen)


def _sentences(text: str) -> list[re.Match[str]]:
    return [m for m in _SENTENCE.finditer(text) if m.group(0).strip()]


def _exclamations(text: str, surface: str, message: str) -> list[Violation]:
    marks = list(_EXCLAMATION.finditer(text))
    closers = [m for m in marks if m.group(0) not in _OPENERS]
    hits: list[re.Match[str]] = []
    if surface == "chat":
        hits = marks[:1]
    elif len(closers) > 1:
        hits = closers[1:2]
    if surface == "tip" and not hits and marks:
        last = _sentences(text)[-1]
        hits = [m for m in marks if m.start() >= last.start()][:1]
    return [Violation("exclamation", m.start(), m.group(0), message) for m in hits]


def _questions(text: str, surface: str) -> list[Violation]:
    if surface == "ui":
        return []
    unquoted = _QUOTED.sub(lambda m: " " * len(m.group(0)), text)
    closers = [m for m in _QUESTION.finditer(unquoted) if m.group(0) not in _OPENERS]
    allowed = 1 if surface == "chat" else 0
    message = "the tip is the answer; one question per chat turn"
    return [
        Violation("question", m.start(), m.group(0), message)
        for m in closers[allowed : allowed + 1]
    ]


def _length(text: str, surface: str) -> list[Violation]:
    """The first sentence past the chat cap, named so the repair retry knows
    what to cut. One violation, not one per extra sentence: the repair is the
    same edit either way."""
    if surface != "chat":
        return []
    extra = _sentences(text)[_CHAT_SENTENCES:]
    message = f"{_CHAT_SENTENCES} sentences at the outside, the question counted"
    return [Violation("length", m.start(), m.group(0), message) for m in extra[:1]]


def _desire(
    text: str,
    patterns: tuple[re.Pattern[str], ...],
    markers: tuple[str, ...],
) -> list[Violation]:
    # The spec's own preferred phrasing ("if she's going to reach for you this
    # month…") carries the same verb as the banned prediction; the marker must
    # precede the claim inside the same sentence. A marker in the previous
    # sentence launders nothing.
    marker = re.compile(
        r"(?<![\w])(?:" + "|".join(re.escape(w) for w in markers) + r")(?![\w])",
        re.IGNORECASE,
    )
    message = "a tendency is a conditional, never a claim about tonight"
    out: list[Violation] = []
    for s in _sentences(text):
        sentence = s.group(0)
        for pattern in patterns:
            for m in pattern.finditer(sentence):
                if not marker.search(sentence[: m.start()]):
                    out.append(
                        Violation("desire-prediction", s.start() + m.start(), m.group(0), message)
                    )
    return out
