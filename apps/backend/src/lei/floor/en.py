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
# response, not the first-matching one. Three batches per category.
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
