import { z } from 'zod';
import { CategorySchema } from './ai.js';

/**
 * What the client sends the gateway.
 *
 * The client sends an *intent*, never a prompt. Prompt assembly happens
 * server-side from `packages/core/prompts`, so the voice cannot be tampered with
 * from the browser — that is a brand control as much as a security one.
 *
 * Note what these payloads carry: `portrait` and `observaciones` arrive in
 * plaintext. They have to — no encryption scheme lets a model write a
 * personalised tip from ciphertext. They are held for the duration of one request
 * and never persisted, never logged. The honest promise is therefore "stored only
 * in a form we can't read, sent once to write your suggestion, never kept" — not
 * "nobody ever sees it".
 */

export const PhaseSchema = z.enum(['menstrual', 'folicular', 'ovulacion', 'lutea']);

/** Layer 3 of the memory architecture: compact, capped, the only layer that reaches a prompt. */
export const PORTRAIT_MAX_CHARS = 1600;

export const CycleContextSchema = z
  .object({
    /** Absent when the cycle state is stale or unset — the prompt then says so. */
    day: z.number().int().min(1).max(60).nullable(),
    phase: PhaseSchema.nullable(),
    /** True when the anchor is too old to extrapolate from. */
    stale: z.boolean(),
  })
  .strict();
export type CycleContext = z.infer<typeof CycleContextSchema>;

export const PersonalContextSchema = z
  .object({
    /** First name or nickname only. No surnames, ever. */
    nombre: z.string().max(40).nullable(),
    /** The compact portrait prose. Hard-capped rather than allowed to grow. */
    retrato: z.string().max(PORTRAIT_MAX_CHARS).nullable(),
    /** Attributed observation lines, already trimmed to the cap by the client. */
    observaciones: z.array(z.string().max(200)).max(40),
    /** Topics permanently closed by a skip. A hard exclusion for the generator. */
    temasCerrados: z.array(CategorySchema).max(16),
  })
  .strict();
export type PersonalContext = z.infer<typeof PersonalContextSchema>;

const base = {
  cycle: CycleContextSchema,
  personal: PersonalContextSchema,
} as const;

export const TipRequestSchema = z
  .object({
    kind: z.literal('tip'),
    ...base,
    /**
     * Prior tips, so the generator can be told to change angle, sense and scale.
     * The v4 prototype held these in React state only, so a reload silently wiped
     * the diversity memory that `spec-intimacy-content-rules.md` says must not
     * break. Now client-persisted and sent explicitly.
     */
    anteriores: z.array(z.string().max(400)).max(12),
  })
  .strict();

export const ChatRequestSchema = z
  .object({
    kind: z.literal('chat'),
    ...base,
    /** Capped at 8 by the client; the gateway re-clamps. */
    historial: z
      .array(z.object({ rol: z.enum(['el', 'ella']), texto: z.string().max(2000) }).strict())
      .max(8),
    mensaje: z.string().min(1).max(2000),
  })
  .strict();

export const AskRequestSchema = z
  .object({
    kind: z.literal('ask'),
    ...base,
    /** The exchange in progress. Never a list of unfilled fields. */
    historial: z
      .array(z.object({ rol: z.enum(['el', 'ella']), texto: z.string().max(2000) }).strict())
      .max(8),
  })
  .strict();

export const ExtractRequestSchema = z
  .object({
    kind: z.literal('extract'),
    ...base,
    pregunta: z.string().max(220).nullable(),
    respuesta: z.string().max(2000),
  })
  .strict();

export const PortraitRequestSchema = z
  .object({
    kind: z.literal('portrait'),
    ...base,
  })
  .strict();

export const GatewayRequestSchema = z.discriminatedUnion('kind', [
  TipRequestSchema,
  ChatRequestSchema,
  AskRequestSchema,
  ExtractRequestSchema,
  PortraitRequestSchema,
]);
export type GatewayRequest = z.infer<typeof GatewayRequestSchema>;

/** What the gateway sends back. `blocked` is the safety floor firing. */
export const GatewayResponseSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok'), data: z.unknown() }).strict(),
  z
    .object({
      status: z.literal('blocked'),
      category: z.enum(['medical', 'self-harm', 'coercion', 'violence']),
      response: z.string(),
    })
    .strict(),
  z
    .object({
      status: z.literal('error'),
      code: z.enum(['rate-limited', 'quota-exceeded', 'refused', 'upstream', 'invalid']),
      message: z.string(),
    })
    .strict(),
]);
export type GatewayResponse = z.infer<typeof GatewayResponseSchema>;
