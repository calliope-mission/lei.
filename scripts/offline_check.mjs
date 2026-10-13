/**
 * The offline promise, against the built app.
 *
 * The first screen tells him this is a notebook, and the whole static surface —
 * day, phase, the register line, the move, the stale admission — is designed to
 * work with no network and no session. Nothing tested it: the service worker
 * registers only under `import.meta.env.PROD`, so every Playwright suite, which
 * runs against the dev server, has no service worker at all.
 *
 * What this checks: that the shell survives a reload with the network cut, and
 * that the gateway is *not* in the cache — a suggestion served from cache would
 * be a confident answer about a day that has since moved, which is the exact
 * failure the stale state exists to prevent.
 *
 *   node scripts/offline_check.mjs
 */
import { chromium } from '@playwright/test';
import { buildWeb, pagesHeaders, repoRoot, serveDist } from './lib/serve.mjs';

const ROOT = repoRoot(import.meta.url);
const PORT = 4179;

console.log('building…');
buildWeb(ROOT);
const { base, close } = await serveDist(ROOT, { port: PORT, headers: pagesHeaders(ROOT) });

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();
await page.addInitScript(() => {
  localStorage.setItem('lei.disclosed', '1');
  localStorage.setItem('lei.lang', 'es');
});

const problems = [];
const say = (ok, what) => {
  console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${what}`);
  if (!ok) problems.push(what);
};

await page.goto(`${base}/#today`, { waitUntil: 'networkidle' });

// The service worker registers on `load`; wait for it to control the page.
const controlled = await page
  .waitForFunction(() => navigator.serviceWorker?.controller !== null, null, { timeout: 15_000 })
  .then(() => true)
  .catch(() => false);
say(controlled, 'the service worker takes control of the page');

const tabsVisible = async () => (await page.locator('nav a, nav button').count()) > 0;
say(await tabsVisible(), 'the app renders online');

await context.setOffline(true);
// `waitUntil: 'commit'` because a fully offline load never fires `load` if
// anything at all is missing from the cache — which is the thing under test.
await page.goto(`${base}/#today`, { waitUntil: 'commit' }).catch(() => {});
await page.waitForTimeout(1_500);

say(await tabsVisible(), 'the app renders with the network cut');
const dial = await page.locator('[data-testid=dial]').count();
say(dial > 0, 'Today still draws its dial offline');

// The gateway must never be cached: a stale tip is a confident answer about a
// day that has moved.
const cachedGateway = await page.evaluate(async () => {
  const names = await caches.keys();
  for (const name of names) {
    const keys = await (await caches.open(name)).keys();
    if (keys.some((r) => !r.url.startsWith(location.origin))) return true;
  }
  return false;
});
say(!cachedGateway, 'nothing cross-origin is in the cache');

await context.setOffline(false);
await browser.close();
await close();

console.log(problems.length === 0 ? 'offline: OK' : `offline: ${problems.length} problem(s)`);
process.exit(problems.length === 0 ? 0 : 1);
