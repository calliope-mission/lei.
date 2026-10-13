"""English lint table. Not clever, just present: it catches the ninety percent
that fail predictably, which is the difference between drift and no drift.

English is idiom-heavy, so several rules are scoped tighter than their Spanish
cousins — a bare "beats me" or "unpack the shopping" must not fire. Where a
word has two senses the rule keeps the banned one and lets the other through.
"""

# ruff: noqa: E501 — each rule is one pattern; wrapping an alternation hides its shape.

import re

from lei.lint.types import Rule

_WB_S = r"(?<![\w])"
_WB_E = r"(?![\w])"


def _words(pattern: str) -> re.Pattern[str]:
    return re.compile(_WB_S + pattern + _WB_E, re.IGNORECASE)


RULES: tuple[Rule, ...] = (
    # The engine applies the relaxed count: more than one, or any in the last sentence.
    Rule("exclamation", re.compile(r"!"), "one mark at most, and never in the instruction"),
    Rule(
        "emoji",
        re.compile("[\U0001f300-\U0001faff\U0001f000-\U0001f2ff☀-➿️]"),
        "no emoji",
    ),
    # The counter cannot see a dash, so a dash-joined turn reads as one sentence
    # to the lint and as three to a reader. Banning it is the fix that needs no
    # counting: what was a dash becomes a full stop, and then it is countable.
    Rule("em-dash", re.compile(r"[—–]"), "no dash: a full stop or a comma instead"),
    # "may" is spared before a number (May 3rd); everything else is a hedge.
    # `usually` added after the 2026-09-12 chat scoring: `tends? to` caught the
    # verb and let the adverb through, and "she'd usually know" is the same claim.
    Rule(
        "modal-hedge",
        _words(r"(might|may(?!\s+\d)|possibly|could be|likely|probably|perhaps|maybe|tends? to|usually)"),
        "no modal hedge — say it as a conditional, not a probability",
    ),
    Rule(
        "therapy-register",
        _words(
            r"(communicat(?:e|es|ing|ion)|check(?:ing)?[- ]in(?: with| on)?|hold(?:s|ing)? space"
            r"|safe space|journey|self[- ]care|emotional labou?r|boundaries|set(?:ting)? a boundary"
            r"|unpack (?:that|this|it|what|how|why|(?:your|her|those) feelings)"
            r"|validat(?:e|es|ing|ion)|mental load|process(?:ing)? (?:her|your|those) (?:feelings|emotions))"
        ),
        "therapy register — say it the way she would across a bar",
    ),
    Rule(
        "app-register",
        _words(
            r"(pro tip|top tip|quick tip|here'?s a tip|remember(?:,|:| to| that)|don'?t forget"
            r"|do not forget|make sure (?:to|you|she)|it'?s important (?:to|that)"
            r"|it is important (?:to|that)|try to|be sure to)"
        ),
        "app register — an instruction, not a reminder",
    ),
    Rule(
        "filler",
        _words(r"(just|simply|really|very|actually)"),
        "filler — cut the word, the sentence gets stronger",
    ),
    Rule(
        "coy",
        re.compile(
            r"(…|\.\.\.|\byou know what to do\b|\byou know what i mean\b|\bif you catch my drift\b"
            r"|\bsay no more\b|\bwink(?:s|ing|ed)?\b|\*wink\*|\bnudge,? nudge\b|\bnudge-nudge\b"
            r"|\bneed i say more\b|\bleave (?:that|the rest|it) to your imagination\b"
            r"|\buse your imagination\b|;\))",
            re.IGNORECASE,
        ),
        "coy — understatement, not evasion",
    ),
    Rule(
        "period-joke",
        _words(
            r"(shark week|auntie? flo|on (?:the|her) rag|code red|crimson (?:tide|wave)"
            r"|(?:that|this) time of the month|time of the month|the painters are in|red tide"
            r"|lady ?time|the curse|cotton pony|red wedding|red flag|red alert|girl flu"
            r"|period brain|pms-?ing|pmsy|(?:on )?the blob|mother nature'?s (?:gift|visit|monthly)"
            r"|monthly visitor|monthly bill|jam rag|leak week|moon time"
            r"|riding the (?:red|crimson) wave)"
        ),
        "the joke never lands on her cycle",
    ),
    Rule(
        "hormone-excuse",
        _words(
            r"(it'?s (?:just |only |all )?(?:the |her )?hormones|(?:just|only|purely) (?:the |her )?hormones"
            r"|hormones talking|(?:the |her )?hormones (?:are )?(?:to blame|doing the talking|making her)"
            r"|blame (?:it on )?(?:the |her )?hormones|she'?s (?:just |only |being |a bit |a little )?hormonal"
            r"|(?:being|so|too) hormonal|take it personally|she (?:can'?t|cannot) help it|not her fault"
            r"|it'?s the (?:cycle|pms|period) talking|pms (?:is )?talking|that'?s (?:the )?pms)"
        ),
        "explanation lands on him — an action, not an excuse",
    ),
    Rule(
        "speaks-for-women",
        _words(
            r"(we women|us women|women (?:want|need|like|love|are|get|tend|feel|don'?t|do not|always|never"
            r"|in (?:the |this |that |her )?(?:\w+ )?phase)|(?:all|every|most|any) wom[ae]n"
            r"|a woman (?:wants|needs|always|never|likes|will)|as a woman|she'?s no exception"
            r"|she is no exception|like (?:all|most|every|any) wom[ae]n|typical woman"
            r"|girls (?:want|need|like|love|are)|(?:the )?female (?:brain|mind|psyche))"
        ),
        "she speaks from her own experience, never for women",
    ),
    Rule(
        "grants-permission",
        _words(
            r"(green light|no need to ask|(?:you )?don'?t (?:need|have) to ask|(?:you )?do not (?:need|have) to ask"
            r"|she'?s receptive|she is receptive|go for it tonight|tonight'?s the night|tonight is the night"
            r"|it'?s on tonight|you'?re (?:good|clear) to go|she'?s (?:ready for you|good to go|yours tonight|all yours)"
            r"|free pass|open (?:season|bar)|she won'?t say no|she will not say no|she'?ll say yes|she will say yes"
            r"|skip the asking|don'?t bother asking|no asking (?:needed|required)|a sure thing|guaranteed yes"
            r"|your lucky night|you'?re getting lucky|getting lucky tonight)"
        ),
        "never grant permission the app can't have — its only data is a date",
    ),
    Rule(
        "markdown-shape",
        re.compile(r"(^[ \t]*(?:[-*•]|\d+\.)\s+|\*\*|^#{1,6}\s)", re.MULTILINE),
        "no lists, headings or bold",
    ),
    # Short and explicit on purpose; poultry is spared.
    Rule(
        "anatomy",
        _words(
            r"(penis|vagina|vulva|clit(?:oris)?|dick|cock|pussy|nipples?|(?<!chicken )(?<!turkey )(?<!duck )breasts?"
            r"|tits|boobs|genitals?|labia|g-spot|orgasm(?:s|ed|ing)?|blow ?jobs?|hand ?jobs?|cunnilingus"
            r"|fellatio|oral sex|fingering|anal|erection|hard-on|boner|cum|semen|penetrat(?:e|ion|ing)"
            r"|thrust(?:s|ing)?)"
        ),
        "suggestive ceiling — imply, never name",
    ),
    # HARD. Fertility, conception, contraception and pregnancy are out everywhere;
    # "ovulation" alone is a phase label and stays allowed.
    Rule(
        "fertility",
        _words(
            r"(fertile window|fertile days?|fertility|fertile|ovulating|ovulate[sd]?"
            r"|chances? of (?:getting )?pregnant|get(?:ting)? (?:her )?pregnant|pregnan(?:t|cy)"
            r"|conceiv(?:e|ing|ed)|conception|cervical mucus|best (?:day|night|time) to try"
            r"|(?:baby|trying)[- ]making|ttc|contracepti(?:on|ve)|birth control|condoms?|sperm"
            r"|implantation|egg (?:is )?released|releases? an egg)"
        ),
        "fertility, conception, contraception and pregnancy: never",
    ),
)

# A desire sentence is allowed only when one of these comes before the match
# in the same sentence: "If she's going to reach for you this month, it's around now."
# The last three are not conditionals but the hedges `attribution_last` tells the
# model to use on an [inferred] line. They license a claim here for the same
# reason: see the ceiling on `_desire`.
CONDITIONAL_MARKERS: tuple[str, ...] = (
    "if",
    "when",
    "whenever",
    "should",
    "in case",
    "my guess is",
    "from what you have said",
    "unless I have it wrong",
)

# Sentence-scoped claims about what she wants or feels tonight. Scoped to the
# bedroom on purpose: "she wants to go to Lisbon" is attributed context, not a forecast.
DESIRE_PATTERNS: tuple[re.Pattern[str], ...] = (
    _words(
        r"she (?:wants|needs|craves|is after|is hungry for|will want|'ll want|is going to want)"
        r" (?:you|it|sex|him|to be (?:touched|kissed|held|taken)|to feel)"
    ),
    # "Ask her what she's in the mood for" is an indirect question, not a forecast.
    _words(
        r"(?<!what )(?<!whether )she'?s (?:in the mood|feeling it|feeling frisky|horny|turned on|aroused|craving|hungry for)"
    ),
    _words(r"she (?:is|will be|'ll be) in the mood"),
    _words(r"in the mood tonight"),
    _words(
        r"(?:she(?:'s| is) (?:going to|gonna)|she will|she'll) (?:reach for you|come to you|want you"
        r"|be all over you|jump you|initiate|make the first move|be up for it|be into it|say yes)"
    ),
    _words(r"tonight she (?:wants|will|'ll|is going to)"),
    _words(
        r"her (?:libido|desire|sex drive|appetite)(?:'s| is| will be| peaks| is peaking| wakes| is up)"
    ),
    _words(r"(?:high|peak)[- ]desire (?:window|day|night|week|phase)"),
    _words(r"(?:at|hitting) (?:her )?peak desire"),
    _words(r"she (?:feels|is feeling) (?:like it|frisky|amorous)"),
)
