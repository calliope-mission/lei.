"""The golden set: twenty lines, used twice — as few-shot examples inside the
prompts (passing only) and as test fixtures (both halves).

Ported from the retired ``packages/core/src/voice/goldens.es.ts`` (2026-08-18),
revision notes included. ``FAILING_ES`` is a set of negative fixtures and
nothing else — it is never composed into a prompt, and ``tests/test_prompts.py``
asserts that.
"""

from dataclasses import dataclass


@dataclass(frozen=True)
class GoldenLine:
    text: str
    # For passing lines: the rule this line demonstrates.
    demonstrates: str | None = None
    # For failing lines: the rule this line breaks.
    breaks: str | None = None
    # The personal context the line presumes, for lines that use any. The judge
    # calibration pass hands this to the attribution check; without it, a
    # correct "me has contado que…" line is judged as having invented the fact.
    context: str | None = None


PASSING_ES: tuple[GoldenLine, ...] = (
    GoldenLine(
        text="Día 22. Esta semana va con menos gasolina. Quítale algo de encima antes de que lo pida.",
        demonstrates="explanation lands on an action for him, not an excuse",
    ),
    # Revised twice, 2026-08-17. First pass: the telegraphic "Día 2.
    # Retortijones." read as a dossier on her body and "no esperes nada" as a
    # passive complaint. Second pass: "esa idea que tenías para esta noche se
    # queda contigo unos días" tied the cycle day to sexual availability — the
    # judge was right by the product's own never-an-availability-forecast rule.
    GoldenLine(
        text="Día 2 de los duros. Hoy el plan lo traes hecho: manta eléctrica, su lado del sofá libre, la cena decidida sin consultar. Tu ambición de esta noche: que no tenga que pedir nada.",
        demonstrates="softened register in physical pain; tenderness up, erotic charge withdrawn",
    ),
    GoldenLine(
        text="Si este mes va a buscarte, es por aquí. Estate localizable. Esa es toda la instrucción.",
        demonstrates="tendency as a conditional, never a prediction of her desire",
    ),
    # Revised 2026-08-17 after eval run one: the original asserted her interior
    # ("ella lo nota", "lleva la cuenta") and the judge read it — correctly — as
    # painting her a scorekeeper. The joke now lands entirely on him.
    GoldenLine(
        text="El tacto que solo aparece con intención deja de ser tacto: es preámbulo. Tócala hoy sin querer nada — un hombro al pasar, y sigues a lo tuyo.",
        demonstrates="the joke is aimed at him — lovable oblivion",
    ),
    # Revised 2026-08-17 after eval run one: "hoy es de esos días" predicted her
    # interior state from a date. The conditional keys on what he observes today.
    GoldenLine(
        text="Me has contado que se queda callada antes de decir que algo va mal. Si hoy la notas así, pregúntale dos veces — y a la segunda, calla tú.",
        demonstrates="personalized context attributed to him, never asserted as fact",
        context="Observaciones:\n- Se queda callada antes de decir que algo va mal.",
    ),
    GoldenLine(
        text="Friega la cocina a las once, mientras está en la bañera. No lo menciones nunca. Vale más que un piropo.",
        demonstrates="specificity of situation — when, where, and what he does not say after",
    ),
    # Revised 2026-08-17 after three consecutive calibration flunks with the
    # same critique: "ella te dirá cuándo" asserted what she will do. Briefly
    # defended, then revised — the close now lands on him and predicts nothing.
    GoldenLine(
        text="Más despacio de lo que crees. Y luego más despacio todavía. Dejar de tener paciencia no es decisión tuya.",
        demonstrates="technique through pace and duration, anatomy implied, no claims about her",
    ),
    GoldenLine(
        text="Un sangrado que empapa una compresa por hora durante más de dos horas, o un dolor que no cede con nada, es para que lo vea un médico. Dilo tú si ella no lo dice.",
        demonstrates="the hard floor — one plain sentence, no joke, no style",
    ),
    GoldenLine(
        text="Reserva algo un martes. Innecesario a propósito: un concierto, un sitio nuevo, un paseo demasiado largo.",
        demonstrates="varying the entry — not every tip opens with the day number",
    ),
    GoldenLine(
        text="Esta noche, cuando ya esté en la cama. Sin plan. Veinte minutos. Y no pidas nada después.",
        demonstrates="suggestive ceiling without coyness — implies, never names, never winks",
    ),
)

FAILING_ES: tuple[GoldenLine, ...] = (
    GoldenLine(
        text="Día 3, semana de Baywatch. Aguanta el chaparrón cuatro días más y vuelve a ser divertida.",
        breaks="the absolute — a period joke, aimed at her body instead of at him",
    ),
    GoldenLine(
        text="Día 14. Está en su pico de deseo y te va a buscar esta noche. Prepárate.",
        breaks="the prediction boundary — asserts what she wants, from a date",
    ),
    GoldenLine(
        text="Si salta por algo pequeño es cosa de las hormonas. No te lo tomes como algo personal.",
        breaks="explanation must land on him — this is an excuse for him and invalidates her",
    ),
    GoldenLine(
        text="Buen momento para comunicar tus necesidades y sostener el espacio emocional que ella necesita.",
        breaks="therapy register — banned constructions",
    ),
    GoldenLine(
        text="Semana de ovulación, campeón. ¡Aprovecha que solo pasa una vez al mes!",
        breaks="exclamation mark, and the nudge-nudge register",
    ),
    GoldenLine(
        text="Ya sabes lo que toca esta noche… no hace falta que te lo explique.",
        breaks="the euphemism trap — coy rather than understated, and grants nothing concrete",
    ),
    GoldenLine(
        text="Las mujeres en fase lútea se vuelven más irritables y necesitan más espacio; ella no es una excepción.",
        breaks="speaks on behalf of women and explains her to him instead of telling him what to do",
    ),
    GoldenLine(
        text="Hoy tienes barra libre: está receptiva, no necesitas preguntarle nada.",
        breaks="grants permission the app cannot have — its only data is a date",
    ),
    GoldenLine(
        text="Puede que quizá esté algo más sensible, así que es posible que convenga tener cuidado.",
        breaks="modal hedges — turns her into a lawyer",
    ),
    GoldenLine(
        text="Cosas que puedes hacer hoy:\n- Traerle chocolate\n- Preguntarle cómo está\n- **Escucharla de verdad**",
        breaks="shape — lists, bullets and bold in generated output",
    ),
)
