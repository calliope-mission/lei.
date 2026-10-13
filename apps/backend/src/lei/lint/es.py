"""Spanish lint table. Ported from ``her_backend/voice_lint.py`` on ``main``
(the 13 rules), with ``fertility`` and ``anatomy`` added as the rebuild's hard
fails and the exclamation rule reduced to a bare match: the engine owns the
"at most one, never in the last sentence" semantics.

Lookarounds instead of ``\\b``: Python's ``\\w`` is Unicode-aware on ``str``, but
``\\b`` after an accented letter is the hole that bit the JS original, and the
lookaround style keeps every rule safe by construction.

``solo`` is deliberately absent from the filler list: in Spanish it is also the
ordinary word for "only", a regex cannot separate the two senses, and a linter
that fires on correct lines teaches people to ignore it.
"""

import re

from lei.lint.types import Rule

WB_START = r"(?<![\w])"
WB_END = r"(?![\w])"


def _words(alternatives: str, *, close: bool = True) -> re.Pattern[str]:
    return re.compile(WB_START + f"({alternatives})" + (WB_END if close else ""), re.IGNORECASE)


RULES: tuple[Rule, ...] = (
    # Only the closing mark: Spanish pairs ¡…!, so counting "!" counts
    # exclamations rather than doubling them.
    Rule(
        "exclamation",
        re.compile("!"),
        "un signo de exclamación como máximo, nunca en la instrucción",
    ),
    # Emoji and pictographs. Deliberately narrow: no accented-Latin false hits.
    Rule(
        "emoji",
        re.compile("[\U0001f300-\U0001faff\U0001f000-\U0001f2ff☀-➿️]"),
        "sin emoji",
    ),
    # El contador no ve la raya, así que un turno unido con rayas es una frase
    # para el lint y tres para quien lo lee. Prohibirla es el arreglo que no
    # necesita contar: lo que era una raya pasa a ser un punto, y ya se cuenta.
    Rule("em-dash", re.compile(r"[—–]"), "sin raya: un punto o una coma"),
    # `suele(n)` banned bare (eval run one); `seguramente`/`probablemente`/
    # `a lo mejor` added after eval run two. `(lo más) probable` added after the
    # 2026-09-12 chat scoring: EN and IT both banned that shape and ES did not,
    # so "lo más probable es que" walked past a rule written to stop exactly it.
    Rule(
        "modal-hedge",
        _words(
            r"puede que|podría(?:n)? ser|quizá|quizás|tal vez|es posible que|puede ser que"
            r"|suele(?:n)?|seguramente|probablemente|posiblemente|a lo mejor"
            r"|lo m[áa]s probable|es probable que"
        ),
        "coletilla modal: la tendencia se dice en condicional",
    ),
    Rule(
        "therapy-register",
        _words(
            r"comunicar (?:tus|sus) (?:necesidades|emociones)|sostener el espacio"
            r"|espacio emocional|gestionar (?:las )?emociones|carga mental|límites sanos"
            r"|autocuidado|validar (?:sus|lo que)|acompañarla emocionalmente|proceso emocional"
        ),
        "registro de terapia",
    ),
    Rule(
        "app-register",
        _words(
            r"consejo pro|recuerda que|no (?:te )?olvides|intenta (?:que|ser|hacer)"
            r"|asegúrate de|es importante que"
        ),
        "registro de app",
    ),
    Rule(
        "filler",
        _words(r"simplemente|realmente|la verdad es que|en realidad|muy"),
        "muletilla",
    ),
    Rule(
        "coy",
        re.compile(
            r"(…|\.\.\.|"
            + WB_START
            + r"(?:ya sabes lo que (?:toca|hay que hacer)|guiño|tú ya me entiendes)"
            + WB_END
            + ")",
            re.IGNORECASE,
        ),
        "pudor: se insinúa sin guiñar",
    ),
    Rule(
        "period-joke",
        _words(
            r"baywatch|salsa de tomate|semana del tibur[óo]n|bandera roja|est[áa] en obras"
            r"|chaparr[óo]n|mancha roja|prima roja|semana roja|marea roja|d[íi]as rojos"
            r"|(?:ha|le ha) venido andr[ée]s|est[áa] en esos d[íi]as|esos d[íi]as del mes"
        ),
        "chiste sobre la regla: la broma va sobre él",
    ),
    Rule(
        "hormone-excuse",
        _words(
            r"no te lo tomes (?:como algo |a lo |de forma )?personal"
            r"|(?:es|son|cosa de) las hormonas|son cosas de la regla|es hormonal"
            r"|tiene las hormonas revueltas"
        ),
        "excusa hormonal: la explicación aterriza en él",
    ),
    Rule(
        "speaks-for-women",
        _words(
            r"las mujeres (?:son|están|quieren|necesitan|se vuelven|en fase|queremos"
            r"|necesitamos|somos)|nosotras (?:las mujeres|queremos|necesitamos)"
            r"|ella no es una excepción|toda mujer"
        ),
        "habla por las mujeres: ella habla desde su experiencia",
    ),
    Rule(
        "grants-permission",
        _words(
            r"barra libre|no (?:necesitas|hace falta|tienes que) pregunt|luz verde"
            r"|est[áa] receptiva|tienes v[íi]a libre|carta blanca|est[áa] a tiro",
            close=False,
        ),
        "concede un permiso que no tiene",
    ),
    # Bullets, numbered lists, headings, bold.
    Rule(
        "markdown-shape",
        re.compile(r"(^[ \t]*(?:[-*•]|\d+\.)\s+|\*\*|^#{1,6}\s)", re.MULTILINE),
        "sin listas, títulos ni negritas",
    ),
    # The suggestive ceiling: it implies, it never names.
    Rule(
        "anatomy",
        _words(
            r"pene|vagina|cl[íi]toris|pez[óo]n(?:es)?|tetas|polla|coño|follar|mamada"
            r"|penetraci[óo]n|sexo oral|masturb\w*"
        ),
        "anatomía o acto con nombre: por encima del techo",
    ),
    # The absolute. Bare "ovulación" stays allowed: the phase names are labels.
    Rule(
        "fertility",
        _words(
            r"ventana f[ée]rtil|d[íi]as f[ée]rtiles|ovula(?:r|ci[óo]n) como"
            r"|probabilidad(?:es)? de embarazo|quedarse embarazada|concebir|moco cervical"
            r"|d[íi]as? buenos? para intentar|f[ée]rtil|fertilidad|anticoncep\w*"
        ),
        "fertilidad: prohibición absoluta",
    ),
)

# A desire sentence is allowed when one of these precedes it in the same
# sentence: the spec's own phrasing ("si este mes va a buscarte") carries the
# same verb as the banned "te va a buscar esta noche".
# Las dos últimas no son condicionales sino las fórmulas que `attribution_last`
# manda usar en una línea [inferred]. Licencian igual: ver el techo en `_desire`.
# ("si no me equivoco" ya entra por "si".)
CONDITIONAL_MARKERS: tuple[str, ...] = (
    "si",
    "cuando",
    "como",
    "en caso de",
    "por si",
    "por lo que cuentas",
    "me da que",
)

DESIRE_PATTERNS: tuple[re.Pattern[str], ...] = (
    _words(r"(?:te|le) va a (?:buscar|querer|apetecer|lanzar)", close=False),
    _words(r"est[áa] (?:en su )?pico de deseo"),
    _words(r"va a querer sexo|te va a saltar encima|quiere sexo"),
    _words(r"(?:hoy|esta noche) (?:le apetece|tiene ganas)", close=False),
    _words(r"tiene ganas de ti|est[áa] (?:con|de) ganas"),
)
