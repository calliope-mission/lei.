"""Italian lint table. Not clever, just present: it catches the ninety percent
that fail predictably, which is the difference between drift and no drift.

Two words are deliberately absent from ``filler``: ``molto`` is also the
ordinary word for "a lot" (``le costa molto``) and ``solo`` is "only"; a regex
cannot separate the senses, and a linter that fires on correct lines teaches
people to ignore it. Left to the judge pass. ``ovulazione`` is not in
``fertility`` because the phase name is a permitted label; ``ovulando`` and
every window, chance and good-day phrasing are.
"""

import re

from lei.lint.types import Rule

# Unicode-aware word edges. ``\b`` after an accented letter is a trap in the
# JS port's history; the lookaround form reads the same in every language table.
WB_START = r"(?<![\w])"
WB_END = r"(?![\w])"


def _words(alternatives: str) -> re.Pattern[str]:
    return re.compile(WB_START + "(?:" + alternatives + ")" + WB_END, re.IGNORECASE)


RULES: tuple[Rule, ...] = (
    # The engine applies the policy (more than one, or any in the last sentence);
    # the table only says what an exclamation looks like in this language.
    Rule("exclamation", re.compile(r"!"), "punto esclamativo: al massimo uno, mai nell'istruzione"),
    Rule(
        "emoji",
        re.compile("[\U0001f300-\U0001faff\U0001f000-\U0001f2ff☀-➿️]"),
        "emoji",
    ),
    # Il contatore non vede la lineetta, quindi un turno unito con le lineette è
    # una frase per il lint e tre per chi legge. Vietarla è la correzione che non
    # ha bisogno di contare: quella che era una lineetta diventa un punto.
    Rule("em-dash", re.compile(r"[—–]"), "niente lineetta: un punto o una virgola"),
    Rule(
        "modal-hedge",
        _words(
            r"forse|magari|probabilmente|possibilmente|potrebbe(?:ro)?|pu[oò] darsi|"
            r"pu[oò] (?:anche )?essere che|pu[oò] (?:anche )?darsi che|[eè] possibile che|"
            r"[eè] probabile che|tende(?:re)? a|tendono a|chiss[aà] se|a volte capita che|"
            # Added after the 2026-09-12 chat scoring: the verb was banned and the
            # adverb was not, so "il cattivo umore ha spesso più di un padre" passed.
            # `di solito` was tried here too and reverted: the corpus uses it twice
            # and legitimately — once generalising about the luteal phase, once about
            # *him* ("il punto in cui di solito lo abbassi"). Do not re-add it.
            r"spesso"
        ),
        "stampella modale: la tendenza si dice al condizionale, non con forse/magari/potrebbe",
    ),
    Rule(
        "therapy-register",
        _words(
            r"comunicare (?:i tuoi|le tue|i suoi|le sue) (?:bisogni|emozioni|esigenze)|"
            r"tenere lo spazio|spazio sicuro|spazio emotivo|carico mentale|confini sani|"
            r"cura di s[eé]|self[- ]care|validare (?:le sue|i suoi|quello che|ci[oò] che)|"
            r"validazione|elaborare (?:le|le sue|queste|le proprie) emozioni|"
            r"gestire le (?:sue |tue |proprie )?emozioni|percorso emotivo|lavoro emotivo|"
            r"fatica emotiva|accogliere le sue emozioni|(?:fare|fate) un check[- ]in|"
            r"check[- ]in emotivo|intelligenza emotiva|bisogni emotivi"
        ),
        "registro da terapia",
    ),
    Rule(
        "app-register",
        _words(
            r"consiglio pro|piccolo consiglio|mi raccomando|ricorda(?:ti)? (?:che|di)|"
            r"non (?:ti )?dimenticare|non dimenticarti|assicurati (?:di|che)|"
            r"[eè] importante (?:che|non|ricordare)|cerca di|tieni a mente"
        ),
        "registro da app: la voce dà l'istruzione, non la raccomanda",
    ),
    Rule(
        "filler",
        _words(
            r"semplicemente|(?<!per )davvero|veramente|letteralmente|in realt[aà]|a dire il vero"
        ),
        "riempitivo",
    ),
    Rule(
        "coy",
        re.compile(
            r"…|\.\.\.|"
            + WB_START
            + r"(?:sai già (?:cosa|come) (?:fare|si fa|intendo)|ci siamo capiti|"
            r"tu mi capisci|hai capito me|se capisci cosa intendo|"
            r"non serve che te lo spieghi|lascio a te immaginare|il resto lo sai|"
            r"occhiolino|ammicca\w*|ammiccament\w*|per non dire altro)" + WB_END,
            re.IGNORECASE,
        ),
        "civetteria: si suggerisce, non si ammicca",
    ),
    Rule(
        "period-joke",
        _words(
            r"marchese|settimana rossa|bandiera rossa|zona rossa|mare rosso|codice rosso|"
            r"luna rossa|ketchup|shark week|settimana dello squalo|le sue cose|ha le sue|"
            r"[eè] (?:nei|in) (?:quei|suoi) giorni|(?:in )?quei giorni (?:l[iì]|del mese)|"
            r"lavori in corso|visita della zia|arrivat[ao] la zia|"
            r"(?:il ciclo|le mestruazioni) la rend\w*"
        ),
        "battuta sul ciclo: la battuta è su di lui, mai sul suo corpo",
    ),
    Rule(
        "hormone-excuse",
        _words(
            r"sono (?:solo |soltanto )?gli ormoni|"
            r"[eè] (?:solo |soltanto )?(?:colpa degli|questione di|una cosa di|per gli) ormoni|"
            r"[eè] (?:una cosa |roba )?ormonale|sbalz[oi] ormonal[ei]|parlano gli ormoni|"
            r"ormoni che parlano|(?:sono|[eè]) cos[ae] del ciclo|[eè] il ciclo che parla|"
            r"[eè] il ciclo, non lei|(?:la )?colpa (?:[eè] )?del ciclo|"
            r"d[aà] la colpa al ciclo|non prenderla sul personale|non prendertela|"
            r"non prenderla (?:come una cosa|sul) personale|niente di personale|"
            r"non [eè] (?:niente di |nulla di )?personale|non ce l'ha con te"
        ),
        "scusa ormonale: la spiegazione atterra su un'azione per lui, mai su una scusa",
    ),
    Rule(
        "speaks-for-women",
        _words(
            r"le donne (?:vogliono|sono|hanno|hanno bisogno|diventano|in fase|in questa fase|"
            r"quando|sanno|amano|odiano|preferiscono|cercano|apprezzano)|noi donne|"
            r"una donna (?:vuole|ha bisogno|cerca)|tutte le donne|ogni donna|"
            r"lei non fa eccezione|come tutte le donne|come ogni donna|le femmine"
        ),
        "parla per le donne: lei parla dalla sua esperienza, mai a nome di un genere",
    ),
    Rule(
        "grants-permission",
        re.compile(
            WB_START + r"(?:via libera|semaforo verde|luce verde|campo libero|strada spianata|"
            r"non (?:serve|c'[eè] bisogno|hai bisogno|devi|occorre) (?:nemmeno |neanche |"
            r"neppure )?(?:di )?chieder|[eè] ricettiva|[eè] (?:disponibile|pronta) stasera|"
            r"non ti dir[aà] di no|(?:buttati|provaci|approfittane|vai tranquillo) stasera|"
            r"buona (?:sera|serata|notte) per provarci|[eè] (?:tutta )?tua stasera|"
            r"hai il permesso|porta aperta|stasera si fa|ci sta di sicuro)",
            re.IGNORECASE,
        ),
        "concede un permesso che l'app non ha: il suo unico dato è una data",
    ),
    Rule(
        "markdown-shape",
        re.compile(r"(?:^[ \t]*(?:[-*•]|\d+\.)\s+|\*\*|^#{1,6}\s)", re.MULTILINE),
        "forma: niente elenchi, titoli o grassetto",
    ),
    Rule(
        "anatomy",
        _words(
            r"seno|tette|capezzol\w*|vagina|vulva|clitoride|pene|cazzo|fica|figa|culo|natiche|"
            r"scopa(?:re|ta|rla|rti|rci)|chiava(?:re|ta|rla)|trombare|pompino|orgasm\w*|"
            r"penetrazione|penetrarla|masturb\w*|sesso orale|erezione|sperma|"
            r"inguine|arrapat[ao]"
        ),
        "soffitto: si suggerisce, non si nomina",
    ),
    # Hard rule everywhere: corpus, UI, goldens, model output.
    Rule(
        "fertility",
        _words(
            r"finestra fertile|giorni fertili|periodo fertile|fertile|ovulando|"
            r"probabilit[aà] di (?:rimanere |restare )?incinta|incinta|gravidanz[ae]|"
            r"concepire|concepimento|muco cervicale|giorno migliore per provare|"
            r"giorni buoni per provar\w*|fertilit[aà]|fecond\w*|contraccezion\w*|"
            r"contraccettiv\w*|preservativ\w*"
        ),
        "fertilità, concepimento, contraccezione o gravidanza: divieto assoluto",
    ),
)

# A desire sentence is allowed when one of these sits in the same sentence.
# Le ultime due non sono condizionali ma le formule che `attribution_last` impone
# su una riga [inferred]. Licenziano allo stesso modo: vedi il tetto su `_desire`.
# ("se non sbaglio" passa già per "se".)
CONDITIONAL_MARKERS: tuple[str, ...] = (
    "se",
    "quando",
    "qualora",
    "nel caso",
    "caso mai",
    "da come lo racconti",
    "mi sa che",
)

# Sentence-scoped claims about what she wants or feels tonight. The spec's own
# preferred line ("se questo mese verrà a cercarti") shares its verb with the
# banned "stasera verrà a cercarti"; the marker is what separates them.
DESIRE_PATTERNS: tuple[re.Pattern[str], ...] = (
    _words(
        r"(?:verr[aà]|viene|verrebbe) a cercarti|ti (?:verr[aà]|viene) a cercare|"
        r"ti cerc(?:a|her[aà])|"
        r"ti salter[aà] addosso|ti vuole(?! bene)|ti desidera|ti vorr[aà](?! bene)|"
        r"ha voglia di te|avr[aà] voglia di te|ha voglia (?:stasera|oggi|adesso)|"
        r"[eè] in vena|sar[aà] in vena|[eè] dell'umore giusto|"
        r"stasera (?:vuole|vorr[aà]|ha voglia|cede|ci sta|te la d[aà]|ti cerca)|"
        r"ci sta stasera|ha bisogno che tu la (?:prenda|tocchi|baci)|"
        r"ha bisogno di te stasera|(?:[eè] )?al (?:suo )?picco (?:di|del) desiderio|"
        r"picco (?:di|del) desiderio|desiderio alt[oa]|finestra (?:di|del) desiderio|"
        r"vuole sesso|(?:vuole|vorr[aà]) fare (?:sesso|l'amore)|"
        r"(?:sente|sentir[aà]) il bisogno di te|te lo chieder[aà] lei|[eè] (?:più )?eccitata"
    ),
)
