import { describe, expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import schema from './schema.json';

/**
 * Every content file validates against schema.json, and the corpus files
 * agree across languages on the things the rotation and the consent
 * receipts key on: ids, bands, kinds, versions.
 *
 * The checker below covers the JSON Schema subset schema.json is allowed to
 * use (listed in its description). It is ~50 lines so the schema stays the
 * single source of truth without pulling ajv into the workspace.
 */

const LANGS = ['es', 'en', 'it'] as const;
const FILES = ['ui', 'phases', 'moves', 'bed', 'chat', 'consent'] as const;

type Schema = Record<string, unknown>;
const defs = schema.definitions as Record<string, Schema>;

const load = (lang: string, file: string): unknown =>
  JSON.parse(readFileSync(join(import.meta.dirname, lang, `${file}.json`), 'utf8'));

function deref(s: Schema): Schema {
  const ref = s['$ref'];
  if (typeof ref !== 'string') return s;
  const name = ref.replace('#/definitions/', '');
  const target = defs[name];
  if (!target) throw new Error(`unknown $ref ${ref}`);
  return deref(target);
}

function validate(value: unknown, raw: Schema, path: string, errors: string[]): void {
  const s = deref(raw);
  const fail = (msg: string): void => {
    errors.push(`${path}: ${msg}`);
  };

  if (Array.isArray(s['anyOf'])) {
    const branches = s['anyOf'] as Schema[];
    if (!branches.some((b) => { const e: string[] = []; validate(value, b, path, e); return e.length === 0; })) {
      fail('matches none of anyOf');
    }
    return;
  }

  const type = s['type'];
  if (type === 'string') {
    if (typeof value !== 'string') return fail('expected string');
    if (typeof s['minLength'] === 'number' && value.length < s['minLength']) fail(`shorter than ${s['minLength']}`);
    if (typeof s['maxLength'] === 'number' && value.length > s['maxLength']) fail(`longer than ${s['maxLength']} (${value.length})`);
    if (typeof s['pattern'] === 'string' && !new RegExp(s['pattern'], 'u').test(value)) fail(`does not match ${s['pattern']}`);
    if (Array.isArray(s['enum']) && !s['enum'].includes(value)) fail(`"${value}" not in ${JSON.stringify(s['enum'])}`);
    return;
  }

  if (type === 'array') {
    if (!Array.isArray(value)) return fail('expected array');
    if (typeof s['minItems'] === 'number' && value.length < s['minItems']) fail(`fewer than ${s['minItems']} items`);
    if (typeof s['maxItems'] === 'number' && value.length > s['maxItems']) fail(`more than ${s['maxItems']} items`);
    if (s['uniqueItems'] && new Set(value.map((v) => JSON.stringify(v))).size !== value.length) fail('duplicate items');
    if (s['items']) value.forEach((v, i) => validate(v, s['items'] as Schema, `${path}[${i}]`, errors));
    return;
  }

  if (type === 'object') {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return fail('expected object');
    const obj = value as Record<string, unknown>;
    const props = (s['properties'] ?? {}) as Record<string, Schema>;
    for (const key of (s['required'] ?? []) as string[]) if (!(key in obj)) fail(`missing "${key}"`);
    for (const [key, v] of Object.entries(obj)) {
      if (s['propertyNames']) validate(key, s['propertyNames'] as Schema, `${path}.${key} (name)`, errors);
      const sub = props[key] ?? (s['additionalProperties'] === false ? undefined : (s['additionalProperties'] as Schema | undefined));
      if (sub === undefined && s['additionalProperties'] === false) fail(`unexpected "${key}"`);
      else if (sub) validate(v, sub, `${path}.${key}`, errors);
    }
    return;
  }

  throw new Error(`${path}: schema keyword set not supported (${Object.keys(s).join(', ')})`);
}

describe('every content file validates against schema.json', () => {
  for (const file of FILES) {
    for (const lang of LANGS) {
      test(`${lang}/${file}.json`, () => {
        const errors: string[] = [];
        validate(load(lang, file), { $ref: `#/definitions/${file}` }, file, errors);
        expect(errors).toEqual([]);
      });
    }
  }
});

describe('the corpus agrees across languages', () => {
  type Item = { id: string; band: string };
  const byId = (lang: string, file: string) =>
    Object.fromEntries((load(lang, file) as Item[]).map((m) => [m.id, m.band]));

  test.each(['moves', 'bed'])('%s: same ids, same band per id, no duplicate id', (file) => {
    const es = byId('es', file);
    expect(Object.keys(es).length).toBe((load('es', file) as Item[]).length);
    expect(byId('en', file)).toEqual(es);
    expect(byId('it', file)).toEqual(es);
  });

  test('consent: same kinds and versions', () => {
    const key = (lang: string) => (load(lang, 'consent') as { kind: string; version: string }[]).map((c) => `${c.kind}@${c.version}`);
    expect(key('en')).toEqual(key('es'));
    expect(key('it')).toEqual(key('es'));
  });

  test('consent: the two kinds are both present', () => {
    const kinds = (load('es', 'consent') as { kind: string }[]).map((c) => c.kind).sort();
    expect(kinds).toEqual(['her-context-to-ai', 'her-data']);
  });
});

describe('the absolute, before the language lint exists', () => {
  // The pytest lint (Phase 2) owns the full floor per language. Until then,
  // and afterwards as a second net, the two rules that outrank the voice are
  // greppable and fail here: no fertility vocabulary anywhere, and no privacy
  // claim the architecture cannot keep (architecture.md: "nobody ever sees it"
  // is false; consent copy never says "anonymous").
  const strings = (v: unknown): string[] =>
    typeof v === 'string' ? [v] : typeof v === 'object' && v !== null ? Object.values(v).flatMap(strings) : [];
  const FERTILITY = /fertil|f[ée]rtil|conce(iv|b|p)|pregnan|embaraz|gravid|incinta|ovulat(ory|ing)|\bwindow\b|\bventana\b|\bfinestra\b|libido|cervical|mucus|moco|muco\b/iu;
  const FALSE_PRIVACY = /anonym|an[óo]nim|nobody (can|ever) see|nadie (puede|podrá) ver|nessuno (può|potrà) veder/iu;

  for (const lang of LANGS) {
    test(`${lang}: no fertility vocabulary, no impossible privacy claim`, () => {
      const all = FILES.flatMap((f) => strings(load(lang, f)));
      expect(all.length).toBeGreaterThan(100);
      expect(all.filter((s) => FERTILITY.test(s))).toEqual([]);
      expect(all.filter((s) => FALSE_PRIVACY.test(s))).toEqual([]);
    });
  }
});
