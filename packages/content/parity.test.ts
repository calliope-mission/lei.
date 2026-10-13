import { expect, test } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The three languages share one key set, file by file. Arrays are walked by
 * index so a corpus that is one entry short in one language fails here too;
 * schema.test.ts checks the ids themselves.
 */

const HERE = import.meta.dirname;
const LANGS = ['es', 'en', 'it'] as const;

function paths(node: unknown, prefix = ''): string[] {
  if (typeof node !== 'object' || node === null) return [prefix];
  return Object.entries(node)
    .flatMap(([k, v]) => paths(v, prefix ? `${prefix}.${k}` : k))
    .sort();
}

const load = (lang: string, file: string): unknown => JSON.parse(readFileSync(join(HERE, lang, file), 'utf8'));

const files = readdirSync(join(HERE, 'es')).filter((f) => f.endsWith('.json'));

test('es/ holds the six content files', () => {
  expect(files.sort()).toEqual(['bed.json', 'chat.json', 'consent.json', 'moves.json', 'phases.json', 'ui.json']);
});

test.each(files)('%s: es/en/it share one key set', (file) => {
  const es = paths(load('es', file));
  for (const lang of LANGS) expect(paths(load(lang, file)), lang).toEqual(es);
});

test('every language has the same file set', () => {
  for (const lang of LANGS) {
    expect(readdirSync(join(HERE, lang)).filter((f) => f.endsWith('.json')).sort(), lang).toEqual(files.sort());
  }
});
