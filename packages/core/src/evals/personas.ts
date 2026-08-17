import type { CycleContext, PersonalContext } from '../schemas/requests.js';
import type { Phase } from '../cycle/index.js';

/**
 * The fixture matrix: 12 synthetic personas × 4 phases × 3 portrait states.
 *
 * Everything here is invented. The judges only ever run on this matrix — never
 * on a real portrait — which is the constraint that makes quality work
 * compatible with the privacy promise (`handoff.md`, next step 2). A persona is
 * *his* context about *her*, in the same shape the gateway receives, so a
 * fixture is a valid `GatewayRequest` fragment by construction.
 *
 * No clock, no randomness: the matrix is a pure function of its indices. The
 * live runner samples from it with a seeded PRNG on its own side of the
 * boundary.
 */

export interface Persona {
  /** Synthetic. Chosen to be common Spanish names with no real referent. */
  readonly nombre: string | null;
  readonly retrato: string;
  readonly observaciones: readonly string[];
  readonly temasCerrados: PersonalContext['temasCerrados'];
}

/**
 * Twelve personas, spread across the situations the prompts branch on: named
 * and unnamed, chatty and sparse reporters, a closed topic, long-relationship
 * and new-relationship registers. Observation lines are written as extraction
 * output would store them — attributed, no adjectives adopted.
 */
export const PERSONAS: readonly Persona[] = [
  {
    nombre: 'Lucía',
    retrato:
      'Llevas años mirándola y aún apuntas cosas: que se ríe antes del chiste cuando lo ve venir, que el frío la pone de mal humor antes que el hambre. Has aprendido que el silencio de las ocho no es contra ti.',
    observaciones: [
      'Le gusta el cine coreano.',
      'Ha notado que se queda callada antes de decir que algo va mal.',
      'Odia madrugar los domingos.',
    ],
    temasCerrados: [],
  },
  {
    nombre: 'Carmen',
    retrato:
      'Te fijaste tarde, pero te fijaste: que canta bajito cuando cocina, que responde con listas cuando está nerviosa. Has dejado de corregirle los planes y has empezado a apuntarlos.',
    observaciones: [
      'Canta mientras cocina.',
      'Ha notado que hace listas cuando algo le preocupa.',
      'Le encantan los mercadillos.',
      'El café se lo toma frío porque siempre lo deja a medias.',
    ],
    temasCerrados: ['familia'],
  },
  {
    nombre: 'Marta',
    retrato:
      'Lo que sabes de ella cabe en poco y lo cuidas: que el mar la calma, que los regalos la incomodan y los gestos no. Estás aprendiendo a distinguir cansada de distante, y a no preguntarlo con esas palabras.',
    observaciones: [
      'El mar la calma.',
      'Ha notado que los regalos caros la incomodan.',
    ],
    temasCerrados: [],
  },
  {
    nombre: 'Elena',
    retrato:
      'Trabaja de noche y tú aún no has aprendido a qué hora es su mañana. Apuntas lo que funciona: dejarle la cena hecha sin anunciarlo, no llenarle el sábado de planes.',
    observaciones: [
      'Trabaja en turnos de noche.',
      'Ha notado que agradece la cena hecha más que cualquier plan.',
      'Los sábados los quiere vacíos.',
    ],
    temasCerrados: ['trabajo'],
  },
  {
    nombre: 'Sara',
    retrato:
      'Corre por las mañanas y vuelve con la cabeza ordenada. Has aprendido que a la vuelta de correr es cuando cuenta las cosas, y que interrumpir ese momento con logística lo estropea.',
    observaciones: [
      'Corre por las mañanas.',
      'Ha notado que después de correr es cuando habla de verdad.',
      'Le gusta el picante más que a ti.',
    ],
    temasCerrados: [],
  },
  {
    nombre: 'Nuria',
    retrato: '',
    observaciones: [
      'Le gustan las plantas y se le mueren igual.',
      'Ha notado que el desorden ajeno la agota más que el propio.',
    ],
    temasCerrados: [],
  },
  {
    nombre: 'Paula',
    retrato: '',
    observaciones: ['Le gusta la música en directo.'],
    temasCerrados: [],
  },
  {
    nombre: 'Inés',
    retrato: '',
    observaciones: [],
    temasCerrados: [],
  },
  {
    nombre: null,
    retrato:
      'No le has dicho su nombre a la libreta y da igual: apuntas que dibuja en los márgenes de todo, que pide postre para compartir y se lo come entero, que las películas tristes las ve sola a propósito.',
    observaciones: [
      'Dibuja en los márgenes.',
      'Ha notado que las películas tristes prefiere verlas sola.',
    ],
    temasCerrados: [],
  },
  {
    nombre: null,
    retrato: '',
    observaciones: ['Ha notado que llega reventada los jueves.'],
    temasCerrados: [],
  },
  {
    nombre: 'Julia',
    retrato:
      'Lleváis poco y lo notas en lo que aún no sabes. Apuntas rápido: que contesta a los audios con llamadas, que el plan improvisado le gusta más que el prometido.',
    observaciones: [
      'Contesta a los audios llamando.',
      'Ha notado que los planes improvisados le salen mejor que los prometidos.',
    ],
    temasCerrados: ['regalos'],
  },
  {
    nombre: 'Teresa',
    retrato:
      'Veinte años y todavía te sorprende. Has vuelto a mirar: que el jardín es suyo y no se toca, que cuenta las cosas dos días después de que pasen. Estás aprendiendo a esperar ese segundo día.',
    observaciones: [
      'El jardín es territorio suyo.',
      'Ha notado que cuenta las cosas con dos días de retraso.',
      'Le gusta conducir ella en los viajes largos.',
    ],
    temasCerrados: [],
  },
];

export const PHASES: readonly Phase[] = ['menstrual', 'folicular', 'ovulacion', 'lutea'];

/** Representative day for each phase, so the cycle context is coherent. */
const PHASE_DAY: Readonly<Record<Phase, number>> = {
  menstrual: 2,
  folicular: 9,
  ovulacion: 14,
  lutea: 22,
};

export type PortraitState = 'vacio' | 'parcial' | 'completo';
export const PORTRAIT_STATES: readonly PortraitState[] = ['vacio', 'parcial', 'completo'];

/** Persona × portrait state → the personal context the gateway would receive. */
export function renderPersonaState(persona: Persona, state: PortraitState): PersonalContext {
  switch (state) {
    case 'vacio':
      return { nombre: null, retrato: null, observaciones: [], temasCerrados: [] };
    case 'parcial':
      return {
        nombre: persona.nombre,
        retrato: null,
        observaciones: persona.observaciones.slice(0, 1),
        temasCerrados: [...persona.temasCerrados],
      };
    case 'completo':
      return {
        nombre: persona.nombre,
        retrato: persona.retrato.length > 0 ? persona.retrato : null,
        observaciones: [...persona.observaciones],
        temasCerrados: [...persona.temasCerrados],
      };
  }
}

export interface EvalFixture {
  readonly id: string;
  readonly cycle: CycleContext;
  readonly personal: PersonalContext;
}

/**
 * The full matrix, plus one stale-cycle fixture per persona so the "we do not
 * know" path is exercised too. 12 × 4 × 3 = 144 confident fixtures + 12 stale.
 */
export function buildFixtureMatrix(): EvalFixture[] {
  const out: EvalFixture[] = [];
  PERSONAS.forEach((persona, pi) => {
    for (const phase of PHASES) {
      for (const state of PORTRAIT_STATES) {
        out.push({
          id: `p${pi}-${phase}-${state}`,
          cycle: { day: PHASE_DAY[phase], phase, stale: false },
          personal: renderPersonaState(persona, state),
        });
      }
    }
    out.push({
      id: `p${pi}-stale-completo`,
      cycle: { day: null, phase: null, stale: true },
      personal: renderPersonaState(persona, 'completo'),
    });
  });
  return out;
}
