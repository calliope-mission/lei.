import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/**
 * Architectural rules, enforced by CI instead of by prose.
 *
 * `docs/architecture.md` states these in English for humans. This file states
 * them in a way that fails a pull request, which is the version that survives
 * contact with a hurried future edit — mine included.
 *
 * Ported from `main` on the rebuild (2026-08-28) and amended to the new layout:
 * apps/web (React), apps/gateway (Worker), apps/backend/src/lei (Python),
 * packages/core (pure TS), packages/content (JSON per language). Rules that
 * live inside one language stay with that language's tests (pytest owns voice
 * single-source, lint, prompt invariants); this file keeps the rules that cross
 * a boundary.
 *
 * Every rule carries an anti-vacuity guard: the directory it scans must exist
 * and hold at least one file of the kind scanned, so a rule can never pass by
 * scanning nothing. Rules about files that arrive in a later phase assert the
 * parent directory instead.
 */

const ROOT = join(import.meta.dirname, '..');
const SKIP_DIRS = new Set(['node_modules', 'dist', '.venv', '__pycache__', '.wrangler']);

/** Code that ships or runs: the default scan set. */
const CODE = /\.(ts|tsx|js|jsx|mjs|cjs|py)$/u;
/** Code plus styles, markup and config — for rules where a manifest or env file is also a leak. */
const ANY = /\.(ts|tsx|js|jsx|mjs|cjs|py|css|html|json|toml|ya?ml|env|example|vars)$/u;

function walk(dir: string, ext: RegExp): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (SKIP_DIRS.has(entry) || entry.startsWith('.')) continue;
      out.push(...walk(full, ext));
    } else if (ext.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

const rel = (p: string) => relative(ROOT, p).split(sep).join('/');
const read = (p: string) => readFileSync(p, 'utf8');
const offenders = (files: string[], re: RegExp) => files.filter((f) => re.test(read(f))).map(rel);

/** The scanned directory exists and yielded files, so the rule that follows is not vacuous. */
function notVacuous(dir: string, files: string[]) {
  expect(existsSync(dir), `${rel(dir)} must exist`).toBe(true);
  expect(files.length, `${rel(dir)} must contain files to scan`).toBeGreaterThan(0);
}

const WEB = join(ROOT, 'apps', 'web');
const GATEWAY = join(ROOT, 'apps', 'gateway');
const BACKEND_PKG = join(ROOT, 'apps', 'backend', 'src', 'lei');
const CORE = join(ROOT, 'packages', 'core');
const CONTENT = join(ROOT, 'packages', 'content');

describe('the provider is reachable from exactly one place', () => {
  it('no file in apps/web, apps/gateway or packages names the Anthropic SDK, host or key', () => {
    // The browser bundle and the public edge are both readable by anyone who
    // cares to look. The SDK, the API host and the key name may exist only
    // behind the internal token, in apps/backend; a mention anywhere else is
    // either a leak or the beginning of one. Manifests and env files are
    // scanned too — a dependency line is where this usually starts.
    for (const dir of [WEB, GATEWAY, join(ROOT, 'packages')]) {
      const files = walk(dir, ANY);
      notVacuous(dir, files);
      expect(
        offenders(files, /@anthropic-ai\/sdk|import anthropic|from anthropic|api\.anthropic\.com|ANTHROPIC_API_KEY/u),
      ).toEqual([]);
    }
  });

  it('only apps/backend/src/lei/model.py imports the anthropic package', () => {
    // One import site means one place to audit request extras, caching,
    // refusal handling and the model routing table. Until Phase 3 lands the
    // module the set of importers is empty, which is a subset and passes; the
    // moment a second file imports the SDK the rule fails.
    expect(existsSync(BACKEND_PKG), 'apps/backend/src/lei must exist').toBe(true);
    const files = walk(join(ROOT, 'apps'), CODE).filter((f) => !/[\\/]tests[\\/]|\.test\.tsx?$/u.test(f));
    const importers = offenders(files, /^\s*(import anthropic\b|from anthropic\b)/mu);
    expect(importers.every((f) => f === 'apps/backend/src/lei/model.py'), importers.join(', ')).toBe(true);
  });

  it('the gateway carries no prompt and no voice material', () => {
    // The gateway is auth, quota, CORS and a proxy. Prompt assembly and the
    // safety floor live behind it, in Python, so nothing here may name the
    // voice module, the narrator or a voice constant. If the gateway ever
    // knows what lei sounds like, the boundary has moved without anyone
    // deciding it should.
    const files = walk(GATEWAY, ANY);
    notVacuous(GATEWAY, files);
    expect(offenders(files, /her_backend|lei\/voice|VOICE|mujer de cincuenta|woman in her fifties/u)).toEqual([]);
  });
});

describe('packages/core is pure', () => {
  it('has no network code and reads no clock and no environment', () => {
    // Every date arrives as an argument and every result is a function of its
    // inputs. That is what makes the cycle and rotation logic deterministic in
    // tests, and what keeps a timestamp from being interpolated into a cached
    // prompt by accident. `cycle/date.ts` owns the one clock read; tests may
    // do what they like.
    const files = walk(CORE, CODE);
    notVacuous(CORE, files);
    expect(offenders(files, /\bfetch\(|node:https?|\baxios\b/u)).toEqual([]);
    const pure = files.filter((f) => !/\.test\.tsx?$|\/cycle\/date\.ts$/u.test(rel(f)));
    expect(offenders(pure, /new Date\(\)|Date\.now\(\)|process\.env/u)).toEqual([]);
  });
});

describe('no colour literal outside the token file', () => {
  const TOKENS = join(WEB, 'src', 'styles', 'tokens.css');
  const HEX = /#[0-9a-f]{3,8}\b/giu;

  it('holds across apps/ and packages/', () => {
    // brand.md: a hex value appearing in a component is a bug, not a shortcut.
    // Tokens are the only source of colour; everything else says var(--x).
    // public/ is exempt (manifest, icons); index.html has its own rule below.
    const files = [...walk(join(ROOT, 'apps'), /\.(ts|tsx|js|jsx|py|css)$/u), ...walk(join(ROOT, 'packages'), CODE)]
      .filter((f) => rel(f) !== rel(TOKENS) && !/^apps\/web\/public\//u.test(rel(f)));
    notVacuous(join(ROOT, 'apps'), files);
    expect(offenders(files, HEX)).toEqual([]);
  });

  it('index.html carries exactly one hex, the ink token, for theme-color', () => {
    // The browser chrome cannot read CSS variables, so `<meta name="theme-color">`
    // needs a literal. It is the one exception, and it must equal --ink as
    // tokens.css defines it, so the two cannot drift apart.
    expect(existsSync(TOKENS), 'tokens.css must exist').toBe(true);
    const ink = /--ink:\s*(#[0-9a-f]{6})\b/iu.exec(read(TOKENS))?.[1];
    expect(ink, 'tokens.css must define --ink as a 6-digit hex').toBeDefined();
    const index = join(WEB, 'index.html');
    expect(existsSync(index), 'apps/web/index.html must exist').toBe(true);
    const found = (read(index).match(HEX) ?? []).map((h) => h.toLowerCase());
    expect(found).toEqual([ink!.toLowerCase()]);
  });
});

describe('no privileged key in a shipped app', () => {
  it('service_role and the database password never appear in apps/web or apps/gateway', () => {
    // The service-role key bypasses RLS completely. In a bundle or a Worker it
    // would hand every row of every user to whoever opened devtools or the
    // dashboard, so its name may not appear in either app — not even in an
    // env example. The web uses the publishable key; the Worker verifies JWTs.
    for (const dir of [WEB, GATEWAY]) {
      const files = walk(dir, ANY);
      notVacuous(dir, files);
      expect(offenders(files, /service_role|SERVICE_ROLE|SUPABASE_DB_PASSWORD/u)).toEqual([]);
    }
  });
});

describe('the app lock is a gate, not a key', () => {
  it('nothing in the vault imports the lock', () => {
    // The lock gates rendering; the vault key is a random 32 bytes that never
    // depended on it. Keeping that true matters more than it sounds: a lock
    // woven into key derivation turns "he changed his passcode" into "her
    // notes are gone", and the failure would arrive months later. The import
    // graph is the cheapest place to enforce it — an e2e can only show that
    // one path did not break the vault today.
    const vault = join(WEB, 'src', 'vault');
    expect(existsSync(vault), 'apps/web/src/vault must exist').toBe(true);
    const files = walk(vault, CODE);
    notVacuous(vault, files);
    expect(offenders(files, /from\s+['"][^'"]*lock['"]|require\(['"][^'"]*lock['"]/u)).toEqual([]);
  });
});

describe('the consent he accepted is the consent on file', () => {
  it('every shipped consent body hashes to what its versioned document records', () => {
    // The receipt in `consents` stores (kind, text_version, lang, accepted_at)
    // and never the text, so the document is the only record of what he was
    // shown. If the copy is edited without bumping the version, the receipts
    // already collected stop meaning what they say — Art. 7(1) evidence that
    // has quietly become false. The hash is what makes an edit impossible to
    // make by accident: change the body, and this fails until a v2 exists.
    for (const lang of ['es', 'en', 'it']) {
      const shipped = JSON.parse(readFileSync(join(ROOT, 'packages', 'content', lang, 'consent.json'), 'utf8')) as {
        kind: string;
        version: string;
        body: string;
      }[];
      expect(shipped.length, `${lang}: both consents ship`).toBe(2);
      for (const consent of shipped) {
        const doc = join(ROOT, 'docs', 'compliance', 'consent-texts', lang, `${consent.version}.md`);
        expect(existsSync(doc), `${lang}: ${consent.kind} ${consent.version} must have its document`).toBe(true);
        const recorded = readFileSync(doc, 'utf8').match(/[0-9a-f]{64}/gu) ?? [];
        const hash = createHash('sha256').update(consent.body, 'utf8').digest('hex');
        expect(recorded, `${lang}: ${consent.kind} body does not match ${consent.version}.md — bump the version`).toContain(hash);
      }
    }
  });
});

describe('no surface promises a privacy the architecture cannot keep', () => {
  it('nothing rendered to him or to her calls her data anonymous or unseeable', () => {
    // The portrait reaches the model in plaintext to be written at all, and
    // he can read every line of it himself. So "nobody ever sees it" is false
    // and "anonymous" is a word we have not earned; `architecture.md` says the
    // only sentence we may ship. The content JSON is held to the same rule by
    // packages/content/schema.test.ts; this covers the two surfaces that are
    // not content — the app's own source and the public page addressed to her.
    const FALSE_PRIVACY = /anonym|an[óo]nim|nobody (can|ever) see|nadie (puede|podr[áa]) ver|nessuno (pu[òo]|potr[àa]) veder/iu;
    const forHer = join(WEB, 'public', 'for-her');
    expect(existsSync(forHer), 'the page addressed to her must exist').toBe(true);
    const pages = walk(forHer, /\.html$/u);
    notVacuous(forHer, pages);
    expect(offenders(pages, FALSE_PRIVACY)).toEqual([]);
    // `signInAnonymously` and `is_anonymous` are the session's own vocabulary,
    // not a claim about her, so the app's source is checked for the sentence
    // rather than the word: a claim needs a verb.
    const src = walk(join(WEB, 'src'), CODE);
    notVacuous(join(WEB, 'src'), src);
    expect(offenders(src, /nobody (can|ever) see|nadie (puede|podr[áa]) ver|nessuno (pu[òo]|potr[àa]) veder/iu)).toEqual([]);
  });
});

describe('the product is notes for him, never a scoreboard of her', () => {
  it('no gamification vocabulary in apps/web or in any content JSON', () => {
    // CLAUDE.md: not gamified. No streaks, badges, counters, progress rings.
    // She will read this over his shoulder; a streak turns attention into a
    // score, and a score of her is surveillance. The corpus is scanned in all
    // three languages because the word is banned, not the spelling.
    const web = walk(WEB, /\.(ts|tsx|js|jsx|css|html|json)$/u);
    notVacuous(WEB, web);
    const content = walk(CONTENT, /\.json$/u);
    notVacuous(CONTENT, content);
    const banned = /\b(streak|racha|striscia|badge|insignia|progress ring|leaderboard)\b/iu;
    expect(offenders([...web, ...content], banned)).toEqual([]);
  });

  it('apps/web pulls in no chart library', () => {
    // The dial and the loader are hand-drawn from tokens. A chart library is
    // how a dashboard of her body arrives one helpful PR at a time.
    const files = walk(WEB, ANY);
    notVacuous(WEB, files);
    expect(offenders(files, /recharts|chart\.js|d3-|victory|nivo/u)).toEqual([]);
  });
});

describe('the three languages ship the same content', () => {
  it('packages/content/{es,en,it} contain the same set of file names', () => {
    // A file missing in one language is a screen that renders keys instead of
    // words for a third of the users. Key parity inside each file is checked
    // by the web's i18n test; this rule keeps the file set itself equal.
    const dirs = ['es', 'en', 'it'].map((l) => join(CONTENT, l));
    for (const d of dirs) expect(existsSync(d), `${rel(d)} must exist`).toBe(true);
    const names = dirs.map((d) => walk(d, /\.json$/u).map((f) => relative(d, f).split(sep).join('/')).sort());
    expect(names[1]).toEqual(names[0]);
    expect(names[2]).toEqual(names[0]);
  });
});

describe('nothing logs a body', () => {
  const lines = (f: string) => read(f).split('\n');

  it('the gateway never passes a body or request to console', () => {
    // Worker logs leave our hands the moment they are written. A request body
    // holds her name, her day and his notes in plaintext for that one hop, so
    // no log line may receive the body, the request, or a `req` alias.
    const dir = join(GATEWAY, 'src');
    const files = walk(dir, CODE);
    notVacuous(dir, files);
    const hits = files.filter((f) =>
      lines(f).some((l) => /console\.(log|info|warn|error|debug)\([^)]*\b(body|request|req)\b/u.test(l)),
    );
    expect(hits.map(rel)).toEqual([]);
  });

  it('no module under apps/backend/src/lei logs a body', () => {
    // The backend is the one process that sees her plaintext, for one request.
    // Telemetry is enums and numbers; a log line that mentions a body is the
    // start of a retention we promised does not exist.
    const files = walk(BACKEND_PKG, /\.py$/u);
    notVacuous(BACKEND_PKG, files);
    const hits = files.filter((f) =>
      lines(f).some((l) => (l.includes('logger.') || l.includes('logging.') || l.includes('print(')) && l.includes('body')),
    );
    expect(hits.map(rel)).toEqual([]);
  });
});

describe('the vault is never written from a snapshot', () => {
  it('no screen calls a vault writer with an object literal', () => {
    // Every write goes through a writer that takes `(prev) => next`, never a
    // finished object. The object form reads fine and is wrong: a screen
    // builds it by spreading the vault it captured *before* an AI call that
    // takes seconds, so whatever was written in that window — a line he
    // deleted, a portrait, the other screen's turn — is reverted on arrival,
    // in React state and then in the encrypted blob. There is no recovery
    // path from that, so the rule is enforced rather than remembered.
    // Enforced once apps/web/src/vault exists (Phase 1); until then the parent
    // directory must at least be there.
    const src = join(WEB, 'src');
    expect(existsSync(src), 'apps/web/src must exist').toBe(true);
    if (!existsSync(join(src, 'vault'))) return;
    const files = walk(WEB, CODE);
    notVacuous(WEB, files);
    // The writer is `update` — useVault().update, store.update, writer(). A
    // `.update({...})` chained off a PostgREST query builder is a different
    // verb: it writes a row of ciphertext the server already cannot read, and
    // what it takes is columns, not the vault. So the bare call is caught by a
    // lookbehind, and the two receivers that can hold a vault store are named.
    expect(
      offenders(files, /(?<![.\w])update\(\s*\{|\b(?:store|vault)\.update\(\s*\{/u),
    ).toEqual([]);
  });
});
