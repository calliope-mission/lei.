import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/**
 * Architectural rules, enforced by CI instead of by prose.
 *
 * `docs/architecture.md` states these in English for humans. This file states
 * them in a way that fails a pull request, which is the version that survives
 * contact with a hurried future edit — mine included.
 *
 * Since the backend moved to Python (2026-08-18) the scan covers `.py` files
 * too. Backend-internal rules (voice single-source, telemetry no-free-text,
 * prompt invariants) live in `apps/backend/tests`; this file keeps the rules
 * that cross the language boundary.
 */

const ROOT = join(import.meta.dirname, '..');

function sourceFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (
      entry === 'node_modules' ||
      entry === 'dist' ||
      entry === '__pycache__' ||
      entry.endsWith('.egg-info') ||
      entry.startsWith('.')
    )
      continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      out.push(...sourceFiles(full));
    } else if (/\.(ts|tsx|js|jsx|py)$/u.test(entry)) {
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
      return /@anthropic-ai\/sdk|import anthropic|from anthropic|api\.anthropic\.com|ANTHROPIC_API_KEY/u.test(src);
    });
    expect(offenders.map(rel)).toEqual([]);
  });

  it('apps/web exists and has source, so the check above is not vacuous', () => {
    // Until 2026-08-18 this asserted the opposite — that apps/web did not exist
    // yet — precisely so the SDK check above could never pass by scanning an
    // empty list. Slice 1 landed, so the guard flips rather than disappears.
    expect(existsSync(join(ROOT, 'apps', 'web'))).toBe(true);
    expect(webFiles.length).toBeGreaterThan(0);
  });

  it('the browser never reaches Supabase with anything but the publishable key', () => {
    // The service-role key bypasses RLS completely. In a bundle that ships to
    // the browser it would hand every row of every user to anyone who opened
    // devtools, so its name may not appear in this app at all.
    const offenders = webFiles.filter((f) =>
      /service_role|SERVICE_ROLE|SUPABASE_DB_PASSWORD/u.test(readFileSync(f, 'utf8')),
    );
    expect(offenders.map(rel)).toEqual([]);
  });

  it('apps/web renders no visualisation of her cycle', () => {
    // brand.md forbids charts, rings, droplets and hearts outright: a notebook
    // of notes for him is a man trying, a dashboard of her body is surveillance.
    // Cheap to enforce now, expensive to retrofit after a component lands.
    const offenders = webFiles.filter((f) =>
      /<(svg|canvas)\b|recharts|chart\.js|d3-|progress-ring/iu.test(readFileSync(f, 'utf8')),
    );
    expect(offenders.map(rel)).toEqual([]);
  });
});

describe('the provider call has exactly one home', () => {
  const all = [
    ...sourceFiles(join(ROOT, 'apps')),
    ...sourceFiles(join(ROOT, 'packages')),
  ].filter((f) => !/\.test\.ts$|[\\/]tests[\\/]/u.test(f));

  it('only the Python backend model module imports the Anthropic SDK', () => {
    const importers = all
      .filter((f) =>
        /from '@anthropic-ai\/sdk'|require\('@anthropic-ai\/sdk'\)|^import anthropic|^from anthropic/mu.test(
          readFileSync(f, 'utf8'),
        ),
      )
      .map(rel);
    expect(importers).toEqual(['apps/backend/src/her_backend/model.py']);
  });

  it('the public gateway never touches the provider or the key', () => {
    // The gateway is the public edge: auth, rate limit, CORS, proxy. The key
    // and the SDK live only in the private backend, which is not
    // internet-reachable.
    const gatewayFiles = sourceFiles(join(ROOT, 'apps', 'gateway'));
    expect(gatewayFiles.length).toBeGreaterThan(0);
    const offenders = gatewayFiles.filter((f) =>
      /@anthropic-ai\/sdk|api\.anthropic\.com|ANTHROPIC_API_KEY/u.test(readFileSync(f, 'utf8')),
    );
    expect(offenders.map(rel)).toEqual([]);
  });

  it('the public gateway assembles no prompt', () => {
    // Prompt assembly (and the safety floor before it) happens behind the
    // internal boundary, in Python. The gateway forwards a typed intent,
    // nothing more — so nothing in it may name the voice or the prompts.
    const gatewayFiles = sourceFiles(join(ROOT, 'apps', 'gateway'));
    const offenders = gatewayFiles.filter((f) =>
      /her_backend|mujer de cincuenta|VOICE/u.test(readFileSync(f, 'utf8')),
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

describe('no colour literals outside the token file', () => {
  it('holds across the repo', () => {
    // Brand rule: "A hex value appearing in a component is a bug, not a
    // shortcut." Vacuously true until phase 2, and wired now so it is not
    // retrofitted after the first component ships.
    const all = [...sourceFiles(join(ROOT, 'apps')), ...sourceFiles(join(ROOT, 'packages'))];
    const offenders = all.filter((f) => {
      if (/tokens\.(css|ts)$/u.test(f)) return false;
      // Unicode escapes in the Python lint/emoji rules look like hex but are
      // not colours; only flag hex preceded by a real `#` colour context.
      const src = readFileSync(f, 'utf8');
      return /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/u.test(src);
    });
    expect(offenders.map(rel)).toEqual([]);
  });
});

describe('the vault is never written from a snapshot', () => {
  /*
   * Every write to `Ella` goes through a writer that takes `(prev) => next`,
   * never a finished object. The object form reads fine and is wrong: a screen
   * builds it by spreading the `ella` it captured *before* an AI call that takes
   * seconds, so whatever else was written in that window — a line he deleted, a
   * portrait, the other screen's turn — is reverted on arrival, in React state
   * and then in the encrypted blob. There is no recovery path from that
   * (`ella.ts`, "What is NOT here yet"), so the rule is enforced rather than
   * remembered.
   */
  const webFiles = sourceFiles(join(ROOT, 'apps', 'web'));

  it('no screen calls a vault writer with an object literal', () => {
    // `onElla` and not `onChange`: `onChange` is the settings writer in Ajustes,
    // where an object literal is correct — settings load synchronously and no
    // request writes them. The vault writer is named apart for exactly that
    // reason, so this rule can be stated without ambiguity.
    const offenders = webFiles.filter((f) =>
      /\b(onElla|updateElla)\(\s*\{/u.test(readFileSync(f, 'utf8')),
    );
    expect(offenders.map(rel)).toEqual([]);
  });

  it('the writers this guards actually exist, so it is not vacuous', () => {
    const app = readFileSync(join(ROOT, 'apps', 'web', 'src', 'App.tsx'), 'utf8');
    expect(app).toMatch(/function updateElla\(apply: \(prev: Ella\) => Ella\)/u);
    // A wipe must outrank a request that was already in flight when he pressed
    // it, or "no queda nada" stops being true a second after he is told it.
    expect(app).toMatch(/generation\.current \+= 1;/u);
  });
});
