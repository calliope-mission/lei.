/**
 * Serve the production build with the headers Cloudflare Pages will send, then
 * drive the app and fail on any Content-Security-Policy violation.
 *
 * `apps/web/public/_headers` is applied by Pages and by nothing else: the Vite
 * dev server ignores it, the Playwright suites run against the dev server, and
 * so the CSP the app actually ships under has never been exercised. A policy
 * that blocks the app is invisible until the first deploy, and then it is
 * invisible to everyone except the person whose screen is blank.
 *
 * Run from the repo root:
 *   node scripts/csp_check.mjs
 *
 * It builds the app itself, with production-shaped origins, because a build
 * carrying a developer's `http://127.0.0.1` Supabase URL trips `connect-src`
 * for a reason that will not exist in production and hides the reasons that
 * will. This overwrites `apps/web/dist`, which is gitignored and rebuilt by
 * every other command anyway.
 *
 * It exits non-zero on a violation, so it can go in front of a deploy.
 */
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

/** Walk up from this file until the repo root is under foot. Works wherever it is run from. */
function repoRoot() {
  let dir = dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 6; i += 1) {
    if (existsSync(join(dir, 'apps', 'web', 'public', '_headers'))) return dir;
    dir = dirname(dir);
  }
  throw new Error('repo root not found from ' + fileURLToPath(import.meta.url));
}

const ROOT = repoRoot();
const DIST = join(ROOT, 'apps', 'web', 'dist');
const HEADERS_FILE = join(ROOT, 'apps', 'web', 'public', '_headers');
const PORT = 4178;

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};

/** The `/*` block of Pages' `_headers`, parsed rather than retyped. */
function headersFromFile() {
  const lines = readFileSync(HEADERS_FILE, 'utf8').split('\n');
  const out = {};
  let inGlob = false;
  for (const line of lines) {
    if (!line.trim()) continue;
    if (!line.startsWith(' ') && !line.startsWith('\t')) {
      inGlob = line.trim() === '/*';
      continue;
    }
    if (!inGlob) continue;
    const at = line.indexOf(':');
    if (at > 0) out[line.slice(0, at).trim()] = line.slice(at + 1).trim();
  }
  return out;
}

// Production-shaped, and deliberately not real: the check is about which
// origins the policy admits, not about reaching them.
const BUILD_ENV = {
  VITE_SUPABASE_URL: 'https://project.supabase.co',
  VITE_SUPABASE_ANON_KEY: 'sb_publishable_csp_check',
  VITE_GATEWAY_URL: 'https://gateway.example.workers.dev',
};
console.log('building with production-shaped origins…');
execFileSync('npm', ['run', 'build:web'], {
  cwd: ROOT,
  env: { ...process.env, ...BUILD_ENV },
  stdio: 'ignore',
  shell: process.platform === 'win32',
});

const HEADERS = headersFromFile();
if (!HEADERS['Content-Security-Policy']) {
  console.error('no Content-Security-Policy in the /* block of _headers');
  process.exit(1);
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://127.0.0.1:${PORT}`);
  let path = join(DIST, normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, ''));
  if (!existsSync(path) || path.endsWith('/') || path.endsWith('\\')) path = join(DIST, 'index.html');
  try {
    const body = await readFile(path);
    res.writeHead(200, { ...HEADERS, 'Content-Type': TYPES[extname(path)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404, HEADERS).end('not found');
  }
});

await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));

const violations = [];
const errors = [];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });

// A CSP violation surfaces twice: as a DOM event, and as a console error. The
// event is the reliable one; the console catches anything the event misses.
await page.addInitScript(() => {
  document.addEventListener('securitypolicyviolation', (e) => {
    const where = e.sourceFile ? ` at ${e.sourceFile}:${e.lineNumber}` : '';
    const sample = e.sample ? ` — sample: ${e.sample.slice(0, 60)}` : '';
    (window.__csp ??= []).push(`${e.violatedDirective} blocked ${e.blockedURI || '(inline)'}${where}${sample}`);
  });
});
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
page.on('pageerror', (e) => errors.push(String(e)));

const base = `http://127.0.0.1:${PORT}`;
await page.goto(`${base}/`, { waitUntil: 'networkidle' });
await page.evaluate(() => {
  localStorage.setItem('lei.disclosed', '1');
  localStorage.setItem('lei.lang', 'es');
});

// Every surface: the tabs, the settings sheet, and the page written for her.
for (const path of ['/#today', '/#cycle', '/#knowher', '/#settings', '/for-her/es.html']) {
  await page.goto(`${base}${path}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  violations.push(...(await page.evaluate(() => window.__csp ?? [])));
}

await browser.close();
await new Promise((resolve) => server.close(resolve));

const unique = [...new Set(violations)];
// The dev-server bundle talks to a gateway that is not running here; a failed
// fetch is expected and is not a policy violation.
const realErrors = errors.filter((e) => !/Failed to fetch|net::ERR_|ERR_CONNECTION/i.test(e));

console.log(`CSP: ${HEADERS['Content-Security-Policy']}`);
console.log(`violations: ${unique.length}`);
for (const v of unique) console.log(`  - ${v}`);
console.log(`console errors: ${realErrors.length}`);
for (const e of realErrors.slice(0, 10)) console.log(`  - ${e}`);

process.exit(unique.length === 0 && realErrors.length === 0 ? 0 : 1);
