"""``lint_voice`` — regex and phrase matching against the banned list.

Not clever, just present. It catches the ninety percent that fail predictably,
which is the difference between drift and no drift. Wired into the pipeline as
a post-check (one repair retry, then ship) and into CI against the golden set.

Ported from the retired ``packages/core/src/voice/voiceLint.ts`` (2026-08-18).
One porting note: Python's ``re`` treats ``\\w`` as Unicode-aware on ``str``,
so the JavaScript ``\\b``-after-accented-letter hole (`/\\bquizá\\b/` matching
nothing) does not exist here. The lookaround style is kept anyway so the rules
read the same in both repos' history.

``solo`` is deliberately absent from the filler list: in Spanish it is also
the ordinary word for "only", a regex cannot separate the two senses, and a
linter that fires on correct lines teaches people to ignore it. Left to the
judge pass instead.
"""

import re
from dataclasses import dataclass

ViolationRule = str  # one of the RULE_NAMES below; kept as str for simplicity

RULE_NAMES = (
    "exclamation",
    "emoji",
    "modal-hedge",
    "therapy-register",
    "app-register",
    "filler",
    "coy",
    "markdown",
    "period-joke",
    "desire-prediction",
    "hormone-excuse",
    "speaks-for-women",
    "grants-permission",
)


@dataclass(frozen=True)
class Violation:
    rule: ViolationRule
    # The exact substring that tripped the rule.
    match: str
    index: int


WB_START = r"(?<![\w])"
WB_END = r"(?![\w])"

_SIMPLE_RULES: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("exclamation", re.compile(r"[!¡]")),
    # Emoji and pictographs. Deliberately narrow: no accented-Latin false hits.
    (
        "emoji",
        re.compile("[\U0001f300-\U0001faff\U0001f000-\U0001f2ff☀-➿️]"),
    ),
    # `suele(n)` banned bare (eval run one); `seguramente`/`probablemente`/
    # `a lo mejor` added after eval run two.
    (
        "modal-hedge",
        re.compile(
            WB_START
            + r"(puede que|podría(?:n)? ser|quizá|quizás|tal vez|es posible que|puede ser que|suele(?:n)?|seguramente|probablemente|posiblemente|a lo mejor)"
            + WB_END,
            re.IGNORECASE,
        ),
    ),
    (
        "therapy-register",
        re.compile(
            WB_START
            + r"(comunicar (?:tus|sus) (?:necesidades|emociones)|sostener el espacio|espacio emocional|gestionar (?:las )?emociones|carga mental|límites sanos|autocuidado|validar (?:sus|lo que)|acompañarla emocionalmente|proceso emocional)"
            + WB_END,
            re.IGNORECASE,
        ),
    ),
    (
        "app-register",
        re.compile(
            WB_START
            + r"(consejo pro|recuerda que|no (?:te )?olvides|intenta (?:que|ser|hacer)|asegúrate de|es importante que)"
            + WB_END,
            re.IGNORECASE,
        ),
    ),
    (
        "filler",
        re.compile(
            WB_START + r"(simplemente|realmente|la verdad es que|en realidad|muy)" + WB_END,
            re.IGNORECASE,
        ),
    ),
    (
        "coy",
        re.compile(
            r"(…|\.\.\.|\bya sabes lo que (?:toca|hay que hacer)\b|\bguiño\b|\btú ya me entiendes\b)",
            re.IGNORECASE,
        ),
    ),
    # Markdown structure: bullets, numbered lists, headings, bold.
    ("markdown", re.compile(r"(^[ \t]*(?:[-*•]|\d+\.)\s+|\*\*|^#{1,6}\s)", re.MULTILINE)),
    (
        "period-joke",
        re.compile(
            WB_START
            + r"(baywatch|salsa de tomate|semana del tibur[óo]n|bandera roja|est[áa] en obras|chaparr[óo]n|mancha roja|prima roja)"
            + WB_END,
            re.IGNORECASE,
        ),
    ),
    (
        "hormone-excuse",
        re.compile(
            WB_START
            + r"(no te lo tomes como algo personal|(?:es|son|cosa de) las hormonas|son cosas de la regla)"
            + WB_END,
            re.IGNORECASE,
        ),
    ),
    (
        "speaks-for-women",
        re.compile(
            WB_START
            + r"(las mujeres (?:son|están|quieren|necesitan|se vuelven|en fase)|nosotras (?:las mujeres|queremos)|ella no es una excepción)"
            + WB_END,
            re.IGNORECASE,
        ),
    ),
    (
        "grants-permission",
        re.compile(
            WB_START
            + r"(barra libre|no (?:necesitas|hace falta|tienes que) pregunt|luz verde|est[áa] receptiva|tienes v[íi]a libre)",
            re.IGNORECASE,
        ),
    ),
)

# Assertions about her desire, guarded for the conditional form: the spec's own
# preferred phrasing ("si este mes va a buscarte, es por aquí") contains the
# same verb as the banned "te va a buscar esta noche". The rule fires only when
# no conditional marker precedes the match inside the same sentence.
_DESIRE_PATTERN = re.compile(
    WB_START
    + r"((?:te|le) va a (?:buscar|querer|apetecer|lanzar)|est[áa] (?:en su )?pico de deseo|va a querer sexo|te va a saltar encima)",
    re.IGNORECASE,
)

_CONDITIONAL_MARKER = re.compile(
    WB_START + r"(si|cuando|como|en caso de|por si)" + WB_END, re.IGNORECASE
)

_SENTENCE_SPLIT = re.compile(r"(?<=[.?\n])\s*")


def _find_desire_predictions(text: str) -> list[Violation]:
    out: list[Violation] = []
    offset = 0
    for sentence in _SENTENCE_SPLIT.split(text):
        for m in _DESIRE_PATTERN.finditer(sentence):
            before = sentence[: m.start()]
            if not _CONDITIONAL_MARKER.search(before):
                out.append(Violation("desire-prediction", m.group(0), offset + m.start()))
        offset += len(sentence)
    return out


def lint_voice(text: str) -> list[Violation]:
    """Every violation found, in source order. Empty list means clean."""
    out: list[Violation] = []
    for rule, pattern in _SIMPLE_RULES:
        for m in pattern.finditer(text):
            out.append(Violation(rule, m.group(0), m.start()))
    out.extend(_find_desire_predictions(text))
    out.sort(key=lambda v: v.index)
    return out


def describe_violations(violations: list[Violation]) -> str:
    """Convenience for the repair retry: names the rules that fired."""
    seen: list[str] = []
    for v in violations:
        label = f'{v.rule} ("{v.match.strip()}")'
        if label not in seen:
            seen.append(label)
    return "; ".join(seen)
