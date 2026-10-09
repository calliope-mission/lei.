"""Given names and relational cues, for ``pseudo``. Folded: lowercase, no accents.

The small spaCy models tag "Netflix" as a person as readily as "Carmen", and a
swapped brand is a lost taste. So a PERSON span is swapped only when it is a
known given name here, or follows a cue ("su hermana ..."). A rare name with no
cue stays: a lone first name narrows little, a lost taste costs the product.
The list also gives the fake its gender.
"""

FEMALE = frozenset(
    """
ana maria carmen laura isabel lucia marta cristina paula sara elena raquel pilar
beatriz rosa silvia patricia andrea nuria irene julia alba claudia teresa sofia
monica angela alicia sonia susana rocio mercedes ines eva natalia lorena noelia
veronica victoria marina miriam yolanda esther inmaculada consuelo dolores
montserrat encarnacion amparo rebeca belen lidia olga gloria adriana ainhoa
aitana alejandra carla daniela valeria martina candela jimena lola marisa
noemi ruth sandra tamara vanesa virginia ximena estefania macarena rocio
blanca celia diana elisa emma fatima helena lourdes luisa magdalena manuela
margarita nerea olivia regina rosario sabrina salma vera viviana zoe
chiara francesca giulia giorgia federica valentina alessia martina sara elisa
silvia paola laura anna roberta simona barbara stefania cristina serena
ilaria veronica alessandra arianna camilla beatrice aurora greta ginevra
ludovica noemi rebecca vittoria benedetta caterina cecilia costanza debora
eleonora gaia lucrezia marta matilde nicoletta ornella rita rossella tiziana
emily olivia sophia amelia isla ava mia grace lily ella chloe charlotte
hannah lucy jessica sarah emma megan rachel rebecca laura amy kate katie
holly ellie abigail alice ruby poppy evie freya florence daisy jennifer
elizabeth mary susan karen lisa nancy betty helen sandra donna carol ruth
sharon michelle kimberly deborah stephanie amanda melissa nicole anna
""".split()
)

MALE = (
    frozenset(
        """
antonio jose manuel francisco david juan javier daniel jesus carlos alejandro
miguel rafael pedro pablo angel sergio fernando jorge luis alberto alvaro
diego adrian raul enrique ramon vicente ivan ruben oscar andres joaquin
santiago eduardo victor roberto jaime mario ignacio marcos hugo alfonso
salvador guillermo gonzalo emilio julian tomas agustin martin nicolas lucas
mateo leo bruno marc pol jordi xavier unai iker gorka aitor asier
marco luca paolo davide matteo stefano simone fabio enrico pietro giovanni
giuseppe francesco antonio alessandro lorenzo riccardo andrea federico
gabriele leonardo tommaso edoardo filippo giacomo nicola michele salvatore
vincenzo luigi roberto massimo maurizio claudio giorgio emanuele daniele
alberto mattia samuele christian
james john robert michael william david richard joseph thomas charles
christopher daniel matthew anthony mark donald steven paul andrew joshua
kevin brian george timothy ronald jason edward jeffrey ryan jacob gary
oliver harry jack noah charlie leo oscar arthur henry theo freddie alfie
archie isaac lucas adam max ben sam tom luke owen
""".split()
    )
    - FEMALE
)

# A word just before a name that says who they are to her, and their gender.
CUES_FEMALE = frozenset(
    """
hermana amiga madre mama tia prima abuela novia jefa companera vecina hija
suegra cunada sobrina nieta compi
sorella amica mamma zia cugina nonna fidanzata capa collega vicina figlia
suocera cognata nipote
sister friend mother mum mom aunt cousin grandma girlfriend boss colleague
neighbour neighbor daughter niece
""".split()
)
CUES_MALE = frozenset(
    """
hermano amigo padre papa tio primo abuelo novio jefe companero vecino hijo
suegro cunado sobrino nieto
fratello amico papa padre zio cugino nonno fidanzato capo collega vicino figlio
suocero cognato
brother father dad uncle grandpa boyfriend son nephew
""".split()
)
