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
 * Run from anywhere:
 *   node scripts/csp_check.mjs
 *
 * It builds the app itself, with production-shaped origins, and overwrites
 * `apps/web/dist`, which is gitignored and rebuilt by every other command.
 */
import { chromium } from '@playwright/test';
import { buildWeb, pagesHeaders, repoRoot, serveDist } from './lib/serve.mjs';

const ROOT = repoRoot(import.meta.url);
const PORT = 4178;

const HEADERS = pagesHeaders(ROOT);
if (!HEADERS['Content-Security-Policy']) {
  console.error('no Content-Security-Policy in the /* block of _headers');
  process.exit(1);
}

console.log('building with production-shaped origins…');
buildWeb(ROOT);
const { base, close } = await serveDist(ROOT, { port: PORT, headers: HEADERS });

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
await close();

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
