import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/**
 * Architectural rules, enforced by CI instead of by prose.
 *
 * `docs/architecture.md` states these in English for humans. This file states
 * them in a way that fails a pull request, which is the version that survives
 * contact with a hurried future edit — mine included.
 */

const ROOT = join(import.meta.dirname, '..');

function sourceFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === 'dist' || entry.startsWith('.')) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      out.push(...sourceFiles(full));
    } else if (/\.(ts|tsx|js|jsx)$/u.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

const rel = (p: string) => relative(ROOT, p).split(sep).join('/');

describe('the browser can never reach the model provider', () => {
  const webFiles = sourceFiles(join(ROOT, 'apps', 'web'));

  it('no file in apps/web imports the Anthropic SDK or names its host', () => {
    const offenders = webFiles.filter((f) => {
      const src = readFileSync(f, 'utf8');
      return /@anthropic-ai\/sdk|api\.anthropic\.com|ANTHROPIC_API_KEY/u.test(src);
    });
    expect(offenders.map(rel)).toEqual([]);
  });

  it('records that apps/web does not exist yet, so the check above is not vacuous', () => {
    // Phase 2 creates apps/web. Until then this documents *why* the assertion
    // above is trivially true, so nobody reads a green tick as proof of anything.
    const exists = existsSync(join(ROOT, 'apps', 'web'));
    expect(webFiles.length === 0 && !exists).toBe(true);
  });
});

describe('the provider call has exactly one home', () => {
  const all = [
    ...sourceFiles(join(ROOT, 'apps')),
    ...sourceFiles(join(ROOT, 'packages')),
  ].filter((f) => !f.endsWith('.test.ts'));

  it('only apps/backend/src/model.ts imports the Anthropic SDK', () => {
    const importers = all
      .filter((f) => /from '@anthropic-ai\/sdk'|require\('@anthropic-ai\/sdk'\)/u.test(readFileSync(f, 'utf8')))
      .map(rel);
    expect(importers).toEqual(['apps/backend/src/model.ts']);
  });

  it('the public gateway never touches the provider or the key', () => {
    // The gateway is the public edge: auth, rate limit, CORS, proxy. The key and
    // the SDK live only in the private backend, which is not internet-reachable.
    const gatewayFiles = sourceFiles(join(ROOT, 'apps', 'gateway'));
    expect(gatewayFiles.length).toBeGreaterThan(0);
    const offenders = gatewayFiles.filter((f) =>
      /@anthropic-ai\/sdk|api\.anthropic\.com|ANTHROPIC_API_KEY/u.test(readFileSync(f, 'utf8')),
    );
    expect(offenders.map(rel)).toEqual([]);
  });

  it('the public gateway assembles no prompt', () => {
    // Prompt assembly (and the safety floor before it) happens behind the
    // internal boundary. The gateway forwards a typed intent, nothing more.
    const gatewayFiles = sourceFiles(join(ROOT, 'apps', 'gateway'));
    const offenders = gatewayFiles.filter((f) =>
      /@her\/core\/prompts|@her\/core\/voice/u.test(readFileSync(f, 'utf8')),
    );
    expect(offenders.map(rel)).toEqual([]);
  });

  it('packages/core stays free of network and provider code', () => {
    const coreFiles = sourceFiles(join(ROOT, 'packages', 'core'));
    const offenders = coreFiles.filter((f) =>
      /@anthropic-ai\/sdk|\bfetch\(|node:https?|axios/u.test(readFileSync(f, 'utf8')),
    );
    expect(offenders.map(rel)).toEqual([]);
  });

  it('packages/core reads no clock and no environment', () => {
    // Every date arrives as an argument. This is what makes the cycle logic
    // deterministic in tests, and it is also what keeps a timestamp from being
    // interpolated into a cached system prompt by accident.
    const coreFiles = sourceFiles(join(ROOT, 'packages', 'core')).filter(
      (f) => !f.endsWith('.test.ts') && !f.endsWith('date.ts'),
    );
    const offenders = coreFiles.filter((f) =>
      /new Date\(\)|Date\.now\(\)|process\.env/u.test(readFileSync(f, 'utf8')),
    );
    expect(offenders.map(rel)).toEqual([]);
  });
});

describe('the voice has one source', () => {
  it('no prompt file hardcodes tone language of its own', () => {
    // The failure this prevents: a new AI function written in a hurry with its
    // own "be warm and witty" preamble, which then drifts from voice.es.ts.
    const promptFiles = sourceFiles(join(ROOT, 'packages', 'core', 'src', 'prompts')).filter(
      (f) => !f.endsWith('.test.ts'),
    );
    expect(promptFiles.length).toBeGreaterThan(0);

    for (const f of promptFiles) {
      const src = readFileSync(f, 'utf8');
      // A prompt file may reference VOICE; it may not restate the character.
      expect(src, rel(f)).not.toMatch(/mujer de cincuenta/u);
      expect(src, rel(f)).not.toMatch(/[Pp]ostura de barra/u);
    }
  });
});

describe('no colour literals outside the token file', () => {
  it('holds across the repo', () => {
    // Brand rule: "A hex value appearing in a component is a bug, not a
    // shortcut." Vacuously true until phase 2, and wired now so it is not
    // retrofitted after the first component ships.
    const all = [...sourceFiles(join(ROOT, 'apps')), ...sourceFiles(join(ROOT, 'packages'))];
    const offenders = all.filter((f) => {
      if (/tokens\.(css|ts)$/u.test(f)) return false;
      return /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/u.test(readFileSync(f, 'utf8'));
    });
    expect(offenders.map(rel)).toEqual([]);
  });
});
