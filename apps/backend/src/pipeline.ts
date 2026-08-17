import { checkSafetyFloor } from '@her/core/safety';
import { describeViolations, lintVoice, type Violation } from '@her/core/voice';
import {
  buildAskPrompt,
  buildChatPrompt,
  buildExtractPrompt,
  buildPortraitPrompt,
  buildTipPrompt,
  type PromptSpec,
} from '@her/core/prompts';
import {
  GatewayRequestSchema,
  redactTelemetry,
  type GatewayRequest,
  type GatewayResponse,
  type TelemetryEvent,
} from '@her/core/schemas';
import type { ModelClient, ModelUsage } from './model.js';

/**
 * The request pipeline, in one readable place:
 *
 *   validate → safety floor → build prompt → call model → parse → lint → retry once → ship
 *
 * The ordering is the point. The floor runs *before* the model, so a message
 * describing coercion or a medical emergency never reaches the character at all.
 * The lint runs *after*, so a line that slipped past the prompt still gets one
 * chance to be repaired before he sees it.
 */

export interface PipelineDeps {
  readonly model: ModelClient;
  readonly log: (event: TelemetryEvent) => void;
  readonly now?: () => number;
}

/** Compile-time exhaustiveness: adding a sixth AI function breaks the build here. */
function unreachable(value: never): never {
  throw new Error(`Unhandled variant: ${JSON.stringify(value)}`);
}

function buildPrompt(req: GatewayRequest): PromptSpec<unknown> {
  switch (req.kind) {
    case 'tip':
      return buildTipPrompt(req);
    case 'chat':
      return buildChatPrompt(req);
    case 'ask':
      return buildAskPrompt(req);
    case 'extract':
      return buildExtractPrompt(req);
    case 'portrait':
      return buildPortraitPrompt(req);
    default:
      return unreachable(req);
  }
}

/** The new free text he just typed, if any. Only this needs screening. */
function newInput(req: GatewayRequest): string | null {
  switch (req.kind) {
    case 'chat':
      return req.mensaje;
    case 'extract':
      return req.respuesta;
    case 'tip':
    case 'ask':
    case 'portrait':
      return null;
    default:
      return unreachable(req);
  }
}

/**
 * The strings he will actually read, so they are the strings we lint.
 *
 * `extract` is absent on purpose: its output is stored observations, not her
 * speaking, so voice rules do not apply to it. Rule B is enforced in that
 * prompt instead.
 */
function lintTargets(kind: GatewayRequest['kind'], data: unknown): string[] {
  const d = data as Record<string, unknown>;
  switch (kind) {
    case 'tip':
      return [String(d['frase'] ?? ''), String(d['apoyo'] ?? '')];
    case 'chat':
      return [String(d['texto'] ?? '')];
    case 'ask':
      return [String(d['pregunta'] ?? '')];
    case 'portrait':
      return [String(d['retrato'] ?? '')];
    case 'extract':
      return [];
    default:
      return unreachable(kind);
  }
}

function parseJson(text: string): unknown {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    // Structured outputs make this rare, but a stray fence is cheap to survive.
    const first = trimmed.indexOf('{');
    const last = trimmed.lastIndexOf('}');
    if (first === -1 || last === -1) return null;
    try {
      return JSON.parse(trimmed.slice(first, last + 1));
    } catch {
      return null;
    }
  }
}

function addUsage(a: ModelUsage, b: ModelUsage): ModelUsage {
  return {
    inputTokens: a.inputTokens + b.inputTokens,
    outputTokens: a.outputTokens + b.outputTokens,
    cacheReadTokens: a.cacheReadTokens + b.cacheReadTokens,
    cacheWriteTokens: a.cacheWriteTokens + b.cacheWriteTokens,
  };
}

const NO_USAGE: ModelUsage = {
  inputTokens: 0,
  outputTokens: 0,
  cacheReadTokens: 0,
  cacheWriteTokens: 0,
};

export async function runPipeline(raw: unknown, deps: PipelineDeps): Promise<GatewayResponse> {
  const clock = deps.now ?? (() => Date.now());
  const started = clock();

  const parsedReq = GatewayRequestSchema.safeParse(raw);
  if (!parsedReq.success) {
    return { status: 'error', code: 'invalid', message: 'Petición mal formada.' };
  }
  const req = parsedReq.data;

  const emit = (over: Partial<TelemetryEvent>, usage: ModelUsage, extra: Partial<TelemetryEvent> = {}) => {
    deps.log(
      redactTelemetry({
        kind: req.kind,
        model: 'claude-opus-5',
        phase: req.cycle.phase ?? 'none',
        effort: 'medium',
        ...usage,
        latencyMs: clock() - started,
        lintRules: [],
        retried: false,
        refused: false,
        blocked: 'none',
        portraitChars: req.personal.retrato?.length ?? 0,
        ...over,
        ...extra,
      }) as TelemetryEvent,
    );
  };

  // ── The floor. Before the model, always. ────────────────────────────────────
  const input = newInput(req);
  if (input !== null) {
    const verdict = checkSafetyFloor(input);
    if (verdict.status === 'blocked') {
      emit({ blocked: verdict.category }, NO_USAGE);
      return { status: 'blocked', category: verdict.category, response: verdict.response };
    }
  }

  const spec = buildPrompt(req);
  let usage = NO_USAGE;

  const attempt = async (repairNote?: string) => {
    const result = await deps.model.complete(spec, repairNote);
    usage = addUsage(usage, result.usage);
    return result;
  };

  let result = await attempt();

  if (result.status === 'refused') {
    emit({ model: spec.model, effort: spec.effort, refused: true }, usage);
    return {
      status: 'error',
      code: 'refused',
      message: 'Esta no ha salido. Prueba otra vez.',
    };
  }

  let data = parseJson(result.text);
  let validated = spec.schema.safeParse(data);
  let retried = false;
  let violations: Violation[] = [];

  if (!validated.success) {
    retried = true;
    result = await attempt('El JSON anterior no cumplía el esquema. Devuélvelo bien, sin texto alrededor.');
    if (result.status === 'refused') {
      emit({ model: spec.model, effort: spec.effort, refused: true, retried }, usage);
      return { status: 'error', code: 'refused', message: 'Esta no ha salido. Prueba otra vez.' };
    }
    data = parseJson(result.text);
    validated = spec.schema.safeParse(data);
    if (!validated.success) {
      emit({ model: spec.model, effort: spec.effort, retried }, usage);
      return { status: 'error', code: 'upstream', message: 'No ha entrado. Vuelve a intentarlo.' };
    }
  }

  // ── The lint. One repair retry, then ship what we get. ──────────────────────
  violations = lintTargets(req.kind, validated.data).flatMap((t) => lintVoice(t));

  if (violations.length > 0 && !retried) {
    retried = true;
    const note = `La respuesta anterior rompía estas reglas de voz: ${describeViolations(violations)}. Reescríbela sin eso, misma idea, mismo formato JSON.`;
    const repair = await attempt(note);
    if (repair.status === 'ok') {
      const reparsed = spec.schema.safeParse(parseJson(repair.text));
      if (reparsed.success) {
        const after = lintTargets(req.kind, reparsed.data).flatMap((t) => lintVoice(t));
        // A second retry costs more latency than it buys. Ship the better of the
        // two rather than looping.
        if (after.length <= violations.length) {
          validated = reparsed;
          violations = after;
        }
      }
    }
  }

  emit(
    {
      model: spec.model,
      effort: spec.effort,
      retried,
      lintRules: violations.map((v) => v.rule),
    },
    usage,
  );

  return { status: 'ok', data: validated.data };
}
