import type { ZodType } from 'zod';
import { PASSING_ES } from '../voice/goldens.es.js';
import { VOICE } from '../voice/voice.es.js';
import type { ModelId } from '../schemas/telemetry.js';
import type { AiFunctionKind } from '../schemas/ai.js';

/**
 * Prompt assembly.
 *
 * The four-function pattern survives — warm system prompt, specific user prompt,
 * JSON-only output, one job per call — but the count does not: there are five
 * functions now (`docs/architecture.md`). What matters is that each does one job
 * and that all of them compose `VOICE` from a single source.
 *
 * Caching: `system` is byte-identical for a given kind, so it is the cached
 * prefix. Everything volatile — the day number, the portrait, his message — lives
 * in `user`, which sits after the breakpoint. Interpolating a date into `system`
 * would silently cost a cache write on every single request, so
 * `build.test.ts` asserts the system block is stable across differing contexts.
 */

export interface PromptSpec<T> {
  readonly kind: AiFunctionKind;
  readonly model: ModelId;
  readonly effort: 'low' | 'medium' | 'high';
  readonly maxTokens: number;
  /** Stable per kind. Carries the cache breakpoint. */
  readonly system: string;
  /** Volatile. Never cached. */
  readonly user: string;
  readonly schema: ZodType<T>;
}

/**
 * Few-shot block, built from the *passing* goldens only.
 *
 * `FAILING_ES` is never composed into a prompt. Fresh few-shot examples beat
 * fifteen turns of gradual mush, and showing the model a bad line in the same
 * breath as a good one is a coin flip we do not need to take.
 */
export function fewShot(): string {
  const lines = PASSING_ES.map((g) => `- ${g.text}`).join('\n');
  return `Así suenas cuando aciertas:\n${lines}`;
}

/** `VOICE` + the per-surface delta + few-shot. Stable, so cacheable. */
export function systemBlock(delta: string): string {
  return `${VOICE}\n\n${delta}\n\n${fewShot()}`;
}

const JSON_ONLY =
  'Responde únicamente con el objeto JSON que te pide el esquema. Sin texto alrededor, sin explicaciones, sin bloques de código.';

export function jsonOnly(): string {
  return JSON_ONLY;
}
