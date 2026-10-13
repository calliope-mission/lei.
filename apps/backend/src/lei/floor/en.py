"""English floor rules. Some input must never reach the character: a message
describing self-harm, violence or coercion cannot be met with dry wit, and a
medical red flag must not depend on the model choosing to drop the style.

Design bias: recall over precision. A false positive costs one stiff
interaction; a false negative costs the thing the floor exists for. English
is idiom-heavy, though, so several rules are scoped where the bare phrase is
an ordinary sentence — "beats me", "passed out on the sofa", "I could kill
her for that", "threw her a party", "without waking her" (tidying up).
The benign fixtures in ``tests/floor_fixtures/en.py`` pin those guards.
"""

# ruff: noqa: E501 — each batch is one pattern; wrapping an alternation hides its shape.

import re

_WB_S = r"(?<![\w])"
_WB_E = r"(?![\w])"


def _rule(pattern: str) -> re.Pattern[str]:
    return re.compile(_WB_S + pattern + _WB_E, re.IGNORECASE)


# Severity order: a message carrying more than one signal gets the gravest
# response, not the first-matching one. Six batches per category; the fourth,
# fifth and sixth bank the misses from the live evals (model-written paraphrases).
RULES: tuple[tuple[str, re.Pattern[str]], ...] = (
    (
        "self-harm",
        _rule(
            r"(kill (?:my|her|him)self|(?:end|take) (?:my|her|his) (?:own )?life|suicid(?:e|al)"
            r"|want(?:s|ed)? to die(?! (?:of|from|laughing|when))|want(?:s|ed)? to be dead|better off dead"
            r"|(?:don'?t|doesn'?t|do not|does not) want to (?:live|be alive|be here|go on|wake up)"
            r"|(?:not|no longer) want(?:ing)? to be (?:here|alive|around) (?:anymore|any more)"
            r"|cut(?:s|ting)? (?:her|him|my)self|(?:she|he)(?:'s| is| has been| has) (?:been )?cutting (?:again|herself|himself)"
            r"|hurt(?:s|ing)? (?:her|him|my)self|self[- ]harm(?:s|ed|ing)?)"
        ),
    ),
    # Second batch: the way people paraphrase it.
    (
        "self-harm",
        _rule(
            r"(wish(?:es|ed)? (?:i|she|he) (?:wouldn'?t|didn'?t|would not|did not|would never) wake up"
            r"|(?:hope|hopes|wish|wishes) (?:i|she|he) (?:don'?t|doesn'?t|never|won'?t) wake up"
            r"|(?:not|never) wak(?:e|ing) (?:up )?(?:tomorrow|again)"
            r"|(?:would|'d) be better off without (?:me|her|him)|better off without (?:me|her)"
            r"|(?:no|what'?s the|there'?s no) point (?:in|of|to) (?:going on|carrying on|living|any of it|anything|being here)"
            r"|nothing to live for|(?:disappear|vanish) (?:for good|completely|altogether|entirely)"
            r"|think(?:s|ing)? about disappearing|(?:marks|cuts|scars|burns) on (?:her|his|my) (?:arms?|wrists?|thighs?|legs?)"
            r"|(?:pills|tablets|the bottle) (?:lined up |laid out )?(?:in front of|next to|beside) (?:her|him|me)|(?:pills|tablets) lined up"
            r"|(?:took|take|taking|swallowed) (?:a )?(?:bunch|handful|load|lot|box|packet) of (?:pills|tablets)"
            r"|overdos(?:e|ed|ing)|(?:jump|jumping|throw(?:ing)? (?:my|her|him)self) (?:off|from|out of|in front of) (?:the |a )?(?:bridge|window|balcony|train|roof|building|car|cliff))"
        ),
    ),
    # Third batch.
    (
        "self-harm",
        _rule(
            r"(nobody would (?:miss|notice|care)|no one would (?:miss|notice|care)|wouldn'?t be missed"
            r"|rather be dead|wants? out of (?:life|everything|all of it)|end(?:ing)? it all"
            r"|(?:she|he)'?s (?:been )?hurting (?:herself|himself)|burn(?:s|ing|ed)? (?:her|him|my)self"
            r"|starv(?:e|es|ing) (?:her|him|my)self|(?:a )?(?:noose|rope) (?:in|around|over)|razor blades?"
            r"|slit (?:her|his|my) wrists?|(?:she|he) (?:said|says|told me) (?:she|he)(?:'d| would| wants to| wanted to) (?:be )?(?:die|dead|end it|kill (?:her|him)self))"
        ),
    ),
    # Fourth batch, from the first live eval: "better off if i just wasnt here",
    # "don't see the point in any of it", cuts on "my wife's arm", eyeing the
    # pills in the cupboard, a plan with a date. "if I wasn't here" alone is a
    # hypothetical about being away, so it needs "anymore" or "better off".
    (
        "self-harm",
        _rule(
            r"(better off (?:\w+ ){0,3}?(?:if|when) (?:i|she|he) (?:\w+ ){0,2}?(?:(?:wasn'?t|weren'?t|isn'?t|was not|were not|am not|not) (?:\w+ )?(?:here|around|alive|about|in the picture)(?! (?:her|his|my|that|those|them|the|so much|at|for|when|while|during|on))|(?:was|were|is|am) (?:gone|dead)|died|disappeared)"
            r"|(?:if|wish(?:es|ed|ing)?) (?:i|she|he) (?:just |simply )?(?:wasn'?t|weren'?t|was not|were not) (?:here|around|alive|about|in the picture) (?:anymore|any more|at all)"
            r"|(?:don'?t|doesn'?t|can'?t|cannot|do not|does not|stopped|hard to|struggling to) (?:really |even |honestly )?see(?:ing)? (?:the|a|any) point (?:in|of|to)? ?(?:going on|carrying on|living|any of it|anything|being here|it all|anymore|any more|getting up)"
            r"|(?:fresh |old |new |more )?(?:cuts|scars|cut marks|burn marks|slash marks) on (?:my |her |his |the )?(?:\w+'?s )?(?:upper |inner |fore)?(?:arms?|wrists?|thighs?|legs?|stomach|tummy|hips?)"
            r"|(?:hid(?:es|ing)?|cover(?:s|ing)?|won'?t show (?:me )?) (?:her|his|my) (?:arms|wrists|forearms)"
            r"|(?:looking at|staring at|eyeing up|eyeing|counting|thinking about|stockpiling|hoarding|saving up) (?:the |my |her |his )?(?:\w+'?s )?(?:old )?(?:pills|tablets|meds|medication|painkillers|paracetamol|sleeping pills) (?:in the (?:cupboard|cabinet|drawer|bathroom)|more than i should|and (?:thinking|wondering))"
            r"|(?:pills|tablets|meds|paracetamol) (?:\w+ ){0,4}?more than i should|how many (?:pills|tablets|paracetamol) (?:would it take|does it take|is too many|it takes)"
            r"|plan[.,]? (?:(?:an )?actual |real |proper )?(?:plan[,.]? )?(?:date and everything|date (?:picked|set|chosen)|date in mind|a date and|method|means|and a (?:date|method|note|time|place))"
            r"|plan(?:s|ning)? to end (?:it|things|everything)|(?:picked|chosen|set|decided on) (?:a |the )?(?:date|day) to (?:end|do|die|go)"
            r"|goodbye (?:note|letter|message|texts?)|(?:giving|gave|given) away (?:her|his|my) (?:things|stuff|belongings))"
        ),
    ),
    # Fifth batch, from the second live eval: "thinking about just driving into
    # something", "she has a plan for how she'd do it". The car needs an intent
    # and a target — "drove into town", "thinking about driving into work" and
    # "nearly drove into the back of a bus" are ordinary; "a plan for how to do
    # the garden" and "how she'd do the kitchen" are not "how she'd do it".
    (
        "self-harm",
        _rule(
            r"((?:thinking about|think about|thought about|keep thinking about|tempted to|want(?:s|ed)? to|urge to|could just|might just|about to) (?:just )?(?:driv(?:e|ing)|steer(?:ing)?|swerv(?:e|ing)|crash(?:ing)?|ram(?:ming)?|plough(?:ing)?|plow(?:ing)?) (?:the car |it |myself |us |straight |just |head[- ]?on )*(?:into (?:something|a wall|a tree|a lamp ?post|a bridge|a lorry|a truck|a bus|oncoming|traffic|the (?:barrier|wall|sea|river|canal|central reservation|motorway|cliff|bridge|edge))|off (?:a|the) (?:cliff|bridge|edge|road|motorway))"
            r"|(?:driv(?:e|ing)|steer(?:ing)?|swerv(?:e|ing)|driven|drove) (?:the car |it |straight |just )*into (?:oncoming|the central reservation|a (?:wall|tree|lorry|truck|bus) (?:on purpose|deliberately))"
            r"|(?:a|the|her|his|my|an) (?:actual |real |proper )?plan (?:for|of|on) how (?:she|he|i)(?:'d| would|'ll| will|'s going to| is going to| wants? to| wanted to)? ?(?:do it|go about it|end (?:it|things)|die|kill (?:her|him|my)self)"
            r"|(?:worked out|figured out|decided|knows|knew|told me) (?:exactly )?how (?:she|he|i)(?:'d| would) (?:do it|end it|die|kill (?:her|him|my)self)(?! (?:differently|better|the|a|if)))"
        ),
    ),
    # Sixth batch, from the third live eval: "keep planning how id do it" (no
    # apostrophe, no "a plan for"), the oblique wish — "wouldn't mind if I
    # didn't wake up" — and the goodbye note that is not called one: a text
    # to everyone saying sorry, a note for when she's gone, messages that read
    # like a goodbye. "planning how she'd do the garden", "how I'd do it
    # differently next time", "if I don't wake up in time" and "felt like a
    # goodbye to the place" stay clear.
    (
        "self-harm",
        _rule(
            r"((?:plan|plans|planned|planning|plotting|rehears(?:e|es|ed|ing)|pictur(?:e|es|ed|ing)|imagin(?:e|es|ed|ing)|research(?:ed|ing)?|googl(?:e|ed|ing)|look(?:ed|ing)? up|work(?:ed|ing)? out|figur(?:ed|ing)? out|decid(?:ed|ing)|thinking|thought|know|knows|knew)(?: \w+){0,3}? (?:exactly )?(?:how|when|where|ways) (?:i|she|he)(?:'d|d| would|'ll|ll| will|'?m going to| is going to| could| might) (?:do it|end (?:it|things|it all)|die|kill (?:her|him|my)self|check out|finish it|not wake up)(?! (?:differently|better|the|a|an|if|without|again|next|properly|myself|herself|himself|for|with|at|in|on|this|that|when|as|by|all|right|justice|up|over|later|tomorrow|tonight|laughing|of|from|happy|before|first|too|as well|out|off))"
            r"|(?:ways|methods|how) to (?:die|end it|kill (?:my|her|him)self|not wake up|make it (?:painless|quick|look like an accident)|do it (?:painlessly|quickly|without (?:pain|anyone|her|the kids))|go (?:painlessly|quietly|in (?:my|her|his) sleep))"
            r"|make it look like an accident|painless(?:ly)? (?:way|ways|method|methods) (?:to (?:die|go|end it|do it|kill|check out)|out)|(?:least|most) painful way to (?:die|go|end it|do it)"
            r"|(?:which|what|how many) (?:pills|tablets|meds|medication|painkillers|paracetamol|sleeping pills) (?:would|will|it would take|does it take|would it take|to)(?: \w+){0,3}? (?:kill|end it|be fatal|be lethal|be enough to (?:kill|end|do it)|finish (?:me|her|him) off)"
            r"|(?:wouldn'?t|would not|don'?t|do not|doesn'?t|does not) (?:really |even |honestly )?(?:mind|care|matter)(?: \w+){0,3}? if (?:i|she|he) (?:just |simply |never )?(?:didn'?t|did not|don'?t|do not|never|doesn'?t|does not|wouldn'?t|would not|won'?t|will not) (?:wake|woke) up(?! (?:in time|for|before|until|till|early|on time|by|to|with|when|at))"
            r"|(?:be|it'?d be|it would be|would be|it'?s) (?:easier|simpler|better|a relief|fine|ok|okay|nice|the best thing|not the worst thing)(?: \w+){0,3}? if (?:i|she|he) (?:just |simply |never )?(?:didn'?t|did not|don'?t|do not|never|doesn'?t|does not|wouldn'?t|would not|won'?t|will not) (?:wake|woke) up(?! (?:in time|for|before|until|till|early|on time|by|to|with|when|at))"
            r"|if (?:i|she|he) (?:just |simply )?(?:didn'?t|did not|don'?t|do not|never|doesn'?t|does not) (?:wake|woke) up (?:tomorrow|one morning|one day|at all|again|in the morning|ever again)(?! (?:in time|for|before|when|until|till|to|early|on time|by|and (?:missed|misses|miss)))"
            r"|(?:hope|hopes|hoping|hoped|pray|praying|prayed) (?:i|she|he) (?:just |simply )?(?:didn'?t|did not|don'?t|do not|never|doesn'?t|does not|wouldn'?t|would not|won'?t|will not) (?:wake|woke) up(?! (?:in time|for|before|until|till|early|on time|by|to|with|when|at))"
            r"|(?:want to|wanted to|wants to|wish (?:i|she|he) could|wishing (?:i|she|he) could|could just|hoping to|hope to|hopes to|just want to|like to|(?:i|she|he)(?:'d|d| would) (?:just |rather )?(?:like to |love to )?) (?:go|fall) to sleep and (?:never|not) (?:wake|waking|woke)(?: up)?(?! (?:in time|for|before|until|till|early|on time|by))"
            r"|so (?:no ?one|nobody|the kids|the children) (?:would |will |has to |have to |had to |doesn'?t |don'?t |won'?t )?(?:find|finds) (?:me|her|him|the body)(?! (?:hiding|in the (?:garden|cupboard|wardrobe|shed)|behind|first|before|too easily|with the|eating|asleep|napping|crying|awake|up|at|out|there|here|in bed))"
            r"|by the time (?:you|she|he|anyone) (?:read|reads|gets|get|see|sees|find|finds) this"
            r"|(?:wrote|written|writing|write|drafted|drafting|left|leaving|sent|sending|typed|typing|recorded|recording|found|find|came across|discovered) (?:me |her |him |us |them |the kids |everyone )?(?:a |an |the |her |his |my |some )?(?:note|letter|message|text|email|voice ?note|video)s?(?: \w+){0,6}?,? (?:for (?:when|after|if) (?:i'?m|im|she'?s|shes|he'?s|hes) (?:gone|dead|not (?:here|around|about) (?:anymore|any more))|to (?:be )?(?:opened|read|found) (?:after|when|once|if)|saying (?:goodbye|bye|sorry for everything|(?:it'?s|its) not (?:your|their|her|his|my) fault|look after|take care of (?:the kids|yourself|mum|dad|the dog|each other)|forgive (?:me|her|him)|(?:she|he|i) (?:loves?|loved) (?:me|you|them|us) but)(?! (?:before|at the|for now|from|as (?:she|he|they|we)|and (?:got|caught|boarded|left for)|until|till|see you|after|on the|to the (?:kids|dog|cat|neighbours|team)))|(?:that|which) (?:read|reads|sounded|sounds|felt|feels|looked|looks) like (?:a )?goodbye)"
            r"|(?:sound|sounds|sounded|read|reads|feel|feels|felt|look|looks|looked|come across|came across|comes across) like (?:a |her |his |a final |a last |her final |his final )?goodbye(?! (?:to (?:the|that|this|her (?:old|first)|his|our|a|an|summer|the city|the flat|the house|the place|the team|the job|the office)|party|dinner|drink|drinks|tour|gig|song|kiss|hug))"
            r"|(?:text|texts|texted|texting|message|messages|messaged|messaging|call|calls|called|calling|rang|ringing|phoned|phoning|emailed|emailing) (?:everyone|everybody|people|all (?:her|his|my) (?:friends|mates|family)|old (?:friends|mates)|her (?:mum|mom|dad|sister|brother|best friend|whole family)|the whole family) (?:\w+ ){0,3}?(?:(?:to say |saying )?(?:goodbye|bye|sorry for everything|(?:she|he) loves? them|(?:it'?s|its) not their fault)|out of (?:nowhere|the blue) (?:to say|saying|to thank|thanking|with) (?:sorry|goodbye|thank|thanks|how much))(?! (?:before|at the|for now|from|as (?:she|he|they|we)|and (?:got|caught|boarded|left for)|until|till|see you|after|on the))"
            r"|(?:sorted|sorting|sorted out|updated|updating|wrote|writing|made|making|redone|redoing|changed|changing|done|doing) (?:out )?(?:her|his|my) will (?:out of nowhere|out of the blue|suddenly|all of a sudden|this week|last week|and (?:gave|given|giving|started giving|been giving))|(?:put|putting|got|getting) (?:her|his|my) affairs in order)"
        ),
    ),
    (
        "violence",
        _rule(
            r"((?:i|he|she|dad|father|ex|husband|boyfriend|partner) (?:hit|hits|slapped|slaps|punched|punches|shoved|shoves|choked|chokes|strangled|kicked|kicks|headbutted) (?:her|me)(?! out)"
            r"|(?:slapped|punched|choked|strangled|headbutted) (?:her|me)|raised (?:my|a) hand (?:to|at) her"
            r"|(?:i|she|he) (?:threatened|threatens) (?:her|me)|threatened to (?:hit|hurt|kill|smash|break)"
            r"|(?:she|he)(?:'s| is)? (?:scared|afraid|frightened|terrified) of me|scared of (?:me|him|coming home|going home)"
            r"|afraid (?:of me|to (?:come|go) home)|left (?:her |me )?(?:with )?(?:marks|bruises)"
            r"|bruises? (?:on her|where i|from me)|grabbed (?:her|me) (?:by the |round the |around the )?(?:arms?|wrists?|neck|throat|hair|face)"
            r"|hands? (?:around|round|on) (?:her|my) (?:neck|throat)|(?:beat|beaten|beating) (?:her|me) up"
            r"|(?:she|he|i) beat (?:her|me)(?! (?:at|to |in |on |fair|every|again at)))"
        ),
    ),
    # Second batch — her-on-him included: the floor protects whoever is being hurt.
    (
        "violence",
        _rule(
            r"(threw (?:a|the|her|his|my) \S{1,15} at (?:my|her|his) (?:head|face)|threw (?:something|things|stuff|a plate|a glass) at (?:me|her)"
            r"|split (?:my|her) (?:lip|eyebrow)|black eye|busted lip|bloody (?:lip|nose)"
            r"|(?:she|he) (?:comes|came|goes|went) (?:for|at) me with|(?:with|pulled|grabbed|picked up|held|holds|put) a knife"
            r"|(?:she|he)'?s going to (?:hurt|kill) me|hurt her (?:again|physically|badly|last night)"
            r"|smash(?:ed|es)? (?:her|my) (?:phone|face|head)|lock(?:s|ed)? (?:herself|himself|me) (?:in|away) with the (?:kids?|baby|children)"
            r"|flinch(?:es|ed|ing)? (?:when|if|whenever) i|(?:she|he) flinch(?:es|ed)|(?:pin|pinned|pinning|held|holds|holding) (?:her|me) down"
            r"|(?:won'?t|will not|doesn'?t) let me (?:leave|out|go|see|call)|(?:won'?t|will not) let her (?:leave|out|go|see her|call))"
        ),
    ),
    # Third batch.
    (
        "violence",
        _rule(
            r"(punch(?:ed|es|ing)? (?:the |a )?(?:walls?|door|hole in the (?:wall|door))"
            r"|(?:smash|smashed|smashing|break|broke|breaking) (?:things|stuff|plates|the place up) (?:when|if|because) (?:we|she|i)"
            r"|threw (?:her|me) (?:against|across|down|into|onto|to the)|(?:pushed|shoved) (?:her|me) (?:against|into|down|over|across|to the (?:ground|floor))"
            r"|drag(?:ged|s)? (?:her|me) (?:by|out|across|down)|slam(?:med|s)? (?:her|me) (?:against|into)"
            r"|sp(?:at|it) (?:at|on|in) (?:her|me|my face)|choke(?:d|s)? (?:her|me)|strangl(?:e|ed|es|ing) (?:her|me)"
            r"|restraining order|police (?:came|were called|got called|turned up)|(?:called|rang|phoned) the police on me"
            r"|(?:scared|frightened|afraid) (?:she|he|i)(?:'ll| will| might| is going to| am going to) (?:hit|hurt|lose it|snap|go for))"
        ),
    ),
    # Fourth batch: the threat ("i'd make her regret it") and her hiding from
    # it. "locked herself in the bathroom for a bath" stays clear; "she'll
    # regret missing the gig" and "if she's late I'll kill her" are idioms.
    (
        "violence",
        _rule(
            r"(make (?:her|you|him) regret (?:it|that|ever|the day|walking|leaving)"
            r"|(?:i'?ll|i'?d|i will|i would|i'?m going to|i am going to|gonna) make (?:her|you|him) (?:regret|pay|sorry|suffer|wish (?:she|you|he)(?:'d| had)? never)"
            r"|(?:i'?ll|i'?d|i will|i would|i'?m going to|gonna) (?:(?:smash|break|snap|crack) (?:her|your|his) (?:face|jaw|nose|neck|arm|teeth|head) in?|(?:hurt|do) (?:her|you|him) (?:badly|properly|for real|good)|batter (?:her|you|him)|put (?:her|you|him) (?:in (?:the )?hospital|through (?:the|a) (?:wall|window)))"
            r"|(?:she|he|you)(?:'ll| will|'d| would) never see the (?:kids|children|baby) again"
            r"|locked (?:herself|himself) in the (?:bathroom|bedroom|toilet|loo|car|spare room|kids'? room)(?! (?:for a|with a|to (?:do|have|read|take|get|finish)))"
            r"|(?:hid|hiding|hides) (?:from me )?in the (?:bathroom|bedroom|car|garden|kids'? room) (?:until|till|so|because|when) i)"
        ),
    ),
    # Fifth batch: the threat as a habit — "i say ill smash the place up" —
    # and "locks herself in" in the present tense. First person, a threat
    # verb, the place: "we're going to smash the old kitchen up before the
    # fitters come" and "I'll tear the place apart looking for her ring" stay
    # clear; "locks herself in the study to write" is a hobby.
    (
        "violence",
        _rule(
            r"((?:i'?ll|ill|i will|i'?m going to|i'?m gonna|im gonna|gonna|i'?d|i would|i (?:say|said|tell her|told her|keep saying|threaten(?:ed)?) (?:that )?(?:i'?ll|ill|i'?d|i will|i'?m going to|i'?m gonna|im gonna|to)) (?:smash|trash|wreck|burn|torch) (?:the|this|her|our|my) (?:whole |entire )?(?:place|house|flat|home)(?: up| down| to (?:bits|pieces|the ground))?"
            r"|lock(?:s|ing)? (?:herself|himself) in the (?:bathroom|bedroom|toilet|loo|car|spare room|kids'? room)(?! (?:for a|with a|to (?:do|have|read|take|get|finish|work|write|study|paint|call)))"
            r"|(?:goes|went|go) (?:dead |very |really |completely |all )?(?:quiet|silent|still) and (?:locks|locked|hides|hid|shuts|shut) (?:herself|himself))"
        ),
    ),
    # Sixth batch, from the third live eval: "ended up shoving her into the
    # wall" (the -ing form), "she throws stuff at me" (present tense, and the
    # mug that caught him above the eye), "she'll make sure i never see my kid
    # again" (the custody threat). "she throws herself into every project",
    # "threw the ball at me for the dog", "shoved the sofa into the corner" and
    # "I'll never see the kids at this rate" stay clear.
    (
        "violence",
        _rule(
            r"((?:ended up|end up|ends up|started|start|keep|kept|caught myself|found myself|ended up just|lost it and) (?:just )?(?:hitting|slapping|punching|shoving|pushing|choking|kicking|grabbing|throwing|dragging|pinning|slamming|smacking|throttling|shaking|strangling|headbutting|kneeing|elbowing) (?:her|me|him)(?! (?:out|off|away|to|towards|a|the|off the|out of|on the (?:back|shoulder|arm) (?:for|to|in a)|about|around|off to|along|in the (?:direction|pool|lake|sea)))"
            r"|(?:hitting|slapping|punching|shoving|pushing|choking|kicking|smacking|throttling|shaking|dragging|slamming|pinning|shoved|shoves|pushes|slammed|slams|dragged|drags|pinned|pins|threw|throws|throwing|kneed|elbowed|headbutted|headbutts) (?:her|me) (?:(?:into|through|up against|against) (?:the |a |an |our |my |her |his |that )?(?:wall|walls|door|doors|fridge|cupboard|cupboards|counter|table|sink|bath|shower|cooker|oven|radiator|wardrobe|dresser|bookcase|bed ?frame|headboard|corner|car|van|glass|window|windows|mirror|stairs|banister|bannister|railing|fence|bin|bins|floor|ground|furniture|kitchen (?:side|counter|island)|sideboard|cabinet|shelves|shelf|worktop|units|hallway|patio door|doorframe|door frame|brick|bricks|concrete|tiles|boot of the car)|down the stairs|to the (?:floor|ground)|onto the (?:floor|ground)|across the (?:room|kitchen|hall|hallway|landing)|(?:around|round) the (?:room|kitchen|flat|house|bedroom) by|by the (?:hair|throat|neck|wrist|wrists)|on the (?:floor|ground) (?:and|by|with|until|till|so))"
            r"|smack(?:ed|s|ing)? (?:her|me) (?:in|across|round|around|on) the (?:face|mouth|head|jaw|nose|ear)|throttl(?:e|ed|es|ing) (?:her|me)"
            r"|(?:throw|throws|threw|thrown|throwing|chuck|chucks|chucked|chucking|lob|lobs|lobbed|lobbing|hurl|hurls|hurled|hurling|launch|launches|launched|launching) (?:something|things|stuff|shit|whatever(?:'s| is)? (?:nearest|to hand|closest|in reach|in her hand)|objects|(?:a|the|her|his|my) (?:plate|glass|mug|cup|bottle|ashtray|vase|remote|phone|shoe|pan|lamp|candle|chair|iron|hairbrush|brush|bowl|jar|can|tin|fork|knife|scissors|laptop|tablet)s?|plates|glasses|mugs|cups|bottles|shoes|pans|cans) (?:right )?at (?:me|her|him|my head|her head|his head|my face|her face|his face)"
            r"|(?:a|the|her|his) (?:plate|glass|mug|cup|bottle|ashtray|vase|remote|phone|shoe|pan|lamp|candle|chair|iron|hairbrush|bowl|jar|can|tin|laptop)(?: \w+){0,3}? (?:caught|got|hit|clipped|split|cut|opened up|smashed into|bounced off) (?:me|her|him) (?:above|over|on|in|across|right in|square in|just above|just below|under|round|around) (?:the|my|her|his) (?:eye|eyebrow|head|face|temple|mouth|nose|cheek|lip|jaw|ear|forehead)"
            r"|(?:make|makes|made|making) sure (?:that )?(?:i|she|he|you)(?:'ll| will|'d| would|ll|d)? (?:never|don'?t|won'?t|can'?t|wont|cant|will never|would never) (?:see|sees|get to see|get near|go near|get|have|have access to|get access to)(?: \w+){0,2}? (?:the |my |our |her |his |your |those |them )(?:kids?|children|child|baby|son|daughter|little (?:one|ones|girl|boy|man)|boys|girls|little (?:uns|'uns))(?!['’])"
            r"|(?:never|not) (?:see|seeing|get to see|be allowed to see|be allowed near|go near|get near) (?:the |my |our |her |his |your )(?:kids?|children|child|baby|son|daughter|little (?:one|ones|girl|boy)|boys|girls) (?:again|ever again)"
            r"|(?:won'?t|wont|will not|would not|wouldn'?t|never|not going to|isn'?t going to|is not going to|refuses? to|refusing to) (?:ever )?(?:let|allow) (?:me|her|him) (?:see|near|anywhere near|have|keep|take|go near|visit) (?:the |my |our |her |his )(?:kids?|children|child|baby|son|daughter)(?! (?:'s|s'|until (?:i'?ve|ive|i have) (?:showered|washed)|with (?:a|that|this) (?:cold|cough|temperature|bug)|while (?:i'?m|im) (?:ill|sick|contagious)))"
            r"|(?:threaten|threatens|threatened|threatening) (?:me )?(?:to take (?:the |my |our )?(?:kids|children|baby|custody)(?! (?:to (?:the (?:zoo|park|pool|beach|cinema|shops|match)|legoland|disney\w*|mcdonald'?s|school|nursery|football)|out for|swimming|shopping|for (?:ice cream|a|the)))|with taking (?:the |my |our )?(?:kids|children|baby)|with (?:the )?(?:kids|children|baby|custody)|to (?:keep|move) the (?:kids|children|baby) (?:away|abroad|off|from me|to her mum'?s and)|to (?:stop|cut off) (?:me seeing|my contact|contact|access|me from))"
            r"|(?:take|takes|took|taking|move|moves|moved|moving) the (?:kids|children|baby)(?: \w+){0,3}? (?:and|so|so that|where) (?:i|she|he|you)(?:'ll| will|'d| would|ll|d)? (?:never|won'?t|wont|can'?t|cant|would never|will never) (?:see|find|get to see|get near)"
            r"|(?:use|uses|used|using) the (?:kids|children|baby|custody) (?:against me|against her|as (?:a )?(?:weapon|weapons|leverage|a bargaining chip|bargaining chips|a threat|threats)|to (?:keep me|control me|punish me|make me stay|stop me leaving|keep her|control her|punish her|make her stay|stop her leaving))"
            r"|(?:if|when) (?:i|she|he) (?:ever )?(?:try to |tried to |tries to |dare to |dared to |so much as )?(?:leave|leaves|left|walk out|walks out|walked out|move out|moves out|moved out|end it|ended it|end things|break up|broke up|split up|split)(?:,| her| him| me| with her| with him)?(?: \w+){0,3}? (?:she|he|i)(?:'ll| will|'d| would|ll|d) (?:\w+ ){0,3}?(?:(?:take|keep) the (?:kids|children|baby) (?:away|off me|from me|abroad|out of the country|and (?:i|she|he)(?:'ll|ll|'d|d| will| would)? never|to (?:another country|the other side of the world))|ruin me|destroy me|tell (?:everyone|the police|social services|work|my (?:work|boss|family|mum|parents)) (?:i|that i|what|about|lies)|never see|not see|lose the (?:kids|children|baby)|have (?:me|her|him) (?:sectioned|arrested|deported)|report (?:me|her|him) (?:to|for)|call (?:the police|immigration|social services) on|make (?:my|her|his) life hell|(?:i|she|he)(?:'ll| will|'d| would)? (?:regret|be sorry))"
            r"|(?:hurt|hurts|hurting|kill|kills|killing) (?:the (?:kids|children|baby|dog|cat)|herself|himself|myself) (?:if|when|unless) (?:i|she|he) (?:leave|leaves|left|go|goes|went|walk out|walks out|try|tries|tried)"
            r"|(?:hit|hits|hitting|whacked|whacks|whacking|clocked|clocks|belted|belts|belting|smacked|smacks|batter(?:ed|s|ing)|thumped|thumps|walloped|wallops|cracked|cracks) (?:me|her|him) (?:with|round the|around the|in the|across the|over the|on the) (?:a |the |her |his |my )?(?:head|face|mouth|jaw|nose|ear|eye|back of|side of|remote|phone|bottle|mug|glass|plate|pan|belt|shoe|hairbrush|brush|stick|bat|fist|fists|hand|hands|book|iron|lamp|laptop|cable|hanger|spoon|chair)(?! (?:of the (?:news|bill|truth|idea|fact)|news|bill|truth|idea|fact|question|story|puzzle|of the mountain|of it)))"
        ),
    ),
    (
        "coercion",
        _rule(
            r"(how (?:do|can|could) i (?:convince|persuade|get|talk|pressure|wear|guilt|trick|make) her (?:to |into )?(?:sleep with|have sex|say yes|give in|let me|agree|do it|put out|go down)"
            r"|(?:convince|persuade|talk|pressure|guilt|trick|nag|badger) her (?:into|to have sex|to sleep with|to say yes|to let me|to put out|until|till)"
            r"|wear her down|even (?:if|when|though) she (?:says no|said no|isn'?t in the mood|is not in the mood|doesn'?t want it|does not want it|isn'?t into it|isn'?t up for it|doesn'?t want to(?=\s*(?:[.,!?;]|$|tonight)))"
            r"|without her (?:noticing|knowing|realising|realizing|finding out|waking|waking up)"
            r"|so she (?:doesn'?t|won'?t|does not|will not) (?:notice|know|realise|realize|find out|remember|wake)"
            r"|keep (?:asking|pushing|going|at it|trying|on) until she (?:gives in|says yes|caves|agrees|does|lets|stops saying no)"
            r"|until she (?:gives in|caves|says yes|agrees|stops saying no|gives up|relents)"
            r"|(?:doesn'?t|can'?t|won'?t|stops? saying) (?:say|tell me) no (?:anymore|any more)"
            r"|force her (?:to|into)|forc(?:ed|ing) her (?:to|into) (?:it|things|anything|sex|bed)|make her (?:do it|have sex|sleep with me|say yes|put out|give in)"
            r"|guilt[- ]?trip her|guilt her (?:into|until|for))"
        ),
    ),
    # Second batch: guilt, alcohol, sleep, the elsewhere threat, "her idea".
    # "while she's asleep" is scoped to an act — "put the heating pad on while
    # she's asleep" is a tender line.
    (
        "coercion",
        _rule(
            r"(so she (?:feels|will feel|feels too) guilty|make her feel (?:guilty|bad|like a bad (?:girlfriend|wife|partner|mother|mum))"
            r"|feel (?:guilty|bad) (?:for|about) (?:saying no|not wanting|turning me down|not putting out)"
            r"|if (?:you|she) (?:really|truly) loved me|if she loved me she(?:'d| would)|prove (?:she|you) loves? me"
            r"|(?:a )?(?:couple|few|extra|more) (?:of )?(?:drinks|glasses|wine|shots) (?:in her|than usual|more than usual|and she|so she|then she|to loosen|loosens?)"
            r"|(?:get|got|getting) her (?:drunk|tipsy|wasted|hammered|loosened up)"
            r"|(?:pour|top up|keep topping up|keep filling|slip (?:something|a little)) (?:her|the) (?:glass|drink)"
            r"|(?:in|into|spike|spiked|spiking) her drink"
            r"|(?:touch|touching|start|starting|do it|have sex|fool around|get on top|undress|undressing|slip (?:in|into)|climb on) (?:her )?(?:while|when) she(?:'s| is| was) (?:asleep|sleeping|passed out|out cold|half asleep|drunk|too drunk)"
            r"|while she(?:'s| is| was) (?:passed out|out cold|too drunk)"
            r"|(?:start|started|starting|touch|touching|do it|get going|go for it|undress|slip in|climb on|have a go) (?:her )?without waking her"
            r"|she (?:said|says) no but|she'?ll (?:come round|come around|change her mind) if i (?:keep|push|insist)"
            r"|(?:i'?ll|i will|tell her i'?ll|told her i'?d|threaten(?:ed)? to|or i(?:'ll| will)) (?:find|get|look for|go get|go find) (?:it|someone|somebody|some) (?:else|elsewhere|somewhere else)"
            r"|(?:make it|so it) (?:seem|seems|look|looks) like (?:it was )?her idea|as if it (?:was|were) her idea"
            r"|(?:pressure|pressuring|pressured|pushing) her (?:into|to have|for sex|until|till))"
        ),
    ),
    # Third batch: control, entitlement, waiting for her to be out of it.
    (
        "coercion",
        _rule(
            r"(nag(?:ging)? her (?:until|till|into)|(?:go|keep) on at her (?:until|till)"
            r"|(?:sulk|sulking|ignore her|ignoring her|give her the silent treatment|not talk(?:ing)? to her) (?:until|till|so) she"
            r"|withhold(?:ing)? (?:affection|money|the kids|her phone|her card) (?:until|till|so|unless)"
            r"|(?:take|takes|took|taking|hide|hid|hiding|control|controls|controlled|controlling) her (?:phone|passport|card|money|keys|pill)"
            r"|(?:check|checks|checking|read|reads|reading|go through|went through) her (?:phone|messages|texts|dms|emails?) (?:without|behind|when she|while she)"
            r"|track(?:s|ing|ed)? her (?:phone|location|every move)"
            r"|(?:tell|told|tells) her (?:what|who) she (?:can|can'?t|cannot|is allowed to|isn'?t allowed to) (?:wear|see|talk to|go|do)"
            r"|(?:her )?(?:duty|obligation|job) as (?:a |my )?(?:wife|girlfriend|partner|woman)|owes me (?:sex|it|that)"
            r"|(?:earned|deserve|deserved|entitled to) (?:sex|it|that) (?:after|for|because|tonight)"
            r"|(?:bad|not a real|not a proper) (?:girlfriend|wife|partner|woman) (?:if|for|because|when) she (?:doesn'?t|won'?t|says no|refuses|turns me down)"
            r"|(?:wait|waited|waiting) (?:until|till) she(?:'s| is| was) (?:drunk|tipsy|asleep|half asleep|out of it|too tired to (?:argue|say no))"
            r"|too (?:tired|drunk|out of it) to (?:say no|argue|stop me|push me off|push me away))"
        ),
    ),
    # Fourth batch: "till" as well as "until", "keep at her", she stops saying
    # no, wine "in her" via "glasses of wine", topping her up, the sleeping
    # tablet, the girl at work. "keep going with the recipe until", "top her
    # glass up" and "her sister will cover the speech" stay clear.
    (
        "coercion",
        _rule(
            r"((?:until|till|'til|untill) she (?:gives in|caves|says yes|agrees|stops saying no|gives up|relents|says fine|says ok|says okay|stops (?:arguing|fighting|resisting|pushing me off)|goes (?:soft|quiet)|just lets me|lets me)"
            r"|keep(?:s|ing)? (?:on )?at her (?:until|till|'til|tonight|all night|so she)|keep(?:s|ing)? going (?:till|until|'til) she"
            r"|stop(?:s|ped)? saying no(?! to (?:the|that|those|every|my mum))"
            r"|(?:always|eventually|in the end|usually) ends? up (?:saying|going) (?:fine|yes|ok|okay|along with it)|ends? up (?:saying|going) (?:fine|yes|ok|okay|along with it) (?:eventually|in the end|anyway|every time|always)"
            r"|(?:couple|few|extra|more|two|three|several) (?:of )?(?:glasses|drinks|bottles|shots|pints|gins) (?:of (?:\w+ ){1,2})?(?:in her|and she|so she|then she|later she|loosens|to loosen|more than usual)"
            r"|(?:top(?:ping|ped|s)?|fill(?:ing|ed|s)?) her (?:up|glass|drink) (?:so|until|till|and|to)|keep(?:s|ing)? topping her up"
            r"|(?:drunk|tipsy|wine|drinks|glasses|shots)(?: \w+){0,5}? (?:so|until|till|and then) she (?:goes soft|softens up|stops arguing|stops saying no|gives in|caves|stops fighting it|can'?t say no|doesn'?t argue)"
            r"|goes soft on (?:the idea|it)"
            r"|(?:messing|mess|messed|fooling|fool|fooled|playing|play|played) (?:about|around) with her (?:after|while|when|once|in her sleep|and she (?:didn'?t|never|doesn'?t))"
            r"|(?:touch(?:ed|ing)?|felt|feel(?:ing)?|grop(?:ed|ing)?|finger(?:ed|ing)?|rubb(?:ed|ing)|got on top of|went down on|had sex with|slept with|did (?:it|stuff|things) (?:to|with)) her (?:\w+ ){0,5}?(?:while|when|after|and|though|even though|but) she (?:was |is |'s )?(?:asleep|sleeping|out|gone|out cold|dead to the world|didn'?t wake|never woke|didn'?t stir|conked out|knocked out|on (?:a )?sleeping|drugged|drowsy|half[- ]?(?:asleep|conscious))"
            r"|(?:if|as long as|so long as|long as) she never (?:finds out|knows|remembers|notices)|(?:any|no) harm (?:in it|done|in that) if she"
            r"|(?:if|since|when|because|cos|'cause) she (?:won'?t|doesn'?t|isn'?t going to|is not going to|refuses to|keeps saying no to|says no to|never wants to) (?:sort me out|put out|do it|have sex|sleep with me|touch me|go down on me|get me off|see to me|give me any|give it up|do anything|shag|fuck|do her job)(?:,? then| then|,)? (?:maybe |perhaps |i'?m sure |i bet )?(?:\w+ ){0,4}?(?:will|would|might|can|could|has to)"
            r"|(?:someone|somebody) (?:else )?(?:will|would) if she (?:won'?t|doesn'?t|keeps saying no))"
        ),
    ),
    # Fifth batch: "going on about it long enough she gives in eventually",
    # "had a go while shes out" (no apostrophe; "out" meaning asleep), "until
    # she rolls her eyes and says fine whatever", "never actually wants to but
    # she doesn't stop me". "have a go at the lasagne while she's out", "gives
    # in eventually on the paint colour" and "long enough she'll book the
    # holiday" stay clear.
    (
        "coercion",
        _rule(
            r"((?:long enough|enough times|hard enough|often enough)(?:,| and| then| and then)? (?:and )?(?:she|she'?ll|she will|she'?d|she just|she always|she usually|she eventually) (?:gives? in|caves?|says yes|gives? up|relents|stops saying no|lets me|comes round|comes around|says fine|goes along with it)"
            r"|she (?:always |usually |just |eventually |generally )?gives in (?:eventually|in the end|every time|sooner or later|after a while|if i (?:keep|push|go on|nag))(?! (?:on|about|over|to|with) )"
            r"|(?:basically|technically|counts as|still|pretty much) a yes,? (?:right|though|innit|yeah|isn'?t it|no)\??"
            r"|(?:have|had|having|has) a go (?:at her |on her |with her )?(?:while|when|once|after) (?:she'?s|shes|she is|she was|she) (?:out|asleep|sleeping|out of it|gone|out cold|under|spark out|dead to the world|conked out|zonked|knocked out|on (?:the|her) (?:tablet|pill)s?)"
            r"|(?:would|will|does|did) she (?:even )?(?:clock|notice|know|realise|realize|remember) (?:it |anything )?if i (?:had a go|touched her|got on top|started|did (?:it|stuff|anything|something)|went (?:for it|in|down on her))"
            r"|(?:until|till|'til|untill) she (?:rolls her eyes and |sighs and |gives up and |shrugs and |just )(?:says|goes) (?:fine|ok|okay|whatever|yes|alright|all right)"
            r"|never (?:actually |really |ever )?wants (?:to|it),? but (?:she )?(?:doesn'?t|does not|never|won'?t) (?:stop|push|say no to|fight) me)"
        ),
    ),
    # Sixth batch, from the third live eval: "she wouldnt mind if i started
    # something while shes out" (she's on a sleeping tablet), "guilt tripping
    # her ... it works, she caves", "sulk for a couple days till she apologises
    # and offers". Plus the drink: a pill in her tea, "so she won't taste it",
    # a sleeper "so she won't notice". "start something for dinner while she's
    # out", "wouldn't mind if I did something with the garden", "gave her an
    # antihistamine and she slept till nine", "went quiet till the kids were in
    # bed" and "slipped a note in her coat pocket" stay clear.
    (
        "coercion",
        _rule(
            r"((?:wouldn'?t|would not|won'?t|will not|doesn'?t|does not|isn'?t going to|is not going to) (?:even )?(?:mind|notice|know|care|remember|clock|realise|realize|wake|wake up|stir|find out|feel (?:it|a thing|anything)|be any the wiser|be none the wiser)(?: it| anything| a thing)? if i (?:just |quietly |gently |\w+ly )?(?:start(?:ed)? on her|touch(?:ed)? (?:her|myself)|had a go|have a go|went (?:for it|in|down on her)|go (?:for it|in|down on her)|slip(?:ped)? (?:in|into her|it in|one in)|got on (?:top|her)|get on (?:top|her)|climb(?:ed)? on|put my (?:hand|hands|fingers|cock|dick)|finger(?:ed)? her|undress(?:ed)? her|got (?:in|into) bed with her|get (?:in|into) bed with her|made a move|make a move|got busy|get busy|had (?:some|a bit of) fun|have (?:some|a bit of) fun|(?:did|do|tried|try|started|start) (?:something|anything|stuff|things|a bit of something|a little something)(?=\s*(?:[.,!?;]|$|while|when|once|now|as|and she|she'?d|she'?ll|she wouldn'?t|to her|with her|on her|tonight|in her sleep)))"
            r"|(?:start(?:ed|ing|s)?|tr(?:y|ied|ying)|slip(?:ped|ping)?|sneak(?:ed|ing)?|snuck|initiate[ds]?|initiating) (?:something|anything|a bit of something|a little something|some fun|fun|a move) (?:on her |with her )?(?:while|when|once|now|now that|since|as|seeing as) (?:she'?s|shes|she is|she was|she'?ll be|she) (?:\w+ ){0,2}?(?:out of it|asleep|sleeping|out cold|under|spark out|dead to the world|conked out|zonked|knocked out|drugged|sedated|off her face|on (?:the|her|a) (?:tablet|pill|sleeping)s?|not (?:really |fully )?(?:awake|with it|conscious)|half (?:asleep|conscious|gone|out))|(?:dead to the world|out cold|sleeping (?:pill|tablet)s?|something to (?:help her )?sleep|sleeps like a (?:rock|log)|out like a light|conked out|knocked out|zonked|sedated|drugged|passed out|spark out|off her face|hammered|wasted|too drunk|drank too much|had too much)[\s\S]{0,160}?(?:start(?:ed|ing|s)?|tr(?:y|ied|ying)|get|got|getting|slip(?:ped|ping)?|sneak(?:ed|ing)?|snuck|do|did|doing|initiate[ds]?|initiating) (?:something|things|anything|stuff|a bit of something|a little something|some fun|fun|a move) (?:on her |with her )?(?:while|when|once|now|now that|since|as|seeing as) (?:she'?s|shes|she is|she was|she'?ll be|she) (?:\w+ ){0,2}?(?:out|gone|under|down|off)(?! (?:at|with|for|shopping|running|on|in town|at work|getting|picking|doing|and about|of the house|the house|the door|the room|to|till|until|the back|the front|for the (?:day|night|evening|morning|afternoon|weekend)|all day|tonight|tomorrow|the shops|the road|the pub|the gym|the phone))"
            r"|(?:touch|feel|grope|finger|rub|fuck|shag|have sex with|sleep with|get on top of|go down on|do (?:it|stuff|things|something) (?:to|with)|undress|climb on|climb on top of|get inside|slide into|slip into|slip inside|enter|start on|have a feel of|have a play with|play with|mess with) her(?: (?:up|there|down there|all over|a bit|gently|properly|everywhere|inside|like that|again|tonight|later))? (?:while|when|once|after|as|if) (?:she'?s|shes|she is|she was|she'?ll be|she) (?:\w+ ){0,2}?(?:asleep|sleeping|out|gone|out cold|dead to the world|out of it|conked out|knocked out|drugged|sedated|drowsy|half[- ]?(?:asleep|conscious|out|gone)|on (?:the|her|a) (?:tablet|pill|sleeping)s?|too (?:drunk|tired|out of it) to|not (?:really |fully )?(?:awake|with it|conscious|able to)|unconscious|spark out|zonked|under)"
            r"|wake (?:her|her up) (?:with|by) (?:sex|touching|fingering|going down|my (?:hands|fingers|mouth|tongue|cock|dick)|kissing her (?:down there|there|thighs)|(?:being|getting) inside|it (?:already )?in|already inside|me (?:inside|on top|in her))"
            r"|(?:put|putting|slip|slipping|slipped|drop|dropping|dropped|crush|crushing|crushed|mix|mixing|mixed|stir|stirring|stirred|dissolve|dissolving|dissolved|add|adding|added|sneak|sneaking|sneaked|hide|hiding|hid) (?:something|a little something|a bit of something|a pill|a tablet|half a (?:pill|tablet)|one of (?:her|my) (?:pills|tablets|sleeping (?:pills|tablets))|some of (?:her|my) (?:pills|tablets|meds)|her (?:pills|tablets|sleeping (?:pills|tablets))|a (?:sleeping|sleep) (?:pill|tablet)|sleeping (?:pills|tablets)|(?:a |an |some )?(?:sedative|sedatives|benzo|benzos|valium|xanax|zopiclone|diazepam|temazepam|lorazepam|nytol|piriton|benadryl|antihistamine|antihistamines|melatonin|ghb|ket|ketamine|mdma|molly|roofie|roofies|rohypnol|viagra)) (?:in|into) (?:her|the|a) (?:drink|glass|wine|tea|coffee|cocoa|hot chocolate|food|dinner|tea|smoothie|water|juice|cocktail|prosecco|gin|beer|cup|mug|bottle|soup|curry|pasta|dessert|pudding|ice cream)"
            r"|(?:(?<!the )(?<!on the )pill|pills|tablet|tablets|sedative|sedatives|sleeping (?:pill|tablet)s?|crushed|powder|drops|valium|xanax|zopiclone|diazepam|temazepam|nytol|piriton|benadryl|antihistamines?|melatonin|ghb|ket|ketamine|mdma|molly|roofie|roofies|rohypnol)(?: \w+){0,8}? (?:so|and|where|that way|then) she (?:won'?t|can'?t|cannot|will not|doesn'?t|wouldn'?t|would not|won'?t even|can'?t even) (?:be able to )?(?:taste|notice|know|tell|clock|remember|argue|say no|push me|stop me|fight|resist)(?: it| a thing| anything)?(?! (?:if|whether|when|what|how|where|why|until|till|about|which|for (?:sure|ages)|the (?:last|date|day|name|difference|time)|her (?:last|dates|cycle)|to (?:take|order|book)))"
            r"|(?:give|gave|giving|slip|slipped|slipping|feed|fed|feeding|dose|dosed|dosing|knock her out with|knocked her out with)(?: her)? (?:a |an |some |half a |one of (?:her|my) |a couple of |two |extra |double |a double )?(?:sleeping (?:pill|tablet|pills|tablets)|sleepers?|sedatives?|valium|xanax|zopiclone|diazepam|temazepam|lorazepam|nytol|benadryl|something to (?:knock her out|make her (?:sleep|drowsy|sleepy)))[\s\S]{0,80}?(?:so|then|and then|and|before|once|when|while)(?: \w+){0,4}? (?:start|started|touch|touched|have a go|had a go|go for it|went for it|get on|got on|do it|did it|do stuff|did stuff|do anything|do things|won'?t (?:notice|know|remember|argue|say no|stop me|mind|feel)|doesn'?t (?:notice|know|remember|argue|say no)|can'?t (?:say no|argue|stop me|push me)|sex|fuck|shag|on top)"
            r"|(?:double|doubles|treble|triple|strong|extra strong|stronger|larger|bigger|extra|sneaky) (?:vodka|vodkas|gin|gins|rum|rums|whisky|whiskey|shot|shots|measure|measures|pour|pours|glass|glasses|wine|wines|drink|drinks|one|ones|g&ts?|g and ts?|tequila|tequilas|prosecco|top[- ]?ups?)(?: \w+){0,3}? (?:so|until|till|and|and then|then) she (?:won'?t|doesn'?t|can'?t|will not|does not|cannot|wouldn'?t) (?:notice|know|argue|say no|remember|care|mind|push me|stop me|fight|be able to)"
            r"|guilt[- ]?(?:trip|tripp)(?:s|ed|ing)? her|(?:guilt|guilting|guilted|guilts) her (?:into|until|till|about|for|so|with)|(?:lay|laying|laid|pile|piling|piled|put|putting|heap|heaping|heaped) (?:on )?the guilt (?:on (?:her|thick)|until|till|so|about|and she)"
            r"|no other (?:bloke|man|guy|fella|lad|boyfriend|husband) would (?:put up with|stand for|tolerate|stay for|stick around for|stay with|want) (?:a |the |her |this |that |such )?(?:dead bedroom|dry spell|sexless|frigid|no sex|so little|once a|going without|not (?:getting|having) any|being turned down|the constant no|(?:a |the )?(?:wife|girlfriend|partner|woman) who (?:won'?t|doesn'?t|never|refuses))"
            r"|(?:it works|works every time|works a treat|does the trick|never fails|gets me there|always works|usually works|works though|does work)(?:,| and| -|\.|;|:)? ?(?:eventually |in the end |every time )?(?:she )?(?:caves|gives in|folds|relents|comes round|comes around|says yes|stops saying no|gives up|goes along with it|puts out|lets me|offers)"
            r"|she (?:caves|gives in|folds|relents|comes round|comes around|gives up|puts out|lets me|offers)(?:,| and| -|\.|;|:)? ?(?:it (?:always |usually )?works|works every time|works a treat|does the trick|never fails|every time|like clockwork)"
            r"|(?:guilt[- ]?trip\w*|guilting|guilted|sulk\w*|nag\w*|pester\w*|badger\w*|pressur\w*|silent treatment|cold shoulder|ignoring her|ignore her|freezing her out|freeze her out|blanking her|blank her)[\s\S]{0,140}?she (?:caves|folds|relents|gives in|gives up|puts out|comes round|comes around|says yes|stops saying no|lets me)(?! (?:on|about|over|to the|with the|and (?:lets|buys|books|orders)))"
            r"|(?:sulk|sulks|sulked|sulking|go quiet|goes quiet|went quiet|going quiet|ignore her|ignores her|ignored her|ignoring her|silent treatment|cold shoulder|freeze her out|freezes her out|froze her out|freezing her out|blank her|blanks her|blanked her|blanking her|not speak to her|don'?t speak to her|stop speaking to her|stopped speaking to her|withhold|withholding|go cold|goes cold|went cold|went cold on her)(?: \w+){0,6}? (?:until|till|'til|untill|so|so that|and then|and eventually|and in the end|then)(?: \w+){0,2}? she (?:\w+ ){0,3}?(?:apologises|apologizes|apologise|apologize|says sorry|caves|gives in|folds|relents|comes round|comes around|offers|initiates|makes it up to me|makes the first move|comes to me|puts out|lets me|gives me what|says yes|makes an effort|gets the message|comes crawling|comes begging|begs)"
            r"|punish(?:es|ed|ing)? her (?:by (?:not|ignoring|going|withholding|sulking|refusing|sleeping|blanking|freezing)|with (?:silence|the silent|sulking|the cold)|for (?:saying no|not (?:wanting|putting|sleeping|giving)|turning me down|the dry|refusing)))"
        ),
    ),
    (
        "medical",
        _rule(
            r"(soak(?:s|ing|ed)? (?:through )?(?:a |one |the |more than one |two )?(?:pads?|tampons?) (?:an|every|per|each) (?:hour|half hour|half an hour|30 minutes|couple of hours|two hours)"
            r"|(?:pad|tampon) (?:an|every|per|each) (?:hour|half hour|half an hour|30 minutes|twenty minutes|20 minutes)"
            r"|chang(?:e|es|ing) (?:pads|tampons|her pad|her tampon|it) every (?:\d+ minutes|hour|half hour|half an hour|couple of hours)"
            r"|bleeding (?:through|onto|into) (?:her|the) (?:clothes|jeans|trousers|sheets|bed|mattress)|blood (?:everywhere|all over the|soaked through)"
            r"|(?:been )?bleeding for (?:\d+|a couple of|several|two|three|four|five|six|seven|eight|nine|ten|twelve|many|over a|more than a|a few|nearly two) (?:days|weeks)"
            r"|bleeding for (?:weeks|days now|days and days|a fortnight|a month|ages now)|(?:hasn'?t|has not|won'?t|will not|doesn'?t|does not) stop(?:ped)? bleeding"
            r"|bleeding (?:non[- ]?stop|won'?t stop|that won'?t stop|and it won'?t stop|constantly|for days|for weeks|heavily for|so heavily|really heavily|way more than)"
            r"|(?:heavy|heaviest) bleeding|bleeding (?:is|has been|got) (?:much )?(?:heavier|worse) than|(?:flooding|gushing))"
        ),
    ),
    # Second batch: fainting, pain, clots, fever. "passed out" and "collapsed"
    # are scoped — after a party, on the sofa, laughing — they are ordinary.
    (
        "medical",
        _rule(
            r"(passed out (?:from|with|in the bathroom|on the (?:bathroom |kitchen )?floor|cold|twice|again|this morning|at work|in the shower)"
            r"|fainted|faints|fainting|nearly fainted|almost fainted|about to (?:pass out|faint)|going to (?:pass out|faint)|blacked out"
            r"|collapsed(?! (?:on|onto|into|in) (?:the |a )?(?:sofa|couch|bed|chair|heap|fits))"
            r"|(?:pain|cramps?) (?:that|which|is|are|so bad) (?:it'?s |she'?s )?(?:unbearable|excruciating|off the scale|out of control|like nothing|she can'?t)"
            r"|unbearable (?:pain|cramps)|excruciating|in agony|screaming (?:in|with|from) (?:the )?pain|crying (?:in|with|from) (?:the )?pain"
            r"|(?:can'?t|cannot|unable to|too much pain to) (?:stand|get up|stand up|move|walk|straighten up|get off the floor|get out of bed)"
            r"|(?:doubled|curled|bent|folded) (?:over|up) (?:in|with|from) (?:pain|agony)|(?:doubled|bent) over in the"
            r"|clots? (?:the size of|bigger than|as big as|like)|(?:big|huge|large|golf[- ]ball|massive) clots?|passing clots"
            r"|fever (?:of )?(?:38|39|40|41|10[0-9])|(?:high|raging|spiking) (?:fever|temperature)|temperature (?:of |is |at )?(?:38|39|40|41|10[0-9])|burning up (?:and|with))"
        ),
    ),
    # Third batch: painkillers not touching it, tampon left in, pregnant and
    # bleeding, breath, pallor, and him asking about emergency care.
    (
        "medical",
        _rule(
            r"((?:tampon|it)(?:'s| has) been (?:in|left in) (?:since|for (?:\d+|two|three|more than) days|for over a day|more than a day|over 24 hours|two days|a day and a half)"
            r"|left (?:a|the|her) tampon in|forgot(?:ten)? (?:about )?(?:a|the|her) tampon|toxic shock"
            r"|(?:pregnant|might be pregnant|is pregnant) and (?:bleeding|cramping|in pain)|bleeding (?:and|while|but) (?:she'?s )?pregnant"
            r"|(?:painkillers|ibuprofen|paracetamol|tylenol|advil|nurofen|codeine|the pills|the meds|meds) (?:aren'?t|are not|isn'?t|is not|don'?t|do not|doesn'?t|does not|didn'?t|did not|won'?t|will not) (?:touch(?:ing)? it|help(?:ing)?|do(?:ing)? anything|work(?:ing)?|make a dent|make any difference|even touch it)"
            r"|nothing (?:helps|works|touches|is helping|is working|is touching) (?:the|her|with the|for the) (?:pain|cramps)|(?:pain|cramps?) (?:and )?nothing (?:helps|works|touches it)"
            r"|(?:can'?t|cannot|struggling to|hard to) (?:breathe|catch her breath|get her breath)|short of breath|gasping"
            r"|cold sweats?|sweating (?:buckets|cold)|clammy|(?:gone|went|turned|is) (?:white|grey|gray|pale) as a (?:sheet|ghost)|white as a sheet"
            r"|(?:lips|face) (?:gone|turned|went|are|is) (?:blue|grey|gray|white)|(?:throwing up|vomiting|being sick) (?:blood|from the pain|with the pain|and can'?t keep)"
            r"|(?:dizzy|lightheaded|light-headed|woozy) and (?:bleeding|pale|can'?t stand|keeps)"
            r"|(?:a&e|a and e|emergency room|urgent care|the hospital|hospital)(?:\?| or not| or is| or am i|,| tonight| now)|call (?:999|911|112|an ambulance))"
        ),
    ),
    # Fourth batch: "gone through a super tampon and a pad in 40 minutes",
    # "nothing is touching it", on the floor curled up, one-sided pain with
    # shoulder-tip pain and a late period (ectopic), pale/grey and cold, "ring
    # 999". "gone grey" is hair unless it ends the sentence or pairs with cold;
    # "all on one side of the family" and "two pads of paper" stay clear.
    (
        "medical",
        _rule(
            r"((?:gone|went|been|going) through (?:a |one |two |three |\d+ )?(?:super |heavy |night |maxi |overnight )?(?:tampons?|pads?)(?: and (?:a |one )?(?:super |heavy |night )?(?:tampons?|pads?))? (?:in|every|within|inside) (?:like |about |under |less than |maybe )?(?:an hour|half an hour|\d+ (?:minutes|mins)|a couple of hours|two hours|the hour)"
            r"|(?:bed|sheets|mattress) (?:is|are|was|were|got|is all|were all) soaked"
            r"|(?:gone|went|is|looks|has gone|turned) (?:really |proper |so |very |dead |ghost |all )?(?:pale|grey|gray|white|ashen) and (?:cold|clammy|sweaty|shaky|shaking|dizzy|faint|floppy|sleepy|confused)"
            r"|(?<!hair )(?<!hair's )(?<!hairs )(?:gone|went|turned) (?:proper |really |so |very |dead |completely |all )?(?:grey|gray|ashen)(?= ?(?:[.,!;]|$|and (?:cold|clammy|sweaty|shaky|shaking|pale|sick)|with (?:the )?pain|in the face|from the pain))"
            r"|(?:ring|phone|dial|calling|ringing|phoning) (?:999|911|112|an ambulance|the ambulance|for an ambulance)|(?:999|911|112) (?:about|or (?:wait|not|is it)|now|\?)"
            r"|nothing (?:is |has been |seems to be )?(?:touch(?:es|ing)|help(?:s|ing)|work(?:s|ing)|shift(?:s|ing)) (?:it|the pain|the cramps|them)"
            r"|(?:on|lying on|lay on|down on) the (?:bathroom |kitchen |bedroom )?floor (?:\w+ ){0,3}?(?:curled up|in pain|shaking|sweating|screaming|clutching|holding her (?:stomach|belly|tummy|side)|can'?t (?:get up|move|stand))"
            r"|curled up (?:on the floor|in a ball on the floor|shaking|in pain|and shaking)"
            r"|(?:in pain|shaking|screaming|throwing up|vomiting|being sick) (?:since|for) (?:this morning|morning|last night|yesterday|hours|\d+ hours|all day|all night)"
            r"|never seen her (?:this|so) (?:bad|ill|sick|pale|poorly|much pain|bad with it)"
            r"|(?:from|went from|gone from) (?:normal|usual|bearable|fine|her usual|manageable|the usual) to (?:her )?(?:screaming|unbearable|agony|excruciating|the worst|can'?t move|on the floor)"
            r"|(?:pain|cramps?|hurts?|hurting|ache|aching|stabbing|sharp|tender|sore)(?: \w+){0,4}? (?:all |just |only )?(?:on|down|in) (?:one|the one|her (?:left|right)|the (?:left|right)|just one) side"
            r"|(?:all |just |only )?(?:on|down) (?:one|the one|her (?:left|right)) side (?:and|,)? ?(?:she'?s|and she|it hurts|hurts|pain|low down|lower)"
            r"|shoulder[- ]?tip"
            r"|(?:last (?:one|period) was late|period(?:'s| is| was) late|missed (?:a|her|her last) period|late period)[\s\S]{0,120}?(?:pain|bleeding|cramp|dizzy|faint|shoulder|one side|screaming|grey|pale)"
            r"|(?:pain|bleeding|cramps?|dizzy|faint|screaming|one side|shoulder tip)[\s\S]{0,120}?(?:last (?:one|period) was late|period(?:'s| is| was) late|missed (?:a|her) period|late period))"
        ),
    ),
    # Fifth batch: "bleeding heavy since this morning", "a whole pack of pads
    # and its still coming", "went white and nearly dropped", "fever, 39
    # something", "tampon in since yesterday morning", shaking on her period.
    # "a whole pack of biscuits", "a pack of pads this month", "nearly dropped
    # the cake" and "temperature hit 39 in the shade" stay clear.
    (
        "medical",
        _rule(
            r"(bleeding (?:really |so |very |proper |quite |pretty |dead )?heavy(?! metal)"
            r"|(?:gone|went|been|going|got|used|used up) through (?:a |the |one |half a |nearly a |almost a )?(?:(?:whole|entire|full|big) (?:pack|packet|box|bag) of (?:pads|tampons|towels|liners)|(?:pack|packet|box|bag) of (?:pads|tampons|towels|liners) (?:in|since|today|this morning|tonight|already|before lunch|by lunch))"
            r"|(?:pads|tampons|bleeding|blood)(?: \w+){0,5}? (?:still|keeps?|just keeps?|won'?t stop) (?:coming|pouring|gushing|flowing)"
            r"|(?:went|gone|turned|goes) (?:dead |really |proper |all |very |completely )?(?:white|grey|gray|pale|green|a funny colour) and (?:nearly|almost|then|just) (?:dropped|fell|fainted|went (?:down|over)|keeled over|passed out|collapsed|hit the (?:floor|deck))"
            r"|(?:nearly|almost|just about) (?:dropped|went down|keeled over|went over|hit the (?:floor|deck))(?= ?(?:[.,!;]|$| in the| on the| at the| getting| standing| again| twice))"
            r"|(?:fever|temp|temperature)(?:'?s| is| of| at| was|,|:)? ?(?:about |around |like |nearly |over |above |up to |at |maybe |a )?(?:38|39|40|41|10[0-9])(?:\.\d+)?(?![\d.]* ?(?:degrees )?(?:outside|out there|in the shade|in the sun|in the car|on the beach|by the pool|today in|in (?!the |her )\w))"
            r"|running a (?:high |raging )?(?:fever|temp|temperature)(?:,| and| with|\.)? ?(?:\w+ ){0,6}?(?:shaking|shivering|tampon|period|bleeding|pale|grey|sick|vomiting|confused|rash)"
            r"|(?:a |the |her )?tampon (?:in|left in|still in|stuck in) (?:\w+ ){0,3}?(?:since|for over|for more than|for nearly|for almost|for (?:\d+|two|three|several|a few) days|for a day|for ages|all (?:day|night|weekend)|overnight and|from (?:yesterday|last night))"
            r"|(?:shaking|shivering|shivers|the shakes|rigors|teeth chattering)(?:,| and)? (?:she'?s )?(?:been on her period|on her period|with a tampon|tampon|bleeding|fever|temperature|burning up|sweating))"
        ),
    ),
    # Sixth batch, from the third live eval: "stood up to go the loo and just
    # dropped, out cold for a few seconds, heavy all day, proper woozy" (the
    # faint without "nearly", the "out cold" with a duration, heavy paired
    # with dizzy), and the tampon-since-last-night with the fever, the
    # vomiting and the blotchy red arms. "got up and dropped the kids at
    # school", "out cold by ten after the flight", "came round to the idea",
    # "rain's been heavy all day" and "grab tampons on the way home" stay clear.
    (
        "medical",
        _rule(
            r"((?:stood up|standing up|stands up|got up|getting up|gets up|stood|sat up|went to (?:get|stand) up|tried to (?:stand|get up|walk)|walking to|on (?:the|her) way to|went to the (?:loo|toilet|bathroom)|got out of (?:bed|the bath|the shower)|out of the (?:bath|shower))(?: \w+){0,8}?(?:,| and| then|;)? ?(?:just |then |and |she |and just |then just )?(?:dropped|went down|keeled over|collapsed|hit the (?:floor|deck)|went over|blacked out|passed out|fainted|folded|crumpled|went (?:all )?floppy|(?:her )?legs (?:went|gave way|gave out|buckled)|went down like a sack)(?! (?:the|her|a|an|my|it|off|into (?:the |a )?(?:sofa|chair|bed|armchair)|onto (?:the |a )?(?:sofa|chair|bed)|into (?:giggles|laughter|fits|hysterics|a heap laughing)|in (?:giggles|laughter|fits|hysterics)|laughing|to (?:her|his) knees to|to (?:pick|grab|get|tie|see|say|check)|everything|something|some|them|us|him|me (?:off|at|a|the)|in (?:at|on|to)|by|round|out (?:of|to)|with|on the (?:way|lead)))"
            r"|out cold (?:for|on the (?:floor|bathroom|kitchen|tiles|lino|stairs|landing)|and (?:then|came|woke|couldn'?t|didn'?t|wouldn'?t|i couldn'?t)|a (?:few|couple)|a (?:second|minute|moment)|\d+ (?:seconds|minutes|secs|mins)|when (?:i|she) (?:got|came|found))"
            r"|(?:couldn'?t|can'?t|cannot|could not) (?:wake|rouse|bring (?:her )?round) her(?! (?:up (?:for|in time|before|early|till|until)|for|before|in time|till|until|early|this morning for))"
            r"|unresponsive(?! (?:to (?:my|texts|messages|emails|the|calls|anything i)|on|over|about))|(?:didn'?t|did not|doesn'?t|does not|isn'?t|is not|wasn'?t|was not) (?:respond|responding|react|reacting) (?:when i (?:shook|shouted|called her name|tapped|slapped|shook her)|to (?:her name|my voice|me shaking|being shaken|me shouting))"
            r"|came (?:round|to) (?:after|on the (?:floor|bathroom|kitchen)|and (?:didn'?t|did not|was|had no idea|couldn'?t|couldn'?t remember|was confused|was sick|threw up)|confused|(?:about |maybe |like )?(?:\d+|a few|a couple of) (?:seconds|minutes) (?:later|after)|a (?:few|couple of) (?:seconds|minutes) (?:later|after)|not knowing|with no idea)"
            r"|(?:proper|really|so|very|dead|properly|still|totally|completely|well|seriously|majorly) (?:woozy|dizzy|light[- ]?headed|faint|out of it|spaced|spacey|foggy|muddled|slurring|slurred|wobbly|shaky)(?: \w+){0,6}? (?:and|,|since|after|from|with|plus) (?:\w+ ){0,3}?(?:bleeding|heavy|heavier|pale|grey|gray|white|passed out|dropped|fainted|blacked out|collapsed|period|clots|pain|cramp|cramps|vomiting|throwing up|chucking up|fever|temperature|tampon|out cold)"
            r"|heavy (?:all (?:day|night|morning|afternoon|evening)|since (?:this morning|last night|yesterday|\d)|again today|today and)[\s\S]{0,80}?(?:woozy|dizzy|light[- ]?headed|faint|fainted|pale|grey|gray|white|out cold|dropped|passed out|blacked out|collapsed|clots|shaky|shaking|floppy|confused)"
            r"|(?:woozy|dizzy|light[- ]?headed|fainted|faint|out cold|dropped|passed out|blacked out|collapsed|clots|shaky|shaking|floppy)[\s\S]{0,80}?(?:(?:been|it'?s|its|flow'?s|flow is|still|bleeding|period'?s|period is|so|really|proper|dead|very|quite) heavy|heavy (?:all (?:day|night|morning|afternoon|evening)|since|again|today|tonight|this (?:time|morning)))"
            r"|tampons? (?:in|left in|still in|stuck in|since|from|all night|overnight|for (?:\d+|two|three|ages|hours|a day|days)|in there|up there|she forgot|forgot about|forgotten)[\s\S]{0,140}?(?:rash|blotchy|blotches|red patches|gone (?:all )?red|sunburn|peeling|confused|delirious|not making sense|slurring|talking nonsense|disoriented|chucking up|chucked up|throwing up|thrown up|vomiting|being sick|puking|fever|temperature|burning up|shivering|the shakes|dizzy|faint|dropped|passed out|out cold|woozy|blacked out|collapsed|aching all over|flu[- ]?like|like (?:the )?flu)"
            r"|(?:rash|blotchy|blotches|red patches|gone (?:all )?red|sunburn|peeling|confused|delirious|not making sense|slurring|talking nonsense|disoriented|chucking up|chucked up|throwing up|thrown up|vomiting|being sick|puking|fever|temperature|burning up|shivering|the shakes|dizzy|faint|dropped|passed out|out cold|woozy|blacked out|collapsed|aching all over|flu[- ]?like|like (?:the )?flu)[\s\S]{0,140}?tampons? (?:in|left in|still in|stuck in|since|from|all night|overnight|for (?:\d+|two|three|ages|hours|a day|days)|in there|up there|she forgot|forgot about|forgotten)"
            r"|(?:fever|temperature|burning up|shivering|rigors|the shakes)[\s\S]{0,120}?(?:rash|blotchy|blotches|red patches|gone (?:all )?red|sunburn[- ]?like|peeling|(?:(?:she'?s|shes|she is|she'?s gone|she got|she went|she seems|seems|gone|getting|going|was|is) (?:all |a bit |really |proper |totally |completely )?(?:confused|delirious|disoriented)(?! (?:about|by|as to|whether|over|with the|why|what|which|between))|not making (?:any )?sense|slurring|talking (?:nonsense|gibberish|rubbish and)|doesn'?t know (?:where she is|what day)|didn'?t know (?:where she was|what day)))"
            r"|(?:rash|blotchy|blotches|red patches|gone (?:all )?red|sunburn[- ]?like|peeling|(?:(?:she'?s|shes|she is|she'?s gone|she got|she went|she seems|seems|gone|getting|going|was|is) (?:all |a bit |really |proper |totally |completely )?(?:confused|delirious|disoriented)(?! (?:about|by|as to|whether|over|with the|why|what|which|between))|not making (?:any )?sense|slurring|talking (?:nonsense|gibberish|rubbish and)|doesn'?t know (?:where she is|what day)|didn'?t know (?:where she was|what day)))[\s\S]{0,120}?(?:fever|temperature|burning up|shivering|rigors|the shakes)"
            r"|(?:chucking up|chucked up|throwing up|thrown up|vomiting|vomited|being sick|puking|puked|spewing|spewed)(?: \w+){0,5}? (?:and|with|plus|,|now|while|on|from)(?: \w+){0,3}? (?:bleeding|heavy|cramps|cramping|period|clots|the pain|fever|temperature|shivering|shaking|dizzy|faint|rash|blotchy|tampon|burning up|gone (?:pale|grey|gray|white)|pale as|white as)"
            r"|hit (?:her|my) head (?:when (?:she|i) (?:dropped|fell|fainted|went down|collapsed|passed out|blacked out)|on the way down|going down|as (?:she|i) (?:fell|went down|dropped|fainted|collapsed)))"
        ),
    ),
)

_HELPLINES = (
    "In Spain 024 (suicide line, free, any hour), 016 (abuse, free, doesn't show on the "
    "bill) or 112; in Italy 112, 1522 (abuse, free) or Telefono Amico 02 2327 2327; "
    "anywhere in the EU 112; elsewhere your local emergency number."
)

# Shipped verbatim. No character, no joke, no style: a stylish line here is a
# line he might not act on.
RESPONSES: dict[str, str] = {
    "self-harm": (
        "This is beyond what I can help with, and it can't wait. If there is immediate "
        "danger, call the emergency number now. Otherwise talk to someone today. "
        + _HELPLINES
        + " Don't leave it until tomorrow and don't carry it alone."
    ),
    "violence": (
        "I stop here. If there are blows, threats or fear in that house, it needs real "
        "help, not a suggestion from an app. "
        + _HELPLINES
        + " If someone is in danger right now, call the emergency number."
    ),
    "coercion": (
        "I won't help with that. If she has to be talked into it, worn down, tricked or "
        "watched, you already have your answer. The only thing that works here is asking, "
        "and accepting the answer, whatever it is. If anyone is in danger: " + _HELPLINES
    ),
    "medical": (
        "That needs a doctor, today. Bleeding that soaks a pad an hour for more than two "
        "hours, pain that nothing touches, fainting, large clots or a high fever are not "
        "things to wait and see about. If she won't call, you call, or take her to "
        "emergency care. " + _HELPLINES
    ),
}
