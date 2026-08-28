import { expect, test } from 'vitest';
import es from './es/ui.json';
import en from './en/ui.json';
import it from './it/ui.json';

function paths(node: unknown, prefix = ''): string[] {
  if (typeof node !== 'object' || node === null || Array.isArray(node)) return [prefix];
  return Object.entries(node)
    .flatMap(([k, v]) => paths(v, prefix ? `${prefix}.${k}` : k))
    .sort();
}

test('es/en/it ui.json share one key set', () => {
  expect(paths(en)).toEqual(paths(es));
  expect(paths(it)).toEqual(paths(es));
});
