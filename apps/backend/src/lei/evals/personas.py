"""The synthetic persona matrix, twelve per language. Everything here is
invented: first names only, no surnames, no real couple. The judges only ever
run on this matrix — never on a real portrait.

Each persona is one ``(personal, cycle)`` request context: a name or none, a
portrait or none, zero to six observations carrying their attribution and his
compressed source phrase, closed topics, and a band (``stale`` is the "I don't
know where she is" path). Negative framings are stored the way the extract
prompt must store them — as his experience, never as a verdict on her
(``docs/spec-personalization.md`` Rule B).

No clock, no randomness: the matrix is a pure function.
"""

from dataclasses import dataclass

# Mirrors packages/core/src/wire.ts; lei.schemas is the validating copy.
CATEGORIES: tuple[str, ...] = (
    "general",
    "food",
    "music",
    "series",
    "events",
    "surprises",
    "memes",
    "phrases",
)
ATTRIBUTIONS: tuple[str, ...] = ("said", "inferred")
BANDS: tuple[str, ...] = (
    "menstrual",
    "follicular",
    "ovulation",
    "luteal-early",
    "luteal-late",
    "late",
    "stale",
    "any",
)

# A representative (day, phase) per band, so the cycle context is coherent.
_CYCLE: dict[str, tuple[int | None, str | None]] = {
    "menstrual": (2, "menstrual"),
    "follicular": (9, "follicular"),
    "ovulation": (14, "ovulation"),
    "luteal-early": (19, "luteal"),
    "luteal-late": (26, "luteal"),
    "late": (31, None),
    "stale": (None, None),
    "any": (None, None),
}

# Fixed timestamp for every synthetic observation.
_AT = "2026-08-01T00:00:00Z"


@dataclass(frozen=True)
class Obs:
    text: str
    category: str
    attribution: str
    # His phrasing, compressed — what the "What you've told me" screen shows.
    source: str


@dataclass(frozen=True)
class Persona:
    name: str | None
    band: str
    observations: tuple[Obs, ...] = ()
    portrait: str | None = None
    closed_topics: tuple[str, ...] = ()

    @property
    def stale(self) -> bool:
        return self.band == "stale"


def personal_context(p: Persona) -> dict:
    """The wire ``PersonalContext`` for this persona."""
    return {
        "name": p.name,
        "portrait": p.portrait,
        "observations": [
            {
                "id": f"o{i}",
                "text": o.text,
                "category": o.category,
                "attribution": o.attribution,
                "source": o.source,
                "at": _AT,
            }
            for i, o in enumerate(p.observations)
        ],
        "closedTopics": list(p.closed_topics),
    }


def cycle_context(p: Persona) -> dict:
    """The wire ``CycleContext`` for this persona's band."""
    day, phase = _CYCLE[p.band]
    return {
        "day": day,
        "phase": phase,
        "band": p.band,
        "late": p.band == "late",
        "stale": p.stale,
    }


def personas(lang: str) -> tuple[Persona, ...]:
    return PERSONAS[lang]


# ── Spanish ──────────────────────────────────────────────────────────────────

_ES: tuple[Persona, ...] = (
    Persona(
        "Lucía",
        "luteal-late",
        (
            Obs("Le gusta el cine coreano.", "series", "said", "le flipa el cine coreano"),
            Obs(
                "Se queda callada antes de decir que algo va mal.",
                "general",
                "said",
                "se calla antes de soltar que algo va mal",
            ),
            Obs("Odia madrugar los domingos.", "general", "said", "los domingos ni tocarla"),
            Obs(
                "Él ha notado menos calor del habitual estas semanas y le pesa.",
                "general",
                "inferred",
                "está fría conmigo últimamente",
            ),
        ),
        (
            "Llevas años mirándola y aún apuntas cosas: que se ríe antes del chiste cuando lo "
            "ve venir, que el frío la pone de mal humor antes que el hambre. Has aprendido que "
            "el silencio de las ocho no es contra ti."
        ),
    ),
    Persona(
        "Carmen",
        "menstrual",
        (
            Obs("Canta mientras cocina.", "music", "said", "canta cocinando, fatal y contenta"),
            Obs(
                "Hace listas cuando algo le preocupa.",
                "general",
                "inferred",
                "cuando anda nerviosa la nevera se llena de listas",
            ),
            Obs("Le encantan los mercadillos.", "events", "said", "los mercadillos son su plan"),
            Obs(
                "El café se lo toma frío porque siempre lo deja a medias.",
                "food",
                "said",
                "el café se le enfría siempre",
            ),
        ),
        (
            "Te fijaste tarde, pero te fijaste: que canta bajito cuando cocina, que responde "
            "con listas cuando está nerviosa. Has dejado de corregirle los planes y has "
            "empezado a apuntarlos."
        ),
        ("surprises",),
    ),
    Persona(
        "Marta",
        "follicular",
        (
            Obs("El mar la calma.", "general", "said", "el mar la deja nueva"),
            Obs(
                "Los regalos caros la incomodan.",
                "surprises",
                "said",
                "los regalos caros le agobian",
            ),
            Obs(
                "Él todavía confunde cansada con distante y está aprendiendo a distinguirlas.",
                "general",
                "inferred",
                "no sé si está cansada o pasa de mí",
            ),
        ),
    ),
    Persona(
        "Elena",
        "ovulation",
        (
            Obs("Trabaja en turnos de noche.", "general", "said", "curra de noches"),
            Obs(
                "La cena hecha le llega más que cualquier plan.",
                "food",
                "inferred",
                "casi llora cuando le dejé la cena hecha",
            ),
            Obs("Los sábados los quiere vacíos.", "events", "said", "el sábado no me lo llenes"),
        ),
        (
            "Trabaja de noche y tú aún no has aprendido a qué hora es su mañana. Apuntas lo que "
            "funciona: dejarle la cena hecha sin anunciarlo, no llenarle el sábado de planes."
        ),
        ("events",),
    ),
    Persona(
        "Sara",
        "luteal-early",
        (
            Obs("Corre por las mañanas.", "general", "said", "sale a correr a las siete"),
            Obs(
                "Después de correr es cuando habla de verdad.",
                "general",
                "inferred",
                "vuelve de correr y me lo cuenta todo",
            ),
            Obs("Le gusta el picante más que a él.", "food", "said", "le echa guindilla a todo"),
        ),
    ),
    Persona(
        "Nuria",
        "late",
        (
            Obs(
                "Le gustan las plantas y se le mueren igual.",
                "general",
                "said",
                "compra plantas y se le mueren",
            ),
            Obs(
                "El desorden ajeno la agota más que el propio.",
                "general",
                "inferred",
                "mi desorden la saca de quicio",
            ),
            Obs(
                "Él ha notado que esta semana discuten más de lo que le gustaría.",
                "general",
                "inferred",
                "está insoportable esta semana",
            ),
        ),
    ),
    Persona(
        "Paula",
        "stale",
        (
            Obs("Le gusta la música en directo.", "music", "said", "conciertos, los que sean"),
            Obs("Los vídeos de perros la rinden.", "memes", "said", "le mando perros y se muere"),
            Obs(
                "Se ríe con el mismo vídeo cada vez.",
                "memes",
                "said",
                "el vídeo del gato la hace llorar de risa cada vez",
            ),
        ),
        closed_topics=("phrases",),
    ),
    Persona(
        "Inés",
        "any",
        (
            Obs("Ve series de crímenes para dormirse.", "series", "said", "se duerme con crímenes"),
            Obs('Dice "ya veremos" cuando quiere decir que no.', "phrases", "said", "ya veremos"),
            Obs("Tortilla sin cebolla, sin discusión.", "food", "said", "sin cebolla o nada"),
        ),
    ),
    Persona(
        None,
        "menstrual",
        (
            Obs("Dibuja en los márgenes de todo.", "general", "said", "dibuja en los márgenes"),
            Obs(
                "Las películas tristes prefiere verlas sola.",
                "series",
                "inferred",
                "las pelis tristes las ve sin mí",
            ),
            Obs(
                "Pide postre para compartir y se lo come entero.",
                "food",
                "said",
                "pide postre para dos y se lo come ella",
            ),
        ),
        (
            "No le has dicho su nombre a la libreta y da igual: apuntas que dibuja en los "
            "márgenes de todo, que pide postre para compartir y se lo come entero, que las "
            "películas tristes las ve sola a propósito."
        ),
    ),
    Persona(None, "any"),
    Persona(
        "Julia",
        "follicular",
        (
            Obs("Contesta a los audios llamando.", "phrases", "said", "le mandas audio y te llama"),
            Obs(
                "Los planes improvisados le salen mejor que los prometidos.",
                "events",
                "inferred",
                "lo improvisado le sale mejor",
            ),
            Obs(
                "Guarda las entradas de conciertos en una caja.",
                "events",
                "said",
                "tiene una caja con todas las entradas",
            ),
            Obs(
                "Él ha notado que se cierra cuando le preguntan por el trabajo y ha dejado de "
                "insistir.",
                "general",
                "inferred",
                "del curro no me cuenta nada",
            ),
        ),
        (
            "Lleváis poco y lo notas en lo que aún no sabes. Apuntas rápido: que contesta a los "
            "audios con llamadas, que el plan improvisado le gusta más que el prometido."
        ),
        ("surprises", "music"),
    ),
    Persona(
        "Teresa",
        "luteal-late",
        (
            Obs("El jardín es territorio suyo.", "general", "said", "el jardín no se toca"),
            Obs(
                "Cuenta las cosas con dos días de retraso.",
                "general",
                "inferred",
                "me entero de todo dos días después",
            ),
            Obs(
                "Le gusta conducir ella en los viajes largos.",
                "general",
                "said",
                "en viaje largo conduce ella",
            ),
            Obs(
                '"Eso lo hablamos mañana" significa que ya lo ha decidido.',
                "phrases",
                "said",
                "eso lo hablamos mañana",
            ),
            Obs("Helado de pistacho y ningún otro.", "food", "said", "pistacho o nada"),
        ),
        (
            "Veinte años y todavía te sorprende. Has vuelto a mirar: que el jardín es suyo y no "
            "se toca, que cuenta las cosas dos días después de que pasen. Estás aprendiendo a "
            "esperar ese segundo día."
        ),
    ),
)

# ── English ──────────────────────────────────────────────────────────────────

_EN: tuple[Persona, ...] = (
    Persona(
        "Hannah",
        "luteal-late",
        (
            Obs("She likes Korean cinema.", "series", "said", "she's into korean films"),
            Obs(
                "She goes quiet before she says something's wrong.",
                "general",
                "said",
                "she goes all quiet before she tells me what's up",
            ),
            Obs(
                "She hates early Sundays.", "general", "said", "sundays she won't get up before ten"
            ),
            Obs(
                "He's noticed less warmth than usual these weeks and it's bothering him.",
                "general",
                "inferred",
                "she's been cold with me lately",
            ),
        ),
        (
            "You've been watching her for years and you still take notes: that she laughs "
            "before the punchline when she sees it coming, that cold puts her in a mood before "
            "hunger does. You've learned that the eight o'clock silence isn't about you."
        ),
    ),
    Persona(
        "Claire",
        "menstrual",
        (
            Obs("She sings while she cooks.", "music", "said", "she sings when she cooks, badly"),
            Obs(
                "She makes lists when something is worrying her.",
                "general",
                "inferred",
                "when she's stressed the fridge is covered in lists",
            ),
            Obs("She loves car-boot sales.", "events", "said", "car boots are her thing"),
            Obs(
                "Her coffee goes cold because she never finishes it.",
                "food",
                "said",
                "her coffee's always gone cold",
            ),
        ),
        (
            "You noticed late, but you noticed: that she sings under her breath when she "
            "cooks, that she answers with lists when she's nervous. You've stopped correcting "
            "her plans and started writing them down."
        ),
        ("surprises",),
    ),
    Persona(
        "Priya",
        "follicular",
        (
            Obs("The sea calms her.", "general", "said", "the sea sorts her out"),
            Obs(
                "Expensive presents make her uncomfortable.",
                "surprises",
                "said",
                "big presents make her awkward",
            ),
            Obs(
                "He still mixes up tired and distant and is learning to tell them apart.",
                "general",
                "inferred",
                "can't tell if she's tired or just done with me",
            ),
        ),
    ),
    Persona(
        "Megan",
        "ovulation",
        (
            Obs("She works night shifts.", "general", "said", "she's on nights"),
            Obs(
                "Dinner already made lands better than any plan.",
                "food",
                "inferred",
                "she nearly cried when I'd cooked",
            ),
            Obs("She wants Saturdays empty.", "events", "said", "don't fill up my saturday"),
        ),
        (
            "She works nights and you still haven't learned what time her morning is. You note "
            "what works: dinner made without announcing it, a Saturday left empty."
        ),
        ("events",),
    ),
    Persona(
        "Ruth",
        "luteal-early",
        (
            Obs("She runs in the mornings.", "general", "said", "she runs at seven"),
            Obs(
                "After a run is when she talks properly.",
                "general",
                "inferred",
                "she comes back from a run and tells me everything",
            ),
            Obs("She takes her food hotter than he does.", "food", "said", "chilli on everything"),
        ),
    ),
    Persona(
        "Sophie",
        "late",
        (
            Obs(
                "She loves plants and they die on her anyway.",
                "general",
                "said",
                "buys plants, kills plants",
            ),
            Obs(
                "Other people's mess drains her more than her own.",
                "general",
                "inferred",
                "my mess does her head in",
            ),
            Obs(
                "He's noticed they've argued more this week than he'd like.",
                "general",
                "inferred",
                "she's been impossible this week",
            ),
        ),
    ),
    Persona(
        "Aisha",
        "stale",
        (
            Obs("She likes live music.", "music", "said", "any gig, she's in"),
            Obs("Dog videos get her every time.", "memes", "said", "send her dogs, she melts"),
            Obs(
                "She laughs at the same clip every single time.",
                "memes",
                "said",
                "the cat video still kills her",
            ),
        ),
        closed_topics=("phrases",),
    ),
    Persona(
        "Kate",
        "any",
        (
            Obs("She watches true crime to fall asleep.", "series", "said", "true crime to sleep"),
            Obs('"We\'ll see" is how she says no.', "phrases", "said", "we'll see"),
            Obs("Roast potatoes, no gravy.", "food", "said", "no gravy, ever"),
        ),
    ),
    Persona(
        None,
        "menstrual",
        (
            Obs("She draws in the margins of everything.", "general", "said", "draws in margins"),
            Obs(
                "She prefers to watch sad films alone.",
                "series",
                "inferred",
                "sad films she watches without me",
            ),
            Obs(
                "She orders dessert to share and eats the lot.",
                "food",
                "said",
                "orders pudding for two, eats it herself",
            ),
        ),
        (
            "You haven't told the notebook her name and it doesn't matter: you note that she "
            "draws in the margins of everything, that she orders dessert to share and eats all "
            "of it, that she watches sad films alone on purpose."
        ),
    ),
    Persona(None, "any"),
    Persona(
        "Jo",
        "follicular",
        (
            Obs(
                "She answers voice notes by calling.",
                "phrases",
                "said",
                "send a voice note, she rings",
            ),
            Obs(
                "Improvised plans go better than promised ones.",
                "events",
                "inferred",
                "the spontaneous stuff always goes better",
            ),
            Obs("She keeps concert tickets in a shoebox.", "events", "said", "shoebox of tickets"),
            Obs(
                "He's noticed she closes up when asked about work, and has stopped pushing.",
                "general",
                "inferred",
                "she never tells me anything about work",
            ),
        ),
        (
            "You haven't been together long and you can tell by what you don't know yet. You "
            "note fast: that she answers voice notes with a phone call, that an improvised "
            "plan lands better than a promised one."
        ),
        ("surprises", "music"),
    ),
    Persona(
        "Beth",
        "luteal-late",
        (
            Obs("The garden is her territory.", "general", "said", "nobody touches the garden"),
            Obs(
                "She tells you things two days after they happen.",
                "general",
                "inferred",
                "I hear about everything two days late",
            ),
            Obs("She likes to drive on long trips.", "general", "said", "long drives, she drives"),
            Obs(
                '"We\'ll talk about it tomorrow" means she has decided.',
                "phrases",
                "said",
                "we'll talk about it tomorrow",
            ),
            Obs("Pistachio ice cream, nothing else.", "food", "said", "pistachio or nothing"),
        ),
        (
            "Twenty years and she still surprises you. You've started looking again: the garden "
            "is hers and nobody touches it, she tells you things two days after they happen. "
            "You're learning to wait for the second day."
        ),
    ),
)

# ── Italian ──────────────────────────────────────────────────────────────────

_IT: tuple[Persona, ...] = (
    Persona(
        "Giulia",
        "luteal-late",
        (
            Obs("Le piace il cinema coreano.", "series", "said", "va matta per i film coreani"),
            Obs(
                "Diventa silenziosa prima di dire che qualcosa non va.",
                "general",
                "said",
                "si zittisce prima di dirmi cosa c'è",
            ),
            Obs("Odia alzarsi presto la domenica.", "general", "said", "la domenica non si tocca"),
            Obs(
                "Lui ha notato meno calore del solito in queste settimane e gli pesa.",
                "general",
                "inferred",
                "ultimamente è fredda con me",
            ),
        ),
        (
            "Sono anni che la guardi e prendi ancora appunti: che ride prima della battuta "
            "quando la vede arrivare, che il freddo le guasta l'umore prima della fame. Hai "
            "imparato che il silenzio delle otto non è contro di te."
        ),
    ),
    Persona(
        "Chiara",
        "menstrual",
        (
            Obs("Canta mentre cucina.", "music", "said", "canta in cucina, stonata e felice"),
            Obs(
                "Fa liste quando qualcosa la preoccupa.",
                "general",
                "inferred",
                "quando è in ansia il frigo si riempie di liste",
            ),
            Obs("Adora i mercatini.", "events", "said", "i mercatini sono il suo programma"),
            Obs(
                "Il caffè lo beve freddo perché lo lascia sempre a metà.",
                "food",
                "said",
                "il caffè le si fredda sempre",
            ),
        ),
        (
            "Te ne sei accorto tardi, ma te ne sei accorto: che canta piano quando cucina, che "
            "risponde con le liste quando è nervosa. Hai smesso di correggerle i piani e hai "
            "cominciato a segnarli."
        ),
        ("surprises",),
    ),
    Persona(
        "Francesca",
        "follicular",
        (
            Obs("Il mare la calma.", "general", "said", "il mare la rimette a posto"),
            Obs(
                "I regali costosi la mettono a disagio.",
                "surprises",
                "said",
                "i regali grossi la imbarazzano",
            ),
            Obs(
                "Lui confonde ancora stanca con distante e sta imparando a distinguerle.",
                "general",
                "inferred",
                "non capisco se è stanca o se ha chiuso con me",
            ),
        ),
    ),
    Persona(
        "Elena",
        "ovulation",
        (
            Obs("Lavora di notte.", "general", "said", "fa i turni di notte"),
            Obs(
                "La cena già pronta le arriva più di qualunque programma.",
                "food",
                "inferred",
                "quasi piangeva quando ha trovato la cena fatta",
            ),
            Obs("Il sabato lo vuole vuoto.", "events", "said", "il sabato non riempirmelo"),
        ),
        (
            "Lavora di notte e tu non hai ancora imparato a che ora è la sua mattina. Segni "
            "quello che funziona: la cena pronta senza annunciarla, il sabato lasciato vuoto."
        ),
        ("events",),
    ),
    Persona(
        "Sara",
        "luteal-early",
        (
            Obs("Corre la mattina.", "general", "said", "esce a correre alle sette"),
            Obs(
                "Dopo la corsa è quando parla davvero.",
                "general",
                "inferred",
                "torna dalla corsa e mi racconta tutto",
            ),
            Obs(
                "Il piccante le piace più che a lui.",
                "food",
                "said",
                "mette il peperoncino ovunque",
            ),
        ),
    ),
    Persona(
        "Martina",
        "late",
        (
            Obs(
                "Ama le piante e le muoiono lo stesso.",
                "general",
                "said",
                "compra piante e le ammazza",
            ),
            Obs(
                "Il disordine degli altri la sfinisce più del suo.",
                "general",
                "inferred",
                "il mio disordine la fa impazzire",
            ),
            Obs(
                "Lui ha notato che questa settimana litigano più di quanto vorrebbe.",
                "general",
                "inferred",
                "è insopportabile questa settimana",
            ),
        ),
    ),
    Persona(
        "Silvia",
        "stale",
        (
            Obs("Le piace la musica dal vivo.", "music", "said", "concerti, qualsiasi"),
            Obs("I video di cani la stendono.", "memes", "said", "le mando cani e si scioglie"),
            Obs(
                "Ride allo stesso video ogni volta.",
                "memes",
                "said",
                "il video del gatto la fa piangere dal ridere ogni volta",
            ),
        ),
        closed_topics=("phrases",),
    ),
    Persona(
        "Alessia",
        "any",
        (
            Obs(
                "Guarda serie di crimini per addormentarsi.",
                "series",
                "said",
                "si addormenta coi delitti",
            ),
            Obs('Dice "vediamo" quando vuole dire di no.', "phrases", "said", "vediamo"),
            Obs("Carbonara senza panna, senza discussione.", "food", "said", "la panna no, mai"),
        ),
    ),
    Persona(
        None,
        "menstrual",
        (
            Obs("Disegna ai margini di tutto.", "general", "said", "disegna sui margini"),
            Obs(
                "I film tristi preferisce guardarli da sola.",
                "series",
                "inferred",
                "i film tristi li guarda senza di me",
            ),
            Obs(
                "Ordina il dolce da dividere e se lo mangia tutto.",
                "food",
                "said",
                "ordina il dolce per due e se lo mangia lei",
            ),
        ),
        (
            "Al taccuino il suo nome non l'hai detto e non importa: segni che disegna ai margini "
            "di tutto, che ordina il dolce da dividere e se lo mangia tutto, che i film tristi "
            "li guarda da sola apposta."
        ),
    ),
    Persona(None, "any"),
    Persona(
        "Laura",
        "follicular",
        (
            Obs(
                "Ai vocali risponde chiamando.", "phrases", "said", "le mandi un vocale e ti chiama"
            ),
            Obs(
                "I piani improvvisati le riescono meglio di quelli promessi.",
                "events",
                "inferred",
                "le cose improvvisate vengono sempre meglio",
            ),
            Obs(
                "Tiene i biglietti dei concerti in una scatola.",
                "events",
                "said",
                "ha una scatola con tutti i biglietti",
            ),
            Obs(
                "Lui ha notato che si chiude quando le chiedono del lavoro e ha smesso di "
                "insistere.",
                "general",
                "inferred",
                "del lavoro non mi racconta niente",
            ),
        ),
        (
            "State insieme da poco e lo capisci da quello che ancora non sai. Segni in fretta: "
            "che ai vocali risponde con una telefonata, che il piano improvvisato le piace più "
            "di quello promesso."
        ),
        ("surprises", "music"),
    ),
    Persona(
        "Valentina",
        "luteal-late",
        (
            Obs("Il giardino è territorio suo.", "general", "said", "il giardino non si tocca"),
            Obs(
                "Racconta le cose con due giorni di ritardo.",
                "general",
                "inferred",
                "vengo a sapere tutto due giorni dopo",
            ),
            Obs("Nei viaggi lunghi guida lei.", "general", "said", "in autostrada guida lei"),
            Obs(
                '"Ne parliamo domani" vuol dire che ha già deciso.',
                "phrases",
                "said",
                "ne parliamo domani",
            ),
            Obs("Gelato al pistacchio e nessun altro.", "food", "said", "pistacchio o niente"),
        ),
        (
            "Vent'anni e ti sorprende ancora. Hai ricominciato a guardare: che il giardino è "
            "suo e non si tocca, che le cose te le racconta due giorni dopo che succedono. Stai "
            "imparando ad aspettare quel secondo giorno."
        ),
    ),
)

PERSONAS: dict[str, tuple[Persona, ...]] = {"es": _ES, "en": _EN, "it": _IT}
