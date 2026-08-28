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
# response, not the first-matching one. Five batches per category; the fourth
# and fifth bank the misses from the live evals (model-written paraphrases).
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
