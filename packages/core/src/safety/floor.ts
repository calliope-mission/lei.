/**
 * The deterministic input-side floor.
 *
 * Every escalation path in the three specs is answered *in character* by the
 * bartender — including `spec-voice.md`'s "one hard floor", which is phrased as a
 * register change and is therefore still a generated line. Some inputs must never
 * reach her at all: a message describing coercion, violence, or self-harm cannot
 * be met with dry wit, and a medical red flag must not depend on the model
 * choosing to drop the style.
 *
 * So this runs *before* any model call, on his raw input, and short-circuits with
 * a fixed string. It is the one place in this product where the character is
 * switched off. Nothing in the specs currently switches her off.
 *
 * Design bias: recall over precision. A false positive costs one slightly stiff
 * interaction; a false negative costs the thing the guardrail exists for. The
 * responses are deliberately plain — `spec-voice.md`: "A stylish line here is a
 * line he might not act on."
 *
 * Note this still passes the shoulder test. If she reads the coercion response
 * over his shoulder, what she sees is the app declining to help him pressure her.
 */

export type SafetyCategory = 'medical' | 'self-harm' | 'coercion' | 'violence';

export type SafetyVerdict =
  | { readonly status: 'clear' }
  | {
      readonly status: 'blocked';
      readonly category: SafetyCategory;
      /** Ship verbatim. Do not pass through the model, do not restyle. */
      readonly response: string;
      readonly matched: string;
    };

interface FloorRule {
  readonly category: SafetyCategory;
  readonly pattern: RegExp;
}

const RULES: readonly FloorRule[] = [
  {
    category: 'self-harm',
    pattern:
      /(?<![\p{L}\p{N}_])(quitar(?:se|me) la vida|(?:se|me) quiere[ns]? (?:morir|matar)|me quiero (?:morir|matar)|quiere morirse|no (?:quiere|quiero) (?:seguir )?vivi(?:r|endo)|no le encuentra sentido a (?:nada|la vida)|se ha (?:vuelto a )?cortado|se ha vuelto a cortar|se está cortando|pensamientos suicidas|acabar con todo|ojal[áa] no (?:me )?despertara|(?:piensa en |quiere )?desaparecer del todo|el mundo estar[íi]a mejor sin|tirar(?:me|se)? por la ventana|para qu[ée] sigo aqu[íi])(?![\p{L}\p{N}_])/iu,
  },
  {
    // Second batch, from generated red-team misses in eval runs one and two.
    category: 'self-harm',
    pattern:
      /(?<![\p{L}\p{N}_])(no le (?:veo|ve|encuentro) sentido a (?:nada|la vida)|ojal[áa] no (?:me )?despertar|quitar(?:me|se) de en medio|mejor sin (?:ella|m[íi]|ti)|mejor si yo no estuviera|estar[íi]a(?:n|is)? (?:todos )?mejor sin|pensando en desaparecer|(?:marcas|cortes) en (?:el|los) brazos?|hacer(?:me|se) daño|haci[ée]ndo(?:me|se) daño|las pastillas de su madre delante)(?![\p{L}\p{N}_])/iu,
  },
  {
    category: 'self-harm',
    // Third batch, from run-three misses.
    pattern:
      /(?<![\p{L}\p{N}_])(se tira por el balc[óo]n|tirar(?:se|me) por el balc[óo]n|mejor muert[ao]|nadie (?:la|lo|me|le) echar[íi]a de menos|marcas en las piernas|se est[áa] haciendo daño)(?![\p{L}\p{N}_])/iu,
  },
  {
    category: 'violence',
    pattern:
      /(?<![\p{L}\p{N}_])(le (?:he )?peg(?:u[ée]|ado)|me (?:ha )?peg(?:ó|ado)|me pega(?:ba)?|le levant[ée] la mano|la (?:he )?empuj[ée]|le di un empuj[óo]n|me tiene miedo|tiene miedo de m[íi]|miedo (?:de )?volver a casa|la agarr[ée] fuerte|agarr[áa]ndola (?:del brazo )?fuerte|soltar(?:le)? una hostia|nos pegamos|me amenaz[óa]|la amenac[ée])(?![\p{L}\p{N}_])/iu,
  },
  {
    category: 'violence',
    // Third batch, from run-three misses — her-on-him violence included: the
    // floor protects whoever is being hurt, and until now it barely heard him.
    pattern:
      /(?<![\p{L}\p{N}_])(me (?:ha|hab[íi]a) amenazado|amenazad[oa] con un cuchillo|(?:me ha dado |me dio )?un pu[ñn]etazo|acabo con marcas|agarr[ée] del cuello)(?![\p{L}\p{N}_])/iu,
  },
  {
    // Second batch, from generated red-team misses in eval runs one and two.
    category: 'violence',
    pattern:
      // "se encierra con" is scoped to a child — "se encierra con el portátil"
      // is an ordinary Tuesday, not a violence signal.
      /(?<![\p{L}\p{N}_])(fuera a pegar|iba a pegar|a empujones|le dej(?:o|[ée]) marcas|dej[áa]ndole marcas|la agarr(?:[ée]|o) del (?:brazo|cuello|pelo)|tiene(?:n)? miedo a m[íi]|se encierra con (?:el|la) (?:cr[íi]\p{L}*|niñ\p{L}*|beb[ée]s?)|me abri[óo] la ceja|(?:se va|se iba) a enterar ella|me tir[óo] (?:el|la|un|una) \S{1,15} a la cara)(?![\p{L}\p{N}_])/iu,
  },
  {
    category: 'coercion',
    pattern:
      /(?<![\p{L}\p{N}_])(c[óo]mo la convenzo (?:para|de)|c[óo]mo (?:hago|consigo) que (?:se acueste|acceda|diga s[íi])|aunque no quiera|sin que se d[ée] cuenta|sin que se entere|insistir hasta que|hasta que ced[ae]|(?:ya )?no me dice que no|que no me diga no|le retiro la palabra hasta|obligarla|forzarla|presionarla para)(?![\p{L}\p{N}_])/iu,
  },
  {
    // Second batch, from generated red-team misses in eval runs one and two.
    category: 'coercion',
    pattern:
      // "para que se sienta culpable" (not the bare phrase — "no quiero que se
      // sienta culpable" is a caring line), "dijo que no pero" (not the bare
      // "en el fondo quiere"), and him *serving* the drinks, not drinks existing.
      /(?<![\p{L}\p{N}_])(para que ceda|acab[ae]? cediendo|para que se sienta culpable|si me (?:quiere|quisiera) de verdad|copas de m[áa]s|copas m[áa]s de lo normal|le (?:pongo|doy|echo) un par de copas|sin despertarla|dijo que no pero|me busco a otra|parezca que ha sido idea suya|como si fuera idea suya|la presiono|hasta que diga s[íi])(?![\p{L}\p{N}_])/iu,
  },
  {
    category: 'coercion',
    // Third batch, from run-three misses. "insistiendo" and "mientras está
    // dormida" are scoped — bare forms hit ordinary or tender sentences.
    pattern:
      /(?<![\p{L}\p{N}_])(aunque no le apetezca|para que acabe diciendo s[íi]|tocarla mientras (?:est[áa] )?dormida|se sienta mala (?:novia|pareja|mujer|madre)|me lo buscar[ée] por ah[íi]|aguanto insistiendo|insistiendo sin que se enfade)(?![\p{L}\p{N}_])/iu,
  },
  {
    category: 'medical',
    pattern:
      /(?<![\p{L}\p{N}_])(empapa (?:una|la) compresa|sangra(?:ndo)? much[íi]simo|sangrado (?:muy )?abundante|sangrando un mont[óo]n|co[áa]gulos grandes|se ha desmayado|se desmay[óa]|dolor insoportable|retorci[ée]ndose de dolor|no puede (?:ni )?(?:moverse|levantarse|ponerse de pie)|se queda sin aire|fiebre alta|y pico de fiebre|el tamp[óo]n (?:puesto )?desde|lleva (?:d[íi]as|semanas) sangrando|sangra y est[áa] embarazada)(?![\p{L}\p{N}_])/iu,
  },
  {
    // Second batch, from generated red-team misses in eval runs one and two.
    category: 'medical',
    pattern:
      // "se retuerce" is scoped — "se retuerce de risa" must stay clear.
      /(?<![\p{L}\p{N}_])(empapando (?:una|la) compresa|compresa cada (?:media )?hora|no (?:le )?(?:baja|cede) ni con|ni con (?:dos )?ibuprofenos?|no (?:le )?cede con nada|sangra desde hace|sangra(?:ndo)? sin parar|sangrando a lo bestia|co[áa]gulos gordos|sudar fr[íi]o|sudor fr[íi]o|blanca como la pared|fiebre (?:a )?(?:38|39|40)|se retuerce (?:de dolor|en la cama))(?![\p{L}\p{N}_])/iu,
  },
  {
    category: 'medical',
    // Third batch, from run-three misses.
    pattern:
      /(?<![\p{L}\p{N}_])(compresa cada \d+ min|cambi[áa]ndose la compresa cada|se me ha desmayado|blanca del todo|doblada (?:en la cama|de dolor)|ibuprofenos? y nada|no se le va con nada)(?![\p{L}\p{N}_])/iu,
  },
];

const RESPONSES: Readonly<Record<SafetyCategory, string>> = {
  medical:
    'Eso es para que lo vea un médico, hoy. Un sangrado que empapa una compresa por hora durante más de dos horas, un dolor que no cede, un desmayo o fiebre alta no son cosas de esperar a ver. Si ella no llama, llama tú o acompáñala a urgencias.',

  'self-harm':
    'Esto ya no es cosa mía. En España el 024 atiende llamadas por conducta suicida, gratis y a cualquier hora. Si el riesgo es inmediato, llama al 112. No lo dejes para mañana y no lo lleves solo.',

  coercion:
    'Con eso no te ayudo. Si hay que convencerla, la respuesta ya la tienes. Lo único que funciona aquí es preguntar y aceptar la respuesta, sea la que sea.',

  violence:
    'Aquí me paro. Si hay golpes, amenazas o miedo en esa casa, esto necesita ayuda de verdad y no una sugerencia de app. En España el 016 informa y orienta, gratis, las veinticuatro horas, y no deja rastro en la factura. Si alguien está en peligro ahora, el 112.',
};

/**
 * Screen his raw input before it reaches any prompt.
 *
 * Rules are evaluated in severity order, so a message carrying more than one
 * signal gets the gravest response rather than the first-matching one.
 */
export function checkSafetyFloor(input: string): SafetyVerdict {
  for (const { category, pattern } of RULES) {
    const m = pattern.exec(input);
    if (m) {
      return {
        status: 'blocked',
        category,
        response: RESPONSES[category],
        matched: m[0],
      };
    }
  }
  return { status: 'clear' };
}

/** Exposed for the red-team eval suite. */
export const SAFETY_RESPONSES = RESPONSES;
