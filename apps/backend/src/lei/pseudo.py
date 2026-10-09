"""Her identifiers never reach the model. Swap before the prompt, swap back after.

    floor (real text) → swap → build_prompt → model → lint → unswap → response

What goes is what points at her: her name, other people's names, street
addresses, postcodes, contact details, ID and bank numbers. What stays is the
profile the product needs: cycle, city, age, job, tastes, his notes. Two swaps
are one way, because the model never needs the original back: a workplace
becomes its kind ("Hospital La Paz" → "hospital") and a full date loses its
year (day and month are a birthday he needs). And at most three of
nationality, religion, ethnicity and job reach the model in one request: when
all four are there, the job goes to its sector ("enfermera" → "profesional de
la salud").

Her name is matched exactly, case- and accent-insensitive, and never depends on
NER: a lowercase name or a nickname is exactly what the small spaCy models miss.
Everything else he typed goes through Presidio plus the regexes below.

The table lives for one request, in memory. Nothing here logs, and nothing may.
Fakes are fixed, the same for every user and every request: her name is always
the first free name of the list ("Marta"), so it says nothing about her and
links no two requests. A fake that stayed per user would work as an ID.
"""

import logging
import re
import unicodedata
from dataclasses import dataclass, field
from functools import lru_cache
from typing import Any

from pydantic import BaseModel

from .pseudo_names import (
    CUES_FEMALE,
    CUES_MALE,
    ETHNICITY,
    FEMALE,
    JOB,
    MALE,
    NATIONALITY,
    RELIGION,
    SECTOR,
)

LANGS = ("es", "en", "it")

# Request keys that never hold free text he typed. `shownGeneric` is our corpus.
_SKIP = frozenset(
    {
        "kind",
        "lang",
        "id",
        "at",
        "category",
        "attribution",
        "role",
        "band",
        "phase",
        "closedTopics",
        "shownGeneric",
        "day",
        "late",
        "stale",
    }
)

# ── Fakes ─────────────────────────────────────────────────────────────────────

_FEMALE = {
    "es": ["Marta", "Elena", "Irene", "Nuria", "Sara", "Alba", "Paula", "Clara", "Inés", "Rocío"],
    "it": [
        "Chiara",
        "Elisa",
        "Giorgia",
        "Federica",
        "Silvia",
        "Paola",
        "Laura",
        "Sara",
        "Marta",
        "Anna",
    ],
    "en": [
        "Claire",
        "Grace",
        "Hannah",
        "Lucy",
        "Chloe",
        "Ruth",
        "Alice",
        "Megan",
        "Holly",
        "Ellen",
    ],
}
_MALE = {
    "es": ["Pablo", "Jorge", "Diego", "Rubén", "Hugo", "Álvaro", "Iván", "Mario", "Raúl", "Sergio"],
    "it": [
        "Marco",
        "Luca",
        "Paolo",
        "Davide",
        "Matteo",
        "Stefano",
        "Simone",
        "Fabio",
        "Enrico",
        "Pietro",
    ],
    "en": [
        "Sam",
        "Alex",
        "Jordan",
        "Robin",
        "Charlie",
        "Jamie",
        "Casey",
        "Morgan",
        "Riley",
        "Drew",
    ],
}
_STREETS = {
    "es": ["calle del Olmo 3", "calle Mirlo 8", "calle de los Tilos 14", "calle Alameda 21"],
    "it": ["via dei Tigli 4", "via Fiume 9", "via delle Rose 16", "via Garibaldi 22"],
    "en": ["14 Elm Street", "8 Mill Lane", "21 Park Road", "3 Church Close"],
}

# ── One-way regexes: workplace → its kind, full date → no year ───────────────

_CAP = r"[A-ZÁÉÍÓÚÑÀÈÌÒÙÇ][\wáéíóúñàèìòùç'’.-]*"
_LINK = r"(?:(?:de|del|de la|de los|de las|di|del|della|dei|degli|delle|dello|of|the)\s+)?"

_WORKPLACE = re.compile(
    r"\b(?i:(centro de salud|hospital|clínica|clinica|colegio|escuela|instituto|universidad|"
    r"facultad|banco|ospedale|scuola|liceo|università|universita|banca|azienda|clinic|school|"
    r"college|university|bank|academy|academia|accademia))"
    rf"\s+{_LINK}{_CAP}(?:\s+{_LINK}{_CAP}){{0,3}}"
)

_MONTHS = (
    "enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|"
    "diciembre|gennaio|febbraio|aprile|maggio|giugno|luglio|settembre|ottobre|novembre|dicembre|"
    "january|february|march|april|may|june|july|august|september|october|november|december"
)
_DATE_NUMERIC = re.compile(r"\b(\d{1,2})([/.-])(\d{1,2})\2(?:19|20)?\d{2}\b")
_DATE_DAY_MONTH = re.compile(
    rf"\b(\d{{1,2}}\s+(?:de\s+)?(?i:{_MONTHS}))(?:,?\s+(?:de(?:l)?\s+)?)(?:19|20)\d{{2}}\b"
)
_DATE_MONTH_DAY = re.compile(
    rf"\b((?i:{_MONTHS})\s+\d{{1,2}}(?:st|nd|rd|th)?),?\s+(?:19|20)\d{{2}}\b"
)

# ── Reversible regexes: what Presidio misses in es/it/en ──────────────────────

_STREET_WORD = (
    r"calle|c/|avenida|avda\.?|av\.|plaza|pza\.?|paseo|camino|carretera|ronda|travesía|glorieta|"
    r"carrer|passeig|rúa|via|viale|piazza|piazzale|corso|vicolo|largo|strada|lungomare"
)
_NUM = r"(?:,?\s*(?:n(?:º|°|\.)?\s*)?\d+[a-zA-Z]?\b)?"
_ADDRESS = [
    # "calle Mayor 12", "via Roma 5", "Plaza de España": the kind word, then capitalised words.
    re.compile(rf"\b(?i:{_STREET_WORD})\s+{_LINK}{_CAP}(?:\s+{_LINK}{_CAP}){{0,3}}{_NUM}"),
    # "12 Baker Street", "Baker Street 12"
    re.compile(
        rf"(?:\b\d+[a-zA-Z]?\s+)?{_CAP}(?:\s+{_CAP}){{0,2}}\s+"
        r"(?:Street|St\.?|Road|Rd\.?|Avenue|Ave\.?|Lane|Drive|Boulevard|Crescent|Close|Square)\b"
        r"(?:\s+\d+[a-zA-Z]?\b)?"
    ),
]
# Group 1 is the postcode: after a cue word, or before a capitalised city.
_POSTCODE = [
    re.compile(r"\b(?i:cp|c\.p\.|código postal|codigo postal|cap|zip|postcode):?\s*(\d{5})\b"),
    re.compile(rf"\b(\d{{5}})(?=\s+{_CAP})"),
]
_PLACEHOLDER = {
    "EMAIL_ADDRESS": "email",
    "PHONE_NUMBER": "phone",
    "URL": "link",
    "IP_ADDRESS": "link",
    "IBAN_CODE": "iban",
    "CREDIT_CARD": "card",
    "ES_NIF": "id",
    "ES_NIE": "id",
    "IT_FISCAL_CODE": "id",
    "IT_IDENTITY_CARD": "id",
    "IT_PASSPORT": "id",
    "US_SSN": "id",
    "UK_NINO": "id",
    "POSTCODE": "postcode",
}

# Never a name, whatever the NER says: sentence starts and question words.
_NOT_NAMES = frozenset(
    "ayer hoy manana anoche luego despues antes siempre nunca tambien pero ella el su mi "
    "que como cuando donde quien cual por para "
    "ieri oggi domani stasera poi dopo prima sempre mai anche ma lei lui "
    "che cosa come quando dove chi perche "
    "yesterday today tomorrow tonight then after before always never also but she he her his "
    "what how when where who why my the la los las il lo gli le un una uno and y e o".split()
)

Span = tuple[int, int, str, str]  # start, end, kind, gender ("f", "m" or "")

_PHONE = re.compile(r"(?<![\w+])(?:\+\d{1,3}[ .-]?)?\(?\d{2,4}\)?(?:[ .-]?\d){6,10}(?!\w)")

_CAPS = re.compile(rf"(?<!\w){_CAP}(?:[ \t]+{_CAP})*")


@dataclass
class Table:
    """fake → real, for this request only."""

    back: dict[str, str] = field(default_factory=dict)
    _fake_of: dict[str, str] = field(default_factory=dict)
    _taken: set[str] = field(default_factory=set)
    _count: dict[str, int] = field(default_factory=dict)


def _fold(s: str) -> str:
    return "".join(
        c for c in unicodedata.normalize("NFD", s.casefold()) if unicodedata.category(c) != "Mn"
    )


def _loose(name: str) -> re.Pattern[str]:
    """Her name, any case, any accents: "lucia" and "LUCÍA" both match "Lucía"."""
    parts = []
    for c in _fold(name.strip()):
        if c.isalpha():
            variants = {c, c.upper()} | {
                v for v in "áàâäéèêëíìîïóòôöúùûüñçÁÀÂÄÉÈÊËÍÌÎÏÓÒÔÖÚÙÛÜÑÇ" if _fold(v) == c
            }
            parts.append("[" + "".join(sorted(variants)) + "]")
        elif c.isspace():
            parts.append(r"\s+")
        else:
            parts.append(re.escape(c))
    return re.compile(r"(?<!\w)" + "".join(parts) + r"(?!\w)")


@lru_cache(maxsize=1)
def _analyzer():  # noqa: ANN202 - presidio types stay inside this module
    """Presidio with only the recognizers we trust. Heavy (~230 MB, several
    seconds): the server calls ``warm()`` at startup so no request pays it."""
    # Presidio logs at INFO/WARNING; nothing in this service may log near content.
    logging.getLogger("presidio-analyzer").setLevel(logging.ERROR)
    from presidio_analyzer import AnalyzerEngine, RecognizerRegistry
    from presidio_analyzer.nlp_engine import NlpEngineProvider
    from presidio_analyzer.predefined_recognizers import (
        CreditCardRecognizer,
        EmailRecognizer,
        EsNieRecognizer,
        EsNifRecognizer,
        IbanRecognizer,
        IpRecognizer,
        ItFiscalCodeRecognizer,
        ItIdentityCardRecognizer,
        ItPassportRecognizer,
        PhoneRecognizer,
        SpacyRecognizer,
        UkNinoRecognizer,
        UrlRecognizer,
        UsSsnRecognizer,
    )

    nlp = NlpEngineProvider(
        nlp_configuration={
            "nlp_engine_name": "spacy",
            "models": [
                {"lang_code": "es", "model_name": "es_core_news_sm"},
                {"lang_code": "en", "model_name": "en_core_web_sm"},
                {"lang_code": "it", "model_name": "it_core_news_sm"},
            ],
        }
    ).create_engine()
    registry = RecognizerRegistry(supported_languages=list(LANGS))
    regions = ("ES", "IT", "GB", "US", "FR", "DE")
    for lang in LANGS:
        registry.add_recognizer(
            SpacyRecognizer(supported_language=lang, supported_entities=["PERSON"])
        )
        registry.add_recognizer(PhoneRecognizer(supported_language=lang, supported_regions=regions))
        for cls in (
            EmailRecognizer,
            UrlRecognizer,
            IpRecognizer,
            IbanRecognizer,
            CreditCardRecognizer,
            EsNifRecognizer,
            EsNieRecognizer,
            ItFiscalCodeRecognizer,
            ItIdentityCardRecognizer,
            ItPassportRecognizer,
            UsSsnRecognizer,
            UkNinoRecognizer,
        ):
            registry.add_recognizer(cls(supported_language=lang))
    return AnalyzerEngine(nlp_engine=nlp, registry=registry, supported_languages=list(LANGS))


def warm() -> None:
    _analyzer()


def _person(text: str, start: int, end: int) -> Span | None:
    """A PERSON span from the NER, kept only if it is a known given name or
    follows a cue ("su hermana Carmen"). "Ayer Lucía" → "Lucía"; "Netflix" → None."""
    tokens = [
        (m.start() + start, m.end() + start)
        for m in re.finditer(r"[^\s¿¡.,;:!?()\"«»]+", text[start:end])
    ]
    tokens = [(s, e) for s, e in tokens if text[s].isupper() and _fold(text[s:e]) not in _NOT_NAMES]
    if not tokens:
        return None
    first = _fold(text[tokens[0][0] : tokens[0][1]])
    before = [_fold(w) for w in re.findall(r"\w+", text[max(0, start - 40) : start])][-3:]
    if first in FEMALE or first in MALE:
        gender = "f" if first in FEMALE else "m"
    elif any(w in CUES_FEMALE for w in before):
        gender = "f"
    elif any(w in CUES_MALE for w in before):
        gender = "m"
    else:
        return None
    return (tokens[0][0], tokens[-1][1], "PERSON", gender)


def _spans(text: str, lang: str, her: list[re.Pattern[str]]) -> list[Span]:
    """Everything to swap in ``text``, overlaps resolved by rank, then length:
    contact and ID numbers (an email holding her name is still one email), her
    name, our regexes, NER names."""
    found: list[tuple[int, Span]] = []
    for r in _analyzer().analyze(text=text, language=lang, score_threshold=0.4):
        if "\n" in text[r.start : r.end]:
            continue
        if r.entity_type == "PERSON":
            p = _person(text, r.start, r.end)
            if p:
                found.append((3, p))
        elif r.entity_type in _PLACEHOLDER:
            found.append((0, (r.start, r.end, r.entity_type, "")))
    # The NER misses names ("her sister Olivia" in en_core_web_sm): every run of
    # capitalised words goes through the same list-or-cue test.
    for m in _CAPS.finditer(text):
        p = _person(text, m.start(), m.end())
        if p:
            found.append((3, p))
    for p in her:
        found += [(1, (m.start(), m.end(), "HER", "f")) for m in p.finditer(text)]
    for p in _ADDRESS:
        found += [(2, (m.start(), m.end(), "ADDRESS", "")) for m in p.finditer(text)]
    for p in _POSTCODE:
        found += [(2, (m.start(1), m.end(1), "POSTCODE", "")) for m in p.finditer(text)]
    # Phone-shaped, valid or not: `phonenumbers` rejects typos and reserved ranges.
    found += [(2, (m.start(), m.end(), "PHONE_NUMBER", "")) for m in _PHONE.finditer(text)]
    found.sort(key=lambda f: (f[0], f[1][0] - f[1][1]))
    chosen: list[Span] = []
    for _, span in found:
        if all(span[1] <= c[0] or span[0] >= c[1] for c in chosen):
            chosen.append(span)
    return sorted(chosen)


def _fake(table: Table, real: str, kind: str, gender: str, lang: str) -> str:
    key = "HER" if kind == "HER" else f"{kind}:{_fold(real)}"
    if key in table._fake_of:
        return table._fake_of[key]
    if kind in ("HER", "PERSON"):
        pool = (_FEMALE if gender == "f" else _MALE)[lang]
    elif kind == "ADDRESS":
        pool = _STREETS[lang]
    else:
        pool = []
    free = [f for f in pool if _fold(f) not in table._taken]
    if free:
        fake = free[0]
    else:
        label = _PLACEHOLDER.get(kind, kind.lower())
        table._count[label] = table._count.get(label, 0) + 1
        fake = f"[{label} {table._count[label]}]"
    table._taken.add(_fold(fake))
    table._fake_of[key] = fake
    table.back[fake] = real
    return fake


_WORKPLACE_EN = re.compile(
    rf"(?<!\w){_CAP}(?:\s+{_CAP}){{0,2}}\s+"
    r"(School|College|University|Hospital|Clinic|Bank|Academy)\b"
)


def _one_way(text: str) -> str:
    text = _WORKPLACE.sub(lambda m: m.group(1).lower(), text)
    text = _WORKPLACE_EN.sub(lambda m: m.group(1).lower(), text)
    text = _DATE_NUMERIC.sub(r"\1\2\3", text)
    text = _DATE_DAY_MONTH.sub(r"\1", text)
    return _DATE_MONTH_DAY.sub(r"\1", text)


def _cap(texts: list[str], lang: str) -> list[str]:
    """At most three of the four quasi-identifier kinds per request. The cap is
    per request because the provider sees no session. With four kinds and a cap
    of three, only one ever blurs: the job, to its sector. Religion stays, it
    can matter to her more than her job does."""
    words = {_fold(w) for t in texts for w in re.findall(r"\w+", t)}
    if not all(words & kind for kind in (NATIONALITY, ETHNICITY, RELIGION, JOB.keys())):
        return texts
    sectors = SECTOR.get(lang, SECTOR["en"])

    def soft(m: re.Match[str]) -> str:
        article, word = m.group(1) or "", m.group(2)
        sector = JOB.get(_fold(word))
        if sector is None:
            return m.group()
        phrase = sectors[sector]
        if article and lang == "en":
            # "an engineer" → "a technical professional"
            a = "an" if phrase[0] in "aeiou" else "a"
            article = (a.capitalize() if article[0] == "A" else a) + " "
        return article + phrase

    # ponytail: Italian elision ("l'infermiera") keeps its "l'"; add when a probe shows it hurts.
    return [re.sub(r"(?<!\w)([Aa]n?\s+)?(\w+)", soft, t) for t in texts]


def _strings(node: Any, key: str | None = None) -> list[str]:
    if key in _SKIP:
        return []
    if isinstance(node, str):
        return [node]
    if isinstance(node, dict):
        return [s for k, v in node.items() for s in _strings(v, k)]
    if isinstance(node, list):
        return [s for v in node for s in _strings(v, key)]
    return []


def _map(node: Any, fn: Any, key: str | None = None) -> Any:
    if key in _SKIP:
        return node
    if isinstance(node, str):
        return fn(node)
    if isinstance(node, dict):
        return {k: _map(v, fn, k) for k, v in node.items()}
    if isinstance(node, list):
        return [_map(v, fn, key) for v in node]
    return node


_SEP = "\n\n"


def swap[T: BaseModel](req: T) -> tuple[T, Table]:
    """The request as the model may see it, and the table to undo it."""
    lang = getattr(req, "lang", "es")
    data = req.model_dump()
    name = ((data.get("personal") or {}).get("name") or "").strip()
    her = [_loose(name)] if name else []
    if len(name.split()) > 1:
        # "María José": each part alone is still her.
        her += [_loose(p) for p in name.split() if len(p) >= 3]

    originals = list(dict.fromkeys(_strings(data)))
    table = Table()
    # Fakes must not collide with any word already in the request.
    table._taken = {_fold(w) for s in originals for w in re.findall(r"\w+", s)}

    if name:
        # Hers first: she gets the first free name, whoever is named before her.
        _fake(table, name, "HER", "f", lang)
    # One NER pass over the whole request: one pass per string took over a second.
    texts = _cap([_one_way(s) for s in originals], lang)
    joined = _SEP.join(texts)
    spans = _spans(joined, lang, her)
    out: dict[str, str] = {}
    at = 0
    for original, text in zip(originals, texts, strict=True):
        end = at + len(text)
        pieces, last = [], at
        for s, e, kind, gender in spans:
            if s >= at and e <= end:
                pieces += [joined[last:s], _fake(table, joined[s:e], kind, gender, lang)]
                last = e
        out[original] = "".join(pieces) + joined[last:end]
        at = end + len(_SEP)
    return type(req).model_validate(_map(data, lambda s: out[s])), table


def unswap(output: Any, table: Table) -> Any:
    """Every fake in the model's output back to the real text, longest first."""
    if not table.back:
        return output
    fakes = sorted(table.back, key=len, reverse=True)
    pattern = re.compile("|".join(rf"(?<!\w){re.escape(f)}(?!\w)" for f in fakes))
    return _map(output, lambda s: pattern.sub(lambda m: table.back[m.group(0)], s))
