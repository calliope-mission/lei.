import { z } from 'zod';

/**
 * Shared contracts for the AI layer.
 *
 * These are imported by both the gateway (to force and validate output) and the
 * web app (to type what it receives), so the boundary is described once. The
 * JSON Schema handed to `output_config.format` is derived from the same zod
 * object by `toOutputFormat`, so the validator and the constraint cannot drift.
 */

export const OBSERVATION_CATEGORIES = [
  'general',
  'comida',
  'musica',
  'series',
  'planes',
  'regalos',
  'humor',
  'palabras',
  'trabajo',
  'familia',
] as const;

export const CategorySchema = z.enum(OBSERVATION_CATEGORIES);
export type ObservationCategory = z.infer<typeof CategorySchema>;

/** 1 of 5: `generateAITip`. */
export const TipSchema = z
  .object({
    frase: z.string().min(1).max(120),
    apoyo: z.string().min(1).max(320),
  })
  .strict();
export type Tip = z.infer<typeof TipSchema>;

/** 2 of 5: `chatStep` — her turn in the guided conversation. */
export const ChatTurnSchema = z
  .object({
    texto: z.string().min(1).max(400),
  })
  .strict();
export type ChatTurn = z.infer<typeof ChatTurnSchema>;

/**
 * 3 of 5: `askPersonalization`.
 *
 * `tipo` is on the output rather than the input on purpose. The generator decides
 * which kind of question the moment calls for; the caller never requests a
 * "generous" question to fill a gap, because there is no gap-filling logic —
 * see `docs/spec-personalization.md` §1.
 */
export const PersonalizationQuestionSchema = z
  .object({
    pregunta: z.string().min(1).max(220),
    /** `generosa` collects nothing and is the point of the feature. */
    tipo: z.enum(['exploratoria', 'generosa']),
    /** Coarse area, so a skip can close the whole thread rather than one phrasing. */
    area: CategorySchema,
  })
  .strict();
export type PersonalizationQuestion = z.infer<typeof PersonalizationQuestionSchema>;

/**
 * 4 of 5: `extractObservations` — layer 2 of the memory architecture.
 *
 * `atribucion` is what makes Rule A enforceable downstream: a stored line knows
 * whether he said it or the app inferred it, so the tip prompt can render it as
 * "me has contado que…" rather than asserting it. `fuente` is his phrasing in
 * compressed form, kept so he can see what a line came from and correct it.
 */
export const ObservationSchema = z
  .object({
    texto: z.string().min(1).max(200),
    categoria: CategorySchema,
    atribucion: z.enum(['dicho', 'inferido']),
    fuente: z.string().min(1).max(200),
  })
  .strict();
export type Observation = z.infer<typeof ObservationSchema>;

export const ExtractionSchema = z
  .object({
    observaciones: z.array(ObservationSchema).max(6),
    /**
     * Set when the exchange should close a topic permanently — he skipped,
     * deflected, or answered thinly. `docs/spec-personalization.md` §2: the thread
     * closes, it is not deferred and not retried.
     */
    cerrarTema: CategorySchema.nullable(),
  })
  .strict();
export type Extraction = z.infer<typeof ExtractionSchema>;

/** 5 of 5: `generatePortrait`. Prose, never a data dump. */
export const PortraitSchema = z
  .object({
    retrato: z.string().min(1).max(1200),
  })
  .strict();
export type Portrait = z.infer<typeof PortraitSchema>;

export const AI_OUTPUT_SCHEMAS = {
  tip: TipSchema,
  chat: ChatTurnSchema,
  ask: PersonalizationQuestionSchema,
  extract: ExtractionSchema,
  portrait: PortraitSchema,
} as const;

export type AiFunctionKind = keyof typeof AI_OUTPUT_SCHEMAS;
