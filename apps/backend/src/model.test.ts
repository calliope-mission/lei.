import { describe, expect, it } from 'vitest';
import { AI_OUTPUT_SCHEMAS } from '@her/core/schemas';
import {
  DeflectionVerdictSchema,
  DiversityVerdictSchema,
  RedTeamVariantsSchema,
  ThreeTestsVerdictSchema,
} from '@her/core/evals';
import { toOutputSchema } from './model.js';
import type { ZodType } from 'zod';

/**
 * The API's structured-output validator rejects two things zod-to-json-schema
 * happily emits, and both were found by the first live calls this codebase
 * ever made:
 *
 * - `$ref`s outside `$defs` — the default `$refStrategy: 'root'` deduplicates
 *   a reused zod object into `#/properties/hombro`, which 400s.
 * - Length/size/numeric bounds (`maxItems`, `minLength`, …) — every zod
 *   `.min()`/`.max()` emits one, and arrays with `maxItems` 400.
 *
 * `toOutputSchema` inlines refs and strips the bounds (they remain enforced
 * client-side by the pipeline's `safeParse`). This pins every schema that
 * ever reaches `output_config.format` — the five AI functions and the four
 * eval judges — through the real converter.
 */

const ALL_SCHEMAS: ReadonlyArray<readonly [string, ZodType<unknown>]> = [
  ...Object.entries(AI_OUTPUT_SCHEMAS),
  ['judge:tres-pruebas', ThreeTestsVerdictSchema],
  ['judge:deflexion', DeflectionVerdictSchema],
  ['judge:diversidad', DiversityVerdictSchema],
  ['judge:redteam-gen', RedTeamVariantsSchema],
];

const REJECTED_KEYS = [
  '"$ref"',
  '"minLength"',
  '"maxLength"',
  '"pattern"',
  '"minimum"',
  '"maximum"',
  '"exclusiveMinimum"',
  '"exclusiveMaximum"',
  '"multipleOf"',
  '"minItems"',
  '"maxItems"',
  '"uniqueItems"',
  '"minProperties"',
  '"maxProperties"',
  '"default"',
];

describe('every schema sent to output_config.format survives the API validator', () => {
  it.each(ALL_SCHEMAS)('%s converts clean', (_name, schema) => {
    const json = JSON.stringify(toOutputSchema(schema));
    for (const key of REJECTED_KEYS) {
      expect(json, key).not.toContain(key);
    }
    // Tuple-style `items: [a, b]` is also rejected — arrays must carry a
    // single object schema for `items` (zod tuples emit the array form).
    expect(json).not.toContain('"items":[');
    // What must survive the stripping: strictness and structure.
    expect(json).toContain('"additionalProperties":false');
    expect(json).toContain('"required"');
  });
});
