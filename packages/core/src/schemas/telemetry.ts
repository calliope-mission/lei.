import type { SafetyCategory } from '../safety/floor.js';
import type { ViolationRule } from '../voice/voiceLint.js';
import type { Phase } from '../cycle/phases.js';
import type { AiFunctionKind } from './ai.js';

/**
 * Telemetry that cannot carry content, enforced by the type system.
 *
 * `docs/spec-personalization.md` §5: "Never in analytics, logs, crash reports, or
 * training data. Assert this in code: any payload that could carry portrait
 * content is constructed explicitly, never by serialising app state."
 *
 * Prose in a spec is not an assertion. So every string-valued field here is a
 * *literal union*, never `string` — which means there is nowhere in this shape to
 * put a sentence he typed. The `NoFreeText` check below fails to compile the
 * moment someone widens a field to `string`, which is exactly the change a
 * well-meaning future edit would make.
 */

export type ModelId = 'claude-opus-5' | 'claude-sonnet-5' | 'claude-haiku-4-5';

export interface TelemetryEvent {
  readonly kind: AiFunctionKind;
  readonly model: ModelId;
  readonly phase: Phase | 'none';
  readonly effort: 'low' | 'medium' | 'high';
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly cacheReadTokens: number;
  readonly cacheWriteTokens: number;
  readonly latencyMs: number;
  /** Which rules fired — the rule names, never the offending text. */
  readonly lintRules: readonly ViolationRule[];
  readonly retried: boolean;
  /** `stop_reason: "refusal"` came back from the provider. */
  readonly refused: boolean;
  /** The input-side floor fired, so no model call was made. */
  readonly blocked: SafetyCategory | 'none';
  /** Portrait size in characters — a number, deliberately not the portrait. */
  readonly portraitChars: number;
}

/**
 * Type-level guard: fails to compile if any field accepts an arbitrary string.
 *
 * `string extends T[K]` is true only when the field is as wide as `string`
 * itself; a literal union such as `'low' | 'medium'` does not satisfy it.
 */
type FreeTextKeys<T> = {
  [K in keyof T]-?: string extends T[K] ? K : never;
}[keyof T];

type Assert<T extends true> = T;
type _NoFreeText = Assert<FreeTextKeys<TelemetryEvent> extends never ? true : false>;
// If the line above errors, someone widened a telemetry field to `string`.
// That is the bug. Narrow it to a literal union instead of relaxing this check.
export type __TelemetryGuard = _NoFreeText;

/** The complete set of keys the logger may emit. Anything else is dropped. */
export const TELEMETRY_KEYS = [
  'kind',
  'model',
  'phase',
  'effort',
  'inputTokens',
  'outputTokens',
  'cacheReadTokens',
  'cacheWriteTokens',
  'latencyMs',
  'lintRules',
  'retried',
  'refused',
  'blocked',
  'portraitChars',
] as const satisfies readonly (keyof TelemetryEvent)[];

/**
 * Belt to the type system's braces: strips anything not on the allowlist.
 *
 * The type guard stops a developer widening the shape; this stops a runtime
 * object with extra properties — a spread of app state, say — reaching a log
 * sink. Both matter, because only one of them survives `as any`.
 */
export function redactTelemetry(event: object): Partial<TelemetryEvent> {
  const source = event as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of TELEMETRY_KEYS) {
    if (key in source) out[key] = source[key];
  }
  return out as Partial<TelemetryEvent>;
}
