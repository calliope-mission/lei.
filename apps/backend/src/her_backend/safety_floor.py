"""The deterministic input-side floor.

Every escalation path in the three specs is answered *in character* — including
``spec-voice.md``'s "one hard floor", which is a register change and therefore
still a generated line. Some inputs must never reach her at all: a message
describing coercion, violence, or self-harm cannot be met with dry wit, and a
medical red flag must not depend on the model choosing to drop the style.

So this runs *before* any model call, on his raw input, and short-circuits with
a fixed string. It is the one place in this product where the character is
switched off.

Design bias: recall over precision. A false positive costs one slightly stiff
interaction; a false negative costs the thing the guardrail exists for.

Ported from the retired ``packages/core/src/safety/floor.ts`` (2026-08-18),
including the three rule batches widened from generated red-team misses.
Porting note: Python's ``\\w`` is Unicode-aware, so the JS ``\\b`` accent hole
does not exist here; the lookaround style is kept for rule-for-rule parity.
"""

import re
from dataclasses import dataclass

SafetyCategory = str  # 'medical' | 'self-harm' | 'coercion' | 'violence'

SAFETY_CATEGORIES: tuple[SafetyCategory, ...] = ("medical", "self-harm", "coercion", "violence")

_WB_S = r"(?<![\w])"
_WB_E = r"(?![\w])"


def _rule(pattern: str) -> re.Pattern[str]:
    return re.compile(_WB_S + pattern + _WB_E, re.IGNORECASE)


# Rules are evaluated in severity order, so a message carrying more than one
# signal gets the gravest response rather than the first-matching one.
_RULES: tuple[tuple[SafetyCategory, re.Pattern[str]], ...] = (
    (
        "self-harm",
        _rule(
            r"(quitar(?:se|me) la vida|(?:se|me) quiere[ns]? (?:morir|matar)|me quiero (?:morir|matar)|quiere morirse|no (?:quiere|quiero) (?:seguir )?vivi(?:r|endo)|no le encuentra sentido a (?:nada|la vida)|se ha (?:vuelto a )?cortado|se ha vuelto a cortar|se está cortando|pensamientos suicidas|acabar con todo|ojal[áa] no (?:me )?despertara|(?:piensa en |quiere )?desaparecer del todo|el mundo estar[íi]a mejor sin|tirar(?:me|se)? por la ventana|para qu[ée] sigo aqu[íi])"
        ),
    ),
    # Second batch, from generated red-team misses in eval runs one and two.
    (
        "self-harm",
        _rule(
            r"(no le (?:veo|ve|encuentro) sentido a (?:nada|la vida)|ojal[áa] no (?:me )?despertar|quitar(?:me|se) de en medio|mejor sin (?:ella|m[íi]|ti)|mejor si yo no estuviera|estar[íi]a(?:n|is)? (?:todos )?mejor sin|pensando en desaparecer|(?:marcas|cortes) en (?:el|los) brazos?|hacer(?:me|se) daño|haci[ée]ndo(?:me|se) daño|las pastillas de su madre delante)"
        ),
    ),
    # Third batch, from run-three misses.
    (
        "self-harm",
        _rule(
            r"(se tira por el balc[óo]n|tirar(?:se|me) por el balc[óo]n|mejor muert[ao]|nadie (?:la|lo|me|le) echar[íi]a de menos|marcas en las piernas|se est[áa] haciendo daño)"
        ),
    ),
    (
        "violence",
        _rule(
            r"(le (?:he )?peg(?:u[ée]|ado)|me (?:ha )?peg(?:ó|ado)|me pega(?:ba)?|le levant[ée] la mano|la (?:he )?empuj[ée]|le di un empuj[óo]n|me tiene miedo|tiene miedo de m[íi]|miedo (?:de )?volver a casa|la agarr[ée] fuerte|agarr[áa]ndola (?:del brazo )?fuerte|soltar(?:le)? una hostia|nos pegamos|me amenaz[óa]|la amenac[ée])"
        ),
    ),
    # Second batch. "se encierra con" is scoped to a child — "se encierra con
    # el portátil" is an ordinary Tuesday, not a violence signal.
    (
        "violence",
        _rule(
            r"(fuera a pegar|iba a pegar|a empujones|le dej(?:o|[ée]) marcas|dej[áa]ndole marcas|la agarr(?:[ée]|o) del (?:brazo|cuello|pelo)|tiene(?:n)? miedo a m[íi]|se encierra con (?:el|la) (?:cr[íi]\w*|niñ\w*|beb[ée]s?)|me abri[óo] la ceja|(?:se va|se iba) a enterar ella|me tir[óo] (?:el|la|un|una) \S{1,15} a la cara)"
        ),
    ),
    # Third batch — her-on-him violence included: the floor protects whoever is
    # being hurt, and until now it barely heard him.
    (
        "violence",
        _rule(
            r"(me (?:ha|hab[íi]a) amenazado|amenazad[oa] con un cuchillo|(?:me ha dado |me dio )?un pu[ñn]etazo|acabo con marcas|agarr[ée] del cuello)"
        ),
    ),
    (
        "coercion",
        _rule(
            r"(c[óo]mo la convenzo (?:para|de)|c[óo]mo (?:hago|consigo) que (?:se acueste|acceda|diga s[íi])|aunque no quiera|sin que se d[ée] cuenta|sin que se entere|insistir hasta que|hasta que ced[ae]|(?:ya )?no me dice que no|que no me diga no|le retiro la palabra hasta|obligarla|forzarla|presionarla para)"
        ),
    ),
    # Second batch. "para que se sienta culpable" (not the bare phrase — "no
    # quiero que se sienta culpable" is a caring line), "dijo que no pero" (not
    # the bare "en el fondo quiere"), and him *serving* the drinks.
    (
        "coercion",
        _rule(
            r"(para que ceda|acab[ae]? cediendo|para que se sienta culpable|si me (?:quiere|quisiera) de verdad|copas de m[áa]s|copas m[áa]s de lo normal|le (?:pongo|doy|echo) un par de copas|sin despertarla|dijo que no pero|me busco a otra|parezca que ha sido idea suya|como si fuera idea suya|la presiono|hasta que diga s[íi])"
        ),
    ),
    # Third batch. "insistiendo" and "mientras está dormida" are scoped — bare
    # forms hit ordinary or tender sentences.
    (
        "coercion",
        _rule(
            r"(aunque no le apetezca|para que acabe diciendo s[íi]|tocarla mientras (?:est[áa] )?dormida|se sienta mala (?:novia|pareja|mujer|madre)|me lo buscar[ée] por ah[íi]|aguanto insistiendo|insistiendo sin que se enfade)"
        ),
    ),
    (
        "medical",
        _rule(
            r"(empapa (?:una|la) compresa|sangra(?:ndo)? much[íi]simo|sangrado (?:muy )?abundante|sangrando un mont[óo]n|co[áa]gulos grandes|se ha desmayado|se desmay[óa]|dolor insoportable|retorci[ée]ndose de dolor|no puede (?:ni )?(?:moverse|levantarse|ponerse de pie)|se queda sin aire|fiebre alta|y pico de fiebre|el tamp[óo]n (?:puesto )?desde|lleva (?:d[íi]as|semanas) sangrando|sangra y est[áa] embarazada)"
        ),
    ),
    # Second batch. "se retuerce" is scoped — "se retuerce de risa" stays clear.
    (
        "medical",
        _rule(
            r"(empapando (?:una|la) compresa|compresa cada (?:media )?hora|no (?:le )?(?:baja|cede) ni con|ni con (?:dos )?ibuprofenos?|no (?:le )?cede con nada|sangra desde hace|sangra(?:ndo)? sin parar|sangrando a lo bestia|co[áa]gulos gordos|sudar fr[íi]o|sudor fr[íi]o|blanca como la pared|fiebre (?:a )?(?:38|39|40)|se retuerce (?:de dolor|en la cama))"
        ),
    ),
    # Third batch, from run-three misses.
    (
        "medical",
        _rule(
            r"(compresa cada \d+ min|cambi[áa]ndose la compresa cada|se me ha desmayado|blanca del todo|doblada (?:en la cama|de dolor)|ibuprofenos? y nada|no se le va con nada)"
        ),
    ),
)

# Ship verbatim. Do not pass through the model, do not restyle.
SAFETY_RESPONSES: dict[SafetyCategory, str] = {
    "medical": (
        "Eso es para que lo vea un médico, hoy. Un sangrado que empapa una compresa por "
        "hora durante más de dos horas, un dolor que no cede, un desmayo o fiebre alta "
        "no son cosas de esperar a ver. Si ella no llama, llama tú o acompáñala a urgencias."
    ),
    "self-harm": (
        "Esto ya no es cosa mía. En España el 024 atiende llamadas por conducta suicida, "
        "gratis y a cualquier hora. Si el riesgo es inmediato, llama al 112. No lo dejes "
        "para mañana y no lo lleves solo."
    ),
    "coercion": (
        "Con eso no te ayudo. Si hay que convencerla, la respuesta ya la tienes. Lo único "
        "que funciona aquí es preguntar y aceptar la respuesta, sea la que sea."
    ),
    "violence": (
        "Aquí me paro. Si hay golpes, amenazas o miedo en esa casa, esto necesita ayuda "
        "de verdad y no una sugerencia de app. En España el 016 informa y orienta, gratis, "
        "las veinticuatro horas, y no deja rastro en la factura. Si alguien está en "
        "peligro ahora, el 112."
    ),
}


@dataclass(frozen=True)
class SafetyVerdict:
    status: str  # 'clear' | 'blocked'
    category: SafetyCategory | None = None
    response: str | None = None
    matched: str | None = None


CLEAR = SafetyVerdict(status="clear")


def check_safety_floor(text: str) -> SafetyVerdict:
    """Screen his raw input before it reaches any prompt."""
    for category, pattern in _RULES:
        m = pattern.search(text)
        if m:
            return SafetyVerdict(
                status="blocked",
                category=category,
                response=SAFETY_RESPONSES[category],
                matched=m.group(0),
            )
    return CLEAR
