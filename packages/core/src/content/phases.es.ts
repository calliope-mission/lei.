import type { Phase } from '../cycle/phases.js';

/**
 * Static phase copy.
 *
 * REVIEW STATUS: voice pass done 2026-08-18, before `apps/web` rendered any of
 * this. The mechanical lint (`voice_lint.py`) was already clean on all 18
 * strings — every problem it found was one a regex cannot see, so four strings
 * were revised by hand against `voice.py`:
 *
 * - `lutea.linea` cast her as an approaching storm. The rule that outranks
 *   everything is that the joke never lands on her or her cycle, and "se acerca
 *   tormenta" is a joke about her mood wearing a weather costume. (It also
 *   collided with `brand.md`: no seasons, no weather.) `menstrual.linea` keeps
 *   "marea baja" deliberately — it describes an energy level, it does not
 *   characterise her as a force of nature.
 * - `ovulacion.aOscuras` asserted her interior three times over ("ella lo sabe
 *   antes que tú", "no quiere que la traten con delicadeza", "quiere que la
 *   deseen"). That is the availability-forecast failure the spec bans outright,
 *   and it would fail the shoulder test on its own.
 * - `folicular.aOscuras` opened by asserting her desire; the craft in the rest
 *   of it (the long build, the interrupted kiss) survived untouched.
 * - `lutea.aOscuras` said her body "tarda más en llegar" — an assertion about
 *   her plus a named act by implication.
 *
 * `porQue` was left alone: it is physiology, it lands on defending her against
 * the "she is being dramatic" reading, and it is the part of this file most
 * worth keeping. `nombre` is unchanged.
 *
 * `nombre` uses the clinical phase names. That is a deliberate amendment to
 * `CLAUDE.md`'s "no ovulation claims in any wording" — logged in
 * `product-status.md`. The names are labels for where she is in a cycle, not a
 * fertility prediction, and nothing in the app pairs them with conception advice.
 */

export interface PhaseCopy {
  readonly nombre: string;
  /** One line of register — what this week asks of him. */
  readonly linea: string;
  /** The intimacy paragraph. Suggestive ceiling; situation, not anatomy. */
  readonly aOscuras: string;
  /** The explanation. Lands on him, never on her being at fault. */
  readonly porQue: string;
}

export const PHASE_COPY_ES: Readonly<Record<Phase, PhaseCopy>> = {
  menstrual: {
    nombre: 'Menstrual',
    linea: 'Marea baja. Ofrece, no preguntes.',
    aOscuras:
      'El deseo se apaga en la mayoría y se vuelve extrañamente ruidoso en algunas, y no te toca a ti adivinar cuál. Ofrece calor sin agenda y deja que ella te diga dónde está la línea. Que la abracen sin esperar nada es, esta semana, lo más erótico disponible.',
    porQue:
      'El estrógeno y la progesterona caen a la vez y el endometrio se desprende. Ambas hormonas están en su punto más bajo de todo el ciclo, y por eso la energía, el ánimo y la tolerancia al dolor están por los suelos. Las prostaglandinas provocan las contracciones que causan el dolor, y explican por qué algunas lo sienten en la lumbar y en el estómago. El hierro baja con la pérdida de sangre: el cansancio es fisiológico, no actitud. Hacia el final del sangrado el estrógeno vuelve a subir y la niebla se levanta.',
  },
  folicular: {
    nombre: 'Folicular',
    linea: 'Vuelven a encenderse las luces.',
    aOscuras:
      'Semana de perseguir en vez de acomodar. Juega. Tómate tiempo. Es la semana de la construcción larga, del beso interrumpido, de lo que empiezas y deliberadamente no terminas.',
    porQue:
      'La hormona foliculoestimulante sube y los ovarios maduran folículos, cada uno de los cuales produce estrógeno. El estrógeno asciende y es, francamente, una buena droga: sube la serotonina, mejora la fluidez verbal, levanta el ánimo y afina la piel. La energía y la fuerza física suben con él, y por eso los proyectos nuevos salen bien ahora. La confianza y la apertura a lo nuevo alcanzan su punto alto junto a la hormona. Esto es la subida, no la cumbre.',
  },
  ovulacion: {
    nombre: 'Ovulación',
    linea: 'Mediodía. Sé concreto.',
    aOscuras:
      'Semana de ir de frente. Directo, presente, y que la seguridad se te note en el cuerpo en vez de anunciarla. La delicadeza calculada aquí sobra; lo que no sobra es que se vea que la miras a ella y no al calendario.',
    porQue:
      'Un pico de hormona luteinizante rompe el folículo dominante y libera el óvulo. El estrógeno culmina justo antes y la testosterona alcanza su máximo mensual: juntos producen el pico de libido, confianza y energía social. Está en su momento más fluido verbalmente y más capaz físicamente. Además está más sensible a ser mirada. El resplandor abarca varios días a cada lado. Y luego para, de golpe.',
  },
  lutea: {
    nombre: 'Lútea',
    linea: 'Todo cuesta un poco más. Quítale peso, no se lo añadas.',
    aOscuras:
      'Todo va más despacio, y despacio no es desinterés: son dos cosas distintas y sólo una de las dos es problema tuyo. Baja el ritmo, sé cálido, baja las apuestas. Piel, peso, silencio. Nada que parezca una evaluación de desempeño.',
    porQue:
      'El folículo roto se convierte en cuerpo lúteo y produce progesterona, la hormona dominante de esta fase. La progesterona es sedante, sube ligeramente la temperatura y trabaja contra el estrógeno, así que el ánimo y la energía se van hacia abajo. El metabolismo se acelera y el apetito sube: los antojos son reales, no un fallo de voluntad. En los últimos tres o cuatro días, progesterona y estrógeno se desploman y la serotonina cae con ellos. Ese desplome es el mecanismo del síndrome premenstrual.',
  },
};

/**
 * What the app says when it does not know where she is.
 *
 * The counterpart to "tendencies, never predictions": an anchor too old to
 * extrapolate from produces an admission, not a confident guess. No such state
 * existed in the prototype or in any spec — v4 always rendered a day number.
 */
export const STALE_COPY_ES = {
  titulo: 'No lo sé.',
  cuerpo:
    'La última fecha que tengo se ha quedado vieja, y a partir de aquí estaría inventando. Pregúntale cuándo le vino por última vez y vuelve a apuntarlo. Preguntar no es meterse: es lo contrario.',
} as const;
