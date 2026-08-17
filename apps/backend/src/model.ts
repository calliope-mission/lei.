import Anthropic from '@anthropic-ai/sdk';
import { zodToJsonSchema } from 'zod-to-json-schema';
import type { PromptSpec } from '@her/core/prompts';

/**
 * The only place in the codebase that talks to Anthropic.
 *
 * Neither `apps/web` nor `apps/gateway` may import this module or the SDK —
 * `boundaries.test.ts` asserts that. The API key lives here and nowhere else,
 * which is the whole reason the private backend exists.
 */

export interface ModelUsage {
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly cacheReadTokens: number;
  readonly cacheWriteTokens: number;
}

export type ModelResult =
  | { readonly status: 'ok'; readonly text: string; readonly usage: ModelUsage }
  /**
   * `stop_reason: "refusal"` — an HTTP 200, not an error.
   *
   * Opus 5 runs safety classifiers, and this app's content is deliberately
   * intimacy-adjacent, so benign requests will occasionally trip them. Code that
   * reads `content[0]` unconditionally renders a blank card at exactly the moment
   * the product is being judged.
   */
  | { readonly status: 'refused'; readonly category: string | null; readonly usage: ModelUsage };

/** Injectable so the pipeline can be tested without a key or a network. */
export interface ModelClient {
  complete(spec: PromptSpec<unknown>, extraUser?: string): Promise<ModelResult>;
}

/**
 * Keywords the structured-output validator rejects (length, size and numeric
 * bounds). They are stripped from the wire schema and still enforced client
 * side: the pipeline `safeParse`s every response against the original zod
 * schema, with one repair retry. This mirrors what the SDK's `zodOutputFormat`
 * helper does.
 */
const UNSUPPORTED_KEYWORDS = new Set([
  'minLength',
  'maxLength',
  'pattern',
  'minimum',
  'maximum',
  'exclusiveMinimum',
  'exclusiveMaximum',
  'multipleOf',
  'minItems',
  'maxItems',
  'uniqueItems',
  'minProperties',
  'maxProperties',
  'default',
]);

/** Keys whose values are name→schema maps, where names must never be filtered. */
const SCHEMA_MAPS = new Set(['properties', '$defs', 'definitions']);

function sanitizeSchema(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(sanitizeSchema);
  if (node === null || typeof node !== 'object') return node;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(node)) {
    if (UNSUPPORTED_KEYWORDS.has(key)) continue;
    if (SCHEMA_MAPS.has(key) && value !== null && typeof value === 'object' && !Array.isArray(value)) {
      out[key] = Object.fromEntries(
        Object.entries(value as Record<string, unknown>).map(([name, sub]) => [name, sanitizeSchema(sub)]),
      );
    } else {
      out[key] = sanitizeSchema(value);
    }
  }
  return out;
}

/**
 * Zod schema → the JSON Schema handed to `output_config.format`.
 *
 * `$refStrategy: 'none'` inlines reused sub-schemas — the default ('root')
 * emits refs like `#/properties/x`, which the API rejects (refs must live
 * under `$defs`). None of our schemas are recursive, so inlining is safe.
 */
export function toOutputSchema(schema: PromptSpec<unknown>['schema']): Record<string, unknown> {
  return sanitizeSchema(
    zodToJsonSchema(schema, { target: 'jsonSchema7', $refStrategy: 'none' }),
  ) as Record<string, unknown>;
}

const EMPTY_USAGE: ModelUsage = {
  inputTokens: 0,
  outputTokens: 0,
  cacheReadTokens: 0,
  cacheWriteTokens: 0,
};

function readUsage(usage: Anthropic.Usage | undefined): ModelUsage {
  if (!usage) return EMPTY_USAGE;
  return {
    inputTokens: usage.input_tokens ?? 0,
    outputTokens: usage.output_tokens ?? 0,
    cacheReadTokens: usage.cache_read_input_tokens ?? 0,
    cacheWriteTokens: usage.cache_creation_input_tokens ?? 0,
  };
}

export function createAnthropicClient(apiKey: string): ModelClient {
  const client = new Anthropic({ apiKey });

  return {
    async complete(spec, extraUser) {
      const response = await client.beta.messages.create({
        model: spec.model,
        max_tokens: spec.maxTokens,
        // Adaptive thinking; `budget_tokens` is rejected on the 5 series, as are
        // temperature/top_p/top_k. Depth is controlled by effort alone.
        thinking: { type: 'adaptive' },
        output_config: {
          effort: spec.effort,
          format: {
            type: 'json_schema',
            schema: toOutputSchema(spec.schema),
          },
        },
        // Server-side fallback by refusal category rather than a pinned model, so
        // there is no migration owed when a pinned fallback is deprecated.
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system: [
          {
            type: 'text',
            text: spec.system,
            // The cache breakpoint. `spec.system` is byte-identical per kind —
            // `functions.test.ts` asserts it — so this is a read on every call
            // after the first.
            cache_control: { type: 'ephemeral' },
          },
        ],
        messages: [
          { role: 'user', content: spec.user },
          // Voice re-injection for the repair retry, appended *after* the turn so
          // the cached prefix survives. Mid-conversation system messages are
          // supported on Opus 5 with no beta header.
          ...(extraUser ? [{ role: 'system' as const, content: extraUser }] : []),
        ],
      });

      const usage = readUsage(response.usage);

      if (response.stop_reason === 'refusal') {
        return {
          status: 'refused',
          category: response.stop_details?.category ?? null,
          usage,
        };
      }

      const text = response.content
        .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')
        .map((b) => b.text)
        .join('');

      return { status: 'ok', text, usage };
    },
  };
}
