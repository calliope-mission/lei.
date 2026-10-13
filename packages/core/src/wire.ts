import { z } from 'zod';
import { BANDS } from './cycle/band';
import { PHASES } from './cycle/phases';

/**
 * The wire between the web and the backend, in English names, mirroring
 * `apps/backend/src/lei/schemas.py`. The client sends an intent, never a
 * prompt. Personal context travels in plaintext for one request and is never
 * stored server-side; the anchor date never leaves the device — only day,
 * phase and band do.
 *
 * `jitless` is set for the browser's sake, not for speed. Zod 4 probes for a
 * usable `new Function` to compile faster parsers; the probe is wrapped in a
 * try/catch, so under our `script-src 'self'` it fails harmlessly and zod
 * falls back — but the browser still files a `securitypolicyviolation` on
 * every page load. A CSP report stream full of a violation we expect is a
 * report stream nobody reads, so the probe is skipped instead.
 * `scripts/csp_check.mjs` is what found it and is what keeps it fixed.
 */
z.config({ jitless: true });

export const LangSchema = z.enum(['es', 'en', 'it']);
export const PhaseSchema = z.enum(PHASES);
export const BandSchema = z.enum(BANDS);
export const CategorySchema = z.enum([
  'general',
  'food',
  'music',
  'series',
  'events',
  'surprises',
  'memes',
  'phrases',
]);
export const AttributionSchema = z.enum(['said', 'inferred']);

export const ObservationSchema = z.strictObject({
  id: z.string().min(1),
  text: z.string().min(1).max(200),
  category: CategorySchema,
  attribution: AttributionSchema,
  /** His phrasing, compressed, so he can see where a line came from. */
  source: z.string().max(200),
  at: z.string(),
});

export const PersonalContextSchema = z.strictObject({
  name: z.string().max(40).nullable(),
  portrait: z.string().max(1600).nullable(),
  observations: z.array(ObservationSchema).max(40),
  closedTopics: z.array(CategorySchema).max(8),
});

export const CycleContextSchema = z.strictObject({
  day: z.int().min(1).max(60).nullable(),
  phase: PhaseSchema.nullable(),
  band: BandSchema,
  late: z.boolean(),
  stale: z.boolean(),
});

const ChatMessageSchema = z.strictObject({
  role: z.enum(['him', 'her']),
  text: z.string().max(2000),
});

export const TipRequestSchema = z.strictObject({
  kind: z.literal('tip'),
  lang: LangSchema,
  cycle: CycleContextSchema,
  personal: PersonalContextSchema,
  /** Prior tips, so the model can be told to change angle, sense and scale. */
  previous: z.array(z.string().max(400)).max(12),
  /** Today's generic hero: "he already saw this, don't paraphrase it". */
  shownGeneric: z.array(z.string().max(400)).max(2),
});

export const ChatRequestSchema = z.strictObject({
  kind: z.literal('chat'),
  lang: LangSchema,
  cycle: CycleContextSchema,
  personal: PersonalContextSchema,
  history: z.array(ChatMessageSchema).max(8),
  message: z.string().min(1).max(2000),
});

export const ExtractRequestSchema = z.strictObject({
  kind: z.literal('extract'),
  lang: LangSchema,
  personal: PersonalContextSchema,
  question: z.string().max(400).nullable(),
  answer: z.string().max(2000),
});

export const PortraitRequestSchema = z.strictObject({
  kind: z.literal('portrait'),
  lang: LangSchema,
  personal: PersonalContextSchema,
});

export const GenerateRequestSchema = z.discriminatedUnion('kind', [
  TipRequestSchema,
  ChatRequestSchema,
  ExtractRequestSchema,
  PortraitRequestSchema,
]);

export const TipSchema = z.strictObject({
  title: z.string().min(1).max(60),
  body: z.string().min(1).max(320),
  tags: z.array(z.string()).max(2),
});

export const ChatTurnSchema = z.strictObject({
  text: z.string().min(1).max(400),
  deflect: z.boolean(),
  closeTopic: CategorySchema.nullable(),
});

export const ExtractionSchema = z.strictObject({
  observations: z
    .array(
      z.strictObject({
        text: z.string().min(1).max(200),
        category: CategorySchema,
        attribution: AttributionSchema,
        source: z.string().max(200),
      }),
    )
    .max(6),
  closeTopic: CategorySchema.nullable(),
});

export const PortraitSchema = z.strictObject({
  text: z.string().min(1).max(1200),
});

/** `generated` is the Art. 50(2) machine-readable marker; see the backend's OkResponse. */
/** Preview tracing only: the root span id, so a thumb can find its trace (docs/plans/evals.md). */
const TraceSchema = z.string().regex(/^[0-9a-f]{16}$/u).optional();

const ok = <K extends string, O extends z.ZodType>(kind: K, output: O) =>
  z.strictObject({ status: z.literal('ok'), kind: z.literal(kind), generated: z.literal(true), output, trace: TraceSchema });

/** `blocked` is the safety floor: fixed plain text, no voice, still HTTP 200. */
export const AiResponseSchema = z.union([
  ok('tip', TipSchema),
  ok('chat', ChatTurnSchema),
  ok('extract', ExtractionSchema),
  ok('portrait', PortraitSchema),
  z.strictObject({
    status: z.literal('blocked'),
    category: z.enum(['medical', 'self-harm', 'coercion', 'violence']),
    text: z.string(),
    trace: TraceSchema,
  }),
]);

export type Lang = z.infer<typeof LangSchema>;
export type Category = z.infer<typeof CategorySchema>;
export type Attribution = z.infer<typeof AttributionSchema>;
export type Observation = z.infer<typeof ObservationSchema>;
export type PersonalContext = z.infer<typeof PersonalContextSchema>;
export type CycleContext = z.infer<typeof CycleContextSchema>;
export type TipRequest = z.infer<typeof TipRequestSchema>;
export type ChatRequest = z.infer<typeof ChatRequestSchema>;
export type ExtractRequest = z.infer<typeof ExtractRequestSchema>;
export type PortraitRequest = z.infer<typeof PortraitRequestSchema>;
export type GenerateRequest = z.infer<typeof GenerateRequestSchema>;
export type Tip = z.infer<typeof TipSchema>;
export type ChatTurn = z.infer<typeof ChatTurnSchema>;
export type Extraction = z.infer<typeof ExtractionSchema>;
export type Portrait = z.infer<typeof PortraitSchema>;
export type AiResponse = z.infer<typeof AiResponseSchema>;
