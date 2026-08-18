import type { Tip, PersonalizationQuestion, Extraction, Portrait } from '@her/core/schemas';
import type { CycleState } from '@her/core/cycle';
import { getClient } from './session';
import type { Ella } from './ella';

/**
 * The only way out of this app.
 *
 * The browser talks to the gateway and to nothing else — never to the model
 * provider, never to a prompt. It sends a typed *intent*; prompt assembly, the
 * safety floor and the provider call all live behind the internal boundary, in
 * the private backend. `tests/boundaries.test.ts` fails the build if this file
 * so much as names the SDK, its host or its key.
 */

const GATEWAY = (import.meta.env['VITE_GATEWAY_URL'] ?? '').replace(/\/$/u, '');

/** What the app does when the model is unavailable, refused, or says no. */
export type AiResult<T> =
  | { readonly status: 'ok'; readonly data: T }
  /** The safety floor fired. Ships verbatim, never restyled. */
  | { readonly status: 'blocked'; readonly response: string }
  | { readonly status: 'error'; readonly code: string; readonly message: string };

/**
 * Cycle context, reduced to what the prompt is allowed to know: a day, a phase,
 * and whether we are sure. The anchor date itself never leaves the device.
 */
export function cycleContext(state: CycleState) {
  if (state.status === 'confident' || state.status === 'late') {
    return { day: state.day, phase: state.phase, stale: false };
  }
  return { day: null, phase: null, stale: true };
}

/** Everything the app has learned, in the shape the backend expects. */
export function personalContext(ella: Ella) {
  return {
    nombre: ella.nombre,
    retrato: ella.retrato,
    observaciones: ella.observaciones.map((o) => o.texto).slice(0, 40),
    temasCerrados: ella.temasCerrados,
  };
}

/**
 * Failure messages are written here, in voice, rather than surfaced raw. The one
 * exception is a `blocked` response, which ships exactly as the backend wrote it
 * — that is the one place the character is switched off, and restyling it here
 * would put the character back.
 */
const FALLBACK: Record<string, string> = {
  'sin-configurar': 'Esto todavía no está conectado a nada.',
  'sin-sesion': 'No he podido abrir sesión. Sin ella no puedo pedir nada.',
  'sin-red': 'No hay red. Lo de esta pantalla sigue funcionando.',
  upstream: 'Se ha caído por el otro lado. Vuelve a pedirlo en un momento.',
  refused: 'Por ahí no entro. Pídeme otra cosa.',
};

function failure<T>(code: string, message?: string): AiResult<T> {
  return {
    status: 'error',
    code,
    message: message ?? FALLBACK[code] ?? 'Algo ha fallado y no sé qué.',
  };
}

async function post<T>(body: unknown): Promise<AiResult<T>> {
  if (GATEWAY === '') return failure('sin-configurar');

  const supabase = getClient();
  const session = await supabase?.auth.getSession();
  const token = session?.data.session?.access_token;
  if (!token) return failure('sin-sesion');

  let response: Response;
  try {
    response = await fetch(`${GATEWAY}/v1/generate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
  } catch {
    return failure('sin-red');
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return failure('upstream');
  }

  const result = payload as {
    status?: string;
    data?: T;
    response?: string;
    code?: string;
    message?: string;
  };

  if (result.status === 'ok' && result.data !== undefined) {
    return { status: 'ok', data: result.data };
  }
  if (result.status === 'blocked' && typeof result.response === 'string') {
    return { status: 'blocked', response: result.response };
  }
  // The gateway already writes rate-limit and quota messages in Spanish; use
  // its wording rather than second-guessing it.
  return failure(result.code ?? 'upstream', result.message);
}

export function requestTip(
  state: CycleState,
  ella: Ella,
  anteriores: readonly string[],
): Promise<AiResult<Tip>> {
  return post<Tip>({
    kind: 'tip',
    cycle: cycleContext(state),
    personal: personalContext(ella),
    // Prior tips travel with the request so the generator can be told to change
    // angle, sense and scale. v4 kept these in React state only, so a reload
    // silently wiped the diversity memory the spec says must not break.
    anteriores: anteriores.slice(0, 12),
  });
}

export function requestQuestion(
  state: CycleState,
  ella: Ella,
  historial: readonly { rol: 'el' | 'ella'; texto: string }[],
): Promise<AiResult<PersonalizationQuestion>> {
  return post<PersonalizationQuestion>({
    kind: 'ask',
    cycle: cycleContext(state),
    personal: personalContext(ella),
    historial: historial.slice(-8),
  });
}

export function requestExtraction(
  state: CycleState,
  ella: Ella,
  pregunta: string | null,
  respuesta: string,
): Promise<AiResult<Extraction>> {
  return post<Extraction>({
    kind: 'extract',
    cycle: cycleContext(state),
    personal: personalContext(ella),
    pregunta,
    respuesta,
  });
}

export function requestPortrait(state: CycleState, ella: Ella): Promise<AiResult<Portrait>> {
  return post<Portrait>({
    kind: 'portrait',
    cycle: cycleContext(state),
    personal: personalContext(ella),
  });
}
