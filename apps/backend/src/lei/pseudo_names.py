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

# Quasi-identifiers: each is profile, all four together can point to one woman
# in a small town. Single words, singular, folded. Colour words (negra, black)
# and words with a common second meaning (polish, cook, officer) are left out.
# ponytail: word lists, not NER; a phrase ("testigo de Jehová") or a place
# ("va a la mezquita") is missed. Grow the lists when a probe shows a gap.
NATIONALITY = frozenset(
    """
espanola espanol colombiana colombiano venezolana venezolano peruana peruano
ecuatoriana ecuatoriano argentina argentino mexicana mexicano cubana cubano
dominicana dominicano boliviana boliviano chilena chileno uruguaya uruguayo
paraguaya paraguayo hondurena hondureno marroqui argelina argelino rumana rumano
bulgara bulgaro ucraniana ucraniano rusa ruso china chino filipina filipino
francesa frances alemana aleman italiana italiano portuguesa portugues inglesa
ingles britanica britanico irlandesa irlandes estadounidense americana americano
brasilena brasileno senegalesa senegales nigeriana nigeriano polaca polaco
griega griego turca turco pakistani
spagnola spagnolo francese tedesca tedesco inglese rumena rumeno albanese
marocchina marocchino cinese ucraina ucraino russa russo polacca polacco
filippina filippino brasiliana brasiliano peruviana peruviano tunisina tunisino
egiziana egiziano senegalese greca greco portoghese
spanish italian french german english british irish scottish welsh american
canadian mexican colombian venezuelan brazilian argentinian argentine peruvian
chinese japanese korean indian bangladeshi nigerian ghanaian romanian
bulgarian ukrainian russian turkish greek portuguese moroccan algerian egyptian
australian jamaican
""".split()
)
ETHNICITY = frozenset(
    """
gitana gitano romani afrodescendiente afroamericana afroamericano mestiza mestizo
mulata mulato indigena arabe bereber latina latino asiatica asiatico
rom zingara zingaro sinti mulatta mulatto meticcia meticcio araba arabo berbera
gypsy hispanic latinx asian arab berber indigenous biracial
""".split()
)
RELIGION = frozenset(
    """
catolica catolico cristiana cristiano evangelica evangelico protestante musulmana
musulman islamica islamico judia judio budista hindu mormona mormon ortodoxa
ortodoxo sij
cattolica cattolico musulmano ebrea ebreo buddista induista mormone ortodossa
ortodosso sikh
catholic christian evangelical protestant muslim moslem islamic jewish buddhist
mormon orthodox
""".split()
)
# A job blurs to its sector when all four kinds are there.
_SECTOR_JOBS = {
    "health": """
enfermera enfermero medica medico doctora doctor farmaceutica farmaceutico dentista
psicologa psicologo fisioterapeuta veterinaria veterinario
infermiera infermiere dottoressa farmacista fisioterapista
nurse physician pharmacist dentist psychologist vet veterinarian physiotherapist
midwife paramedic
""",
    "education": "profesora profesor maestra maestro professoressa professore insegnante teacher",
    "law": "abogada abogado jueza juez avvocata avvocato giudice lawyer solicitor judge",
    "tech": """
ingeniera ingeniero arquitecta arquitecto programadora programador disenadora
ingegnera ingegnere architetta programmatrice
engineer architect programmer developer designer
""",
    "safety": "policia bombera bombero militar poliziotta poliziotto firefighter soldier",
    "hospitality": """
camarera camarero cocinera cocinero azafata cameriera cameriere cuoca cuoco hostess
waitress waiter chef
""",
    "services": """
dependienta dependiente peluquera peluquero cajera cajero limpiadora
commessa commesso parrucchiera parrucchiere cassiera
hairdresser cashier cleaner nanny
""",
    "office": """
funcionaria funcionario administrativa contable economista
impiegata impiegato contabile commercialista accountant
""",
    "media": "periodista giornalista journalist",
    "research": """
investigadora investigador cientifica ricercatrice scienziata researcher scientist
""",
}
JOB = {w: sector for sector, ws in _SECTOR_JOBS.items() for w in ws.split()}
SECTOR = {
    "es": {
        "health": "profesional de la salud",
        "education": "profesional de la educación",
        "law": "profesional del derecho",
        "tech": "profesional de la ingeniería",
        "safety": "profesional de la seguridad",
        "hospitality": "profesional de la hostelería",
        "services": "profesional del comercio",
        "office": "profesional de la administración",
        "media": "profesional de la comunicación",
        "research": "profesional de la ciencia",
    },
    "it": {
        "health": "professionista della sanità",
        "education": "professionista dell'istruzione",
        "law": "professionista del diritto",
        "tech": "professionista della tecnica",
        "safety": "professionista della sicurezza",
        "hospitality": "professionista della ristorazione",
        "services": "professionista del commercio",
        "office": "professionista dell'amministrazione",
        "media": "professionista della comunicazione",
        "research": "professionista della ricerca",
    },
    "en": {
        "health": "healthcare professional",
        "education": "education professional",
        "law": "legal professional",
        "tech": "technical professional",
        "safety": "public safety worker",
        "hospitality": "hospitality worker",
        "services": "service worker",
        "office": "office professional",
        "media": "media professional",
        "research": "research professional",
    },
}
