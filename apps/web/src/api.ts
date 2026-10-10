import { bandFor, type CycleState } from '@lei/core/cycle';
import {
  AiResponseSchema,
  GenerateRequestSchema,
  type ChatTurn,
  type CycleContext,
  type Extraction,
  type GenerateRequest,
  type PersonalContext,
  type Portrait,
  type Tip,
} from '@lei/core/wire';
import type { UiKey } from './i18n';
import { getSession } from './session';
import type { Vault } from './vault/vault';

/**
 * The only exit. Every model call in the app goes through `generate`, which
 * sends a typed intent — never a prompt — with the session's bearer, and
 * hands back a three-way result. A server message string is never surfaced:
 * the caller gets a code and maps it to `ui.json`, so the wording on screen
 * is always lei's, in his language.
 */

export type AiErrorCode = 'offline' | 'invalid' | 'limited' | 'unavailable' | 'upstream' | 'refused' | 'disabled' | 'no-session';

export interface OutputByKind {
  tip: Tip;
  chat: ChatTurn;
  extract: Extraction;
  portrait: Portrait;
}

export type AiResult<K extends GenerateRequest['kind'] = GenerateRequest['kind']> =
  | { readonly status: 'ok'; readonly output: OutputByKind[K]; readonly trace?: string }
  /** The safety floor: fixed plain text, rendered verbatim, no chip. */
  | { readonly status: 'blocked'; readonly category: 'medical' | 'self-harm' | 'coercion' | 'violence'; readonly text: string; readonly trace?: string }
  | AiError;

export interface AiError {
  readonly status: 'error';
  readonly code: AiErrorCode;
}

const ERROR_CODES: readonly AiErrorCode[] = ['offline', 'invalid', 'limited', 'unavailable', 'upstream', 'refused', 'disabled', 'no-session'];
const isErrorCode = (v: unknown): v is AiErrorCode => (ERROR_CODES as readonly unknown[]).includes(v);

/** HTTP status → code, for responses whose body carries no code we know. */
function codeFor(status: number): AiErrorCode {
  if (status === 400 || status === 413 || status === 422) return 'invalid';
  if (status === 401 || status === 403) return 'no-session';
  if (status === 429) return 'limited';
  if (status === 503) return 'unavailable';
  return 'upstream';
}

const error = (code: AiErrorCode): AiError => ({ status: 'error', code });

/** The line for a code. `disabled` and `no-session` have no line of their own: to him they read as unreachable. */
export function errorKey(code: AiErrorCode): UiKey {
  if (code === 'disabled' || code === 'no-session') return 'errors.unavailable';
  return `errors.${code}`;
}

export async function generate<R extends GenerateRequest>(req: R, session?: string): Promise<AiResult<R['kind']>> {
  // Validate before anything leaves the device: a malformed intent is a bug
  // here, not a round trip.
  if (!GenerateRequestSchema.safeParse(req).success) return error('invalid');
  const gateway = import.meta.env['VITE_GATEWAY_URL'] as string | undefined;
  if (!gateway) return error('disabled');

  const auth = await getSession();
  if (auth.status === 'disabled') return error('disabled');
  if (auth.status === 'offline') return error('no-session');

  let res: Response;
  try {
    res = await fetch(`${gateway}/v1/generate`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${auth.token}`,
        'content-type': 'application/json',
        // Preview tracing only: the Know Her thread id (docs/plans/evals.md).
        ...(TRACE_FEEDBACK && session ? { 'x-lei-session': session } : {}),
      },
      body: JSON.stringify(req),
    });
  } catch {
    // A fetch that throws is not proof he is offline. An unreachable gateway is
    // our problem, and "you're offline" sends him to check his wifi for a fault
    // that is ours — which is exactly what it did on 2026-09-12. Only
    // `onLine === false` is trustworthy: a browser that says offline is offline,
    // one that says online may still not reach us.
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    return error(offline ? 'offline' : 'unavailable');
  }

  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // not JSON: the status alone decides
  }

  if (!res.ok) {
    const code = (body as { code?: unknown } | null)?.code;
    return error(isErrorCode(code) ? code : codeFor(res.status));
  }

  const parsed = AiResponseSchema.safeParse(body);
  if (!parsed.success) return error('upstream');
  const data = parsed.data;
  const trace = data.trace ? { trace: data.trace } : {};
  if (data.status === 'blocked') return { status: 'blocked', category: data.category, text: data.text, ...trace };
  if (data.kind !== req.kind) return error('upstream');
  return { status: 'ok', output: data.output as OutputByKind[R['kind']], ...trace };
}

/**
 * The thumb, and only the thumb. His reason, if he wrote one, stays in the
 * vault: `docs/architecture.md` says telemetry is literals, and a sentence
 * about a tip is a sentence about her. Best effort — a rating that does not
 * arrive is not worth a line of error copy.
 */
export async function rate(rating: 'up' | 'down'): Promise<void> {
  const gateway = import.meta.env['VITE_GATEWAY_URL'] as string | undefined;
  if (!gateway) return;
  const session = await getSession();
  if (session.status !== 'ok') return;
  try {
    await fetch(`${gateway}/v1/rate`, {
      method: 'POST',
      headers: { authorization: `Bearer ${session.token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ rating }),
    });
  } catch {
    // The ratio loses one vote. He is told nothing, because nothing is owed to him here.
  }
}

/**
 * Preview with `--trace` only (docs/plans/evals.md): his thumb and his words
 * go to that reply's trace on the preview PC. In every other build this is
 * false and his reason stays in the vault, as `rate` says.
 */
export const TRACE_FEEDBACK = import.meta.env['VITE_TRACE_FEEDBACK'] === '1';

export async function feedback(trace: string, rating: 'up' | 'down' | 'none', reason?: string): Promise<void> {
  const gateway = import.meta.env['VITE_GATEWAY_URL'] as string | undefined;
  if (!TRACE_FEEDBACK || !gateway) return;
  const session = await getSession();
  if (session.status !== 'ok') return;
  try {
    await fetch(`${gateway}/v1/feedback`, {
      method: 'POST',
      headers: { authorization: `Bearer ${session.token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ trace, rating, ...(reason ? { reason: reason.slice(0, 500) } : {}) }),
    });
  } catch {
    // Best effort, like the thumb.
  }
}

/** What the model may know about where she is. The anchor date stays on the device. */
export function cycleContextOf(state: CycleState): CycleContext {
  const band = bandFor(state);
  switch (state.status) {
    case 'confident':
      return { day: Math.min(state.day, 60), phase: state.phase, band, late: false, stale: false };
    case 'late':
      return { day: Math.min(state.day, 60), phase: state.phase, band, late: true, stale: false };
    case 'stale':
      return { day: null, phase: null, band, late: false, stale: true };
    default:
      return { day: null, phase: null, band, late: false, stale: false };
  }
}

/** His account of her, capped as `spec-personalization.md` § 7 says: newest 40 lines, newest 8 closed topics. */
export function personalContextOf(vault: Vault): PersonalContext {
  return {
    name: vault.name ? vault.name.slice(0, 40) : null,
    portrait: vault.portrait ? vault.portrait.slice(0, 1600) : null,
    observations: [...vault.observations].sort((a, b) => a.at.localeCompare(b.at)).slice(-40),
    closedTopics: vault.closedTopics.slice(-8),
  };
}
