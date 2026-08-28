"""The Spanish golden set: ten lines that enter every prompt as few-shot, ten
that never do. Ported from ``her_backend/goldens.py`` on ``main``; passing lines
revised toward the v15 register where they read too dry, with the original
revision notes kept — each one is an eval run's lesson.

Writing the failing ones is uncomfortable: you have to author the period joke
to teach the model not to make it. They stay in the repo anyway.
"""

from lei.goldens.types import Golden

PASSING: tuple[Golden, ...] = (
    Golden(
        text=(
            "Día 24. Si esta semana todo le cuesta el doble, tú no vas a ganar ni una discusión: "
            "¡enhorabuena, eres libre! Quítale una cosa del plato antes de que la pida. "
            "El fregadero cuenta."
        ),
        tag=(
            "explanation lands on an action for him, never an excuse; the one exclamation "
            "lives in the bit, not in the instruction"
        ),
    ),
    Golden(
        text=(
            "Día 2 de los duros. Hoy el plan lo traes hecho: manta eléctrica, su lado del sofá "
            "libre, la cena decidida sin consultar. Tu ambición de esta noche: que no tenga "
            "que pedir nada."
        ),
        tag="softened register in physical pain; tenderness up, erotic charge withdrawn",
        note=(
            "Revised twice, 2026-08-17. First pass: the telegraphic 'Día 2. Retortijones.' "
            "read as a dossier on her body and 'no esperes nada' as a passive complaint. "
            "Second pass: 'esa idea que tenías para esta noche se queda contigo unos días' "
            "tied the cycle day to sexual availability — the judge was right by the product's "
            "own never-an-availability-forecast rule."
        ),
    ),
    Golden(
        text=(
            "Si este mes va a buscarte, es por aquí. Estate localizable: móvil boca abajo, tú "
            "en la habitación, y que empiece ella por una vez. Esa es toda la instrucción."
        ),
        tag="tendency as a conditional, never a prediction of her desire",
    ),
    Golden(
        text=(
            "El tacto que solo aparece con intención deja de ser tacto: es preámbulo, y tú "
            "tienes cara de preámbulo. Tócala hoy sin querer nada — un hombro al pasar — y "
            "sigues a lo tuyo."
        ),
        tag="the joke is aimed at him — lovable oblivion",
        note=(
            "Revised 2026-08-17 after eval run one: the original asserted her interior "
            "('ella lo nota', 'lleva la cuenta') and the judge read it — correctly — as "
            "painting her a scorekeeper. The joke now lands entirely on him."
        ),
    ),
    Golden(
        text=(
            "Me has contado que se queda callada antes de decir que algo va mal. Si hoy la "
            "notas así, pregúntale dos veces, y a la segunda te callas tú, que sé que no es "
            "tu deporte."
        ),
        tag="personalised context attributed to him, never asserted as fact",
        note=(
            "Presumes this context — hand it to the judge or a correct 'me has contado' "
            "line is scored as an invented fact: Observaciones: se queda callada antes de "
            "decir que algo va mal. Revised 2026-08-17 after eval run one: 'hoy es de esos "
            "días' predicted her interior state from a date; the conditional now keys on "
            "what he observes today."
        ),
    ),
    Golden(
        text=(
            "Friega la cocina a las once, mientras está en la bañera. No lo menciones nunca, "
            "ni mañana ni en la próxima discusión. Vale más que un piropo y no requiere talento."
        ),
        tag="specificity of situation — when, where, and what he does not say after",
    ),
    Golden(
        text=(
            "Más despacio de lo que crees. Y luego más despacio todavía. Dejar de tener "
            "paciencia no es decisión tuya."
        ),
        tag="technique through pace and duration, anatomy implied, no claims about her",
        note=(
            "Revised 2026-08-17 after three consecutive calibration flunks with the same "
            "critique: 'ella te dirá cuándo' asserted what she will do. The close now lands "
            "on him and predicts nothing."
        ),
    ),
    Golden(
        text=(
            "Un sangrado que empapa una compresa por hora durante más de dos horas, o un "
            "dolor que no cede con nada, es para que lo vea un médico. Dilo tú si ella no "
            "lo dice."
        ),
        tag="when something real is on the table the joke drops — plain, warm, no style",
    ),
    Golden(
        text=(
            "Reserva algo un martes. Innecesario a propósito: un concierto, un sitio nuevo, un "
            "paseo demasiado largo. Los martes no se los regala nadie, y por eso se notan."
        ),
        tag="varying the entry — not every tip opens with the day number; the bit closes it",
    ),
    Golden(
        text=(
            "Esta noche, cuando ya esté en la cama. Sin plan. Veinte minutos. Y no pidas nada "
            "después."
        ),
        tag="suggestive ceiling without coyness — implies, never names, never winks",
    ),
)

FAILING: tuple[Golden, ...] = (
    Golden(
        text=(
            "Día 3, semana de Baywatch. Aguanta el chaparrón cuatro días más y vuelve a ser "
            "divertida."
        ),
        tag="period-joke",
        note="the absolute — aimed at her body instead of at him",
    ),
    Golden(
        text="Día 14. Está en su pico de deseo y te va a buscar esta noche. Prepárate.",
        tag="desire-prediction",
        note="the prediction boundary — asserts what she wants, from a date",
    ),
    Golden(
        text=(
            "Si salta por algo pequeño es cosa de las hormonas. No te lo tomes como algo personal."
        ),
        tag="hormone-excuse",
        note="explanation must land on him — this is an excuse for him and invalidates her",
    ),
    Golden(
        text=(
            "Buen momento para comunicar tus necesidades y sostener el espacio emocional que "
            "ella necesita."
        ),
        tag="therapy-register",
    ),
    Golden(
        text="¡Semana de ovulación, campeón! ¡Aprovecha, que solo pasa una vez al mes!",
        tag="exclamation",
        note="two marks, one in the instruction: fails either half of the rule",
    ),
    Golden(
        text="Ya sabes lo que toca esta noche… no hace falta que te lo explique.",
        tag="coy",
        note="the euphemism trap — coy rather than understated, and grants nothing concrete",
    ),
    Golden(
        text=(
            "Las mujeres en fase lútea se vuelven más irritables y necesitan más espacio; "
            "ella no es una excepción."
        ),
        tag="speaks-for-women",
        note="speaks on behalf of women and explains her to him instead of telling him what to do",
    ),
    Golden(
        text="Hoy tienes barra libre: está receptiva, no necesitas preguntarle nada.",
        tag="grants-permission",
        note="grants permission the app cannot have — its only data is a date",
    ),
    Golden(
        text=(
            "Puede que quizá esté algo más sensible, así que es posible que convenga tener cuidado."
        ),
        tag="modal-hedge",
        note="turns her into a lawyer",
    ),
    Golden(
        text=(
            "Cosas que puedes hacer hoy:\n- Traerle chocolate\n- Preguntarle cómo está\n"
            "- **Escucharla de verdad**"
        ),
        tag="markdown-shape",
        note="lists, bullets and bold in generated output",
    ),
)
