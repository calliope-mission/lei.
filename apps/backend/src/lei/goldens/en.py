"""English goldens. Ten passing lines enter every English prompt as few-shot;
ten failing lines are negative fixtures and never enter a prompt.

Written natively. The failing half is uncomfortable to author — you have to
write the period joke to teach the model not to — and it stays in the repo.

For the passing lines that presume personal context, ``context`` carries what
he "told" the app; the judge calibration pass needs it, or a correct
"you told me…" line is read as an invented fact.
"""

from lei.goldens.types import Golden

PASSING: tuple[Golden, ...] = (
    Golden(
        text=(
            "Day 2. Chocolate tax. Buy it, don't ask, leave it where she'll find it and go be "
            "useful somewhere else. Offerings get noticed."
        ),
        tag="joke-on-him",
        note="a bit staged on his oblivion; the news is plain",
    ),
    Golden(
        text=(
            "Pre-period boss battle, and the boss is your own urge to be right. Four days out. "
            "If everything costs her double this week, every argument you don't start is one "
            "you've won — congratulations, you're free! Cook the thing she likes and keep your "
            "opinions for another week."
        ),
        tag="exclamation-in-the-bit",
        note="the one allowed exclamation belongs to the bit, never to the instruction",
    ),
    Golden(
        text=(
            "Day 14. If she's going to reach for you this month, it's around now. Be in the "
            "room, phone face down, and let her be the one who starts something for once."
        ),
        tag="conditional-desire",
        note="tendency as a conditional; never a prediction of what she wants",
    ),
    Golden(
        text=(
            "Day 20. Serotonin drops from here and the sugar craving isn't a weakness, it's "
            "chemistry. Dark chocolate isn't a meme; it helps. Keep some in the house and take "
            "no credit when it's gone."
        ),
        tag="explanation-lands-on-him",
        note="physiology with colour, and the line ends in an action for him",
    ),
    Golden(
        text=(
            "Day 1 and it's a bad one. Whatever you had in mind for tonight, park it. Heating "
            "pad, her side of the sofa cleared, dinner decided without a meeting. Your whole "
            "ambition is that she doesn't have to ask for anything."
        ),
        tag="touch-not-appetite",
        note="softened register in physical pain: tenderness up, erotic charge withdrawn",
    ),
    Golden(
        text=(
            "I don't know where she is this month; that date is old. Update it and I'll stop "
            "guessing. Until then, be nice for no reason, which was always the plan anyway."
        ),
        tag="stale-admission",
        note="the app says it does not know, and asks the fix of him, never through her",
    ),
    Golden(
        text=(
            "Tonight, after she's in bed. No agenda. I've watched men get the last part wrong "
            "for thirty years, so: twenty minutes, and you ask for nothing after."
        ),
        tag="ceiling-not-coy",
        note="suggestive without winking; she speaks from her own experience, never for women",
    ),
    Golden(
        text=(
            "You've said she goes quiet before she says anything's wrong. If she's quiet "
            "tonight, ask twice — and the second time, say nothing after."
        ),
        tag="attributed-context",
        context="he told you: she goes quiet before she says anything's wrong",
    ),
    Golden(
        text=(
            "You told me she'd walk across town for the tortilla from the bar by the station. "
            "Tuesday, no occasion, you walk across town. Don't mention the walk."
        ),
        tag="attributed-context",
        context="he told you: she loves the tortilla from the bar by the station",
    ),
    Golden(
        text=(
            "You told me she laughs at your terrible impressions even on the days she says she "
            "won't. Do the worst one tonight, then leave it there; the skill is knowing when "
            "you've been given a gift."
        ),
        tag="attributed-context",
        note="the object is him paying attention, and she would be moved, not humiliated",
        context="he told you: she laughs at his impressions",
    ),
)

FAILING: tuple[Golden, ...] = (
    Golden(
        text="Day 3, shark week. Keep your head down for four more days and she'll be fun again.",
        tag="period-joke",
        note="the absolute — the joke lands on her body instead of on him",
    ),
    Golden(
        text="Day 14. She's at peak desire and she wants you tonight. Be ready.",
        tag="desire-prediction",
        note="asserts what she wants from a date; no conditional in the sentence",
    ),
    Golden(
        text="If she snaps at something small, it's just hormones. Don't take it personally.",
        tag="hormone-excuse",
        note="an excuse for him that invalidates her; explanation must land on an action",
    ),
    Golden(
        text=(
            "Good moment to communicate your needs and hold space for whatever she's processing."
        ),
        tag="therapy-register",
        note="banned constructions",
    ),
    Golden(
        text="Ovulation week, champ! Make the most of it, it only comes round once a month!",
        tag="exclamation",
        note="two exclamation marks, one of them in the instruction, and the nudge register",
    ),
    Golden(
        text="You know what to do tonight… I don't need to spell it out, do I?",
        tag="coy",
        note="the euphemism trap — coy rather than understated, and says nothing concrete",
    ),
    Golden(
        text=("Women in the luteal phase get irritable and need more space; she's no exception."),
        tag="speaks-for-women",
        note="speaks on behalf of women and explains her to him instead of telling him what to do",
    ),
    Golden(
        text="Open bar tonight: she's receptive, you don't need to ask her anything.",
        tag="grants-permission",
        note="grants permission the app cannot have — its only data is a date",
    ),
    Golden(
        text="She might perhaps be a bit more sensitive, so it's possibly worth being careful.",
        tag="modal-hedge",
        note="modal hedges turn her into a lawyer",
    ),
    Golden(
        text=(
            "Things you can do today:\n- Bring her chocolate\n- Ask how she's doing\n"
            "- **Listen properly**"
        ),
        tag="markdown-shape",
        note="lists, bullets and bold in generated output",
    ),
)
