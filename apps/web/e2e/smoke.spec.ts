/**
 * CONTRACT — written against the screens before they landed. Reconcile here
 * or there; this comment is the single statement of what the smoke expects.
 *
 * Routing    hash routes `#today`, `#cycle`, `#knowher`; the tab bar is a <nav>
 *            of <a href="#id"> whose text is `tabs.*` from ui.json, with
 *            aria-current="page" on the active one.
 * Language   a <button> in the masthead <header> whose accessible name is the
 *            current two-letter code; a click cycles es → en → it → es and
 *            sets <html lang>. Persisted in localStorage 'lei.lang'.
 * Disclosure shown on first open: `disclosure.title` visible, a button named
 *            `disclosure.cta` dismisses it and writes localStorage
 *            'lei.disclosed' = '1'. Present '1' = never shown.
 * Lock       localStorage 'lei.lock' absent = no lock (the smoke never sets it).
 * Cycle      input[name=name], input[type=date][name=anchor],
 *            input[name=cycleLen], input[name=periodLen], a button named
 *            `actions.save`. Saving with an empty anchor is allowed (→ unset).
 *            The first save with an anchor asks Consent 1 first: a
 *            [data-testid="consent"] dialog whose [data-testid="consent-accept"]
 *            accepts; nothing is saved until it is.
 * Today      <main data-state="unset|invalid|confident|late|stale">;
 *            <svg data-testid="dial" data-day="N"> with data-day="" when the
 *            state has no day (unset, stale) and the 1-based day otherwise,
 *            including the late state (anchor − 30 d, cycle 28 → 31); a
 *            [data-testid="register"] line in every state but `invalid`, which
 *            is `today.invalidCopy` + a link to the Cycle tab and nothing else
 *            (plan: "plain sentence + Pill; no number").
 * Network    every request and websocket stays on 127.0.0.1.
 */
import { test as base, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';

const LANGS = ['es', 'en', 'it'] as const;
type Lang = (typeof LANGS)[number];

// Hash id -> ui.json key under `tabs`.
const TABS = { today: 'today', cycle: 'cycle', knowher: 'knowHer' } as const;
type Tab = keyof typeof TABS;

type Ui = {
  tabs: Record<(typeof TABS)[Tab], string>;
  disclosure: { title: string; cta: string };
  actions: { save: string };
  today: { invalidCopy: string };
};

// Read from the corpus, not retyped here: the spec must fail when the copy
// changes and the screen does not, never the other way round.
const ui = (lang: Lang): Ui =>
  JSON.parse(readFileSync(new URL(`../../../packages/content/${lang}/ui.json`, import.meta.url), 'utf8'));

/** Local calendar date `offset` days from today, as the app's own clock sees it. */
function isoFromToday(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// The `page` fixture asserts, after every test, that nothing left the box.
const test = base.extend<{ page: Page }>({
  page: async ({ page }, use) => {
    const leaked: string[] = [];
    const check = (url: string) => {
      const u = new URL(url);
      if (/^(https?|wss?):$/u.test(u.protocol) && u.hostname !== '127.0.0.1') leaked.push(url);
    };
    page.on('request', (r) => check(r.url()));
    page.on('websocket', (ws) => check(ws.url()));
    await use(page);
    expect(leaked, 'every request stays on 127.0.0.1').toEqual([]);
  },
});

const activeTab = (page: Page) => page.locator('nav a[aria-current="page"]');

async function open(page: Page, lang: Lang, tab: Tab = 'today', disclosed = true) {
  await page.addInitScript(
    ([l, d]) => {
      localStorage.setItem('lei.lang', l);
      if (d) localStorage.setItem('lei.disclosed', '1');
    },
    [lang, disclosed] as const,
  );
  await page.goto(`/#${tab}`);
  if (disclosed) await expect(activeTab(page)).toBeVisible();
}

const CYCLE_STATES = [
  { state: 'confident', anchor: 0, day: '1' },
  { state: 'late', anchor: -30, day: '31' },
  { state: 'stale', anchor: -60, day: '' },
  { state: 'invalid', anchor: 1, day: null },
  { state: 'unset', anchor: null, day: '' },
] as const;

for (const lang of LANGS) {
  test.describe(lang, () => {
    const s = ui(lang);

    test('disclosure shows on first open and is dismissed once', async ({ page }) => {
      await open(page, lang, 'today', false);
      await expect(page.getByText(s.disclosure.title)).toBeVisible();
      await page.getByRole('button', { name: s.disclosure.cta, exact: true }).click();
      await expect(page.getByText(s.disclosure.title)).toBeHidden();
      expect(await page.evaluate(() => localStorage.getItem('lei.disclosed'))).toBe('1');
      await page.reload();
      await expect(activeTab(page)).toBeVisible();
      await expect(page.getByText(s.disclosure.title)).toBeHidden();
    });

    test('the three tabs navigate and the pill cycles the language', async ({ page }) => {
      await open(page, lang);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      for (const id of Object.keys(TABS) as Tab[]) {
        const link = page.getByRole('link', { name: s.tabs[TABS[id]], exact: true });
        await link.click();
        await expect(page).toHaveURL(new RegExp(`#${id}$`, 'u'));
        await expect(link).toHaveAttribute('aria-current', 'page');
      }
      const next = LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length] ?? 'es';
      await page.locator('header').getByRole('button', { name: lang, exact: true }).click();
      await expect(page.locator('html')).toHaveAttribute('lang', next);
    });

    for (const { state, anchor, day } of CYCLE_STATES) {
      test(`saving the cycle renders Today as ${state}`, async ({ page }) => {
        await open(page, lang, 'cycle');
        await page.locator('input[name="name"]').fill('Ana');
        if (anchor !== null) await page.locator('input[type="date"][name="anchor"]').fill(isoFromToday(anchor));
        await page.locator('input[name="cycleLen"]').fill('28');
        await page.locator('input[name="periodLen"]').fill('5');
        await page.getByRole('button', { name: s.actions.save, exact: true }).click();
        if (anchor !== null) await page.getByTestId('consent-accept').click();
        await page.getByRole('link', { name: s.tabs.today, exact: true }).click();
        await expect(page.locator('main')).toHaveAttribute('data-state', state);
        if (day === null) {
          await expect(page.getByText(s.today.invalidCopy)).toBeVisible();
          await expect(page.getByTestId('dial')).toHaveCount(0);
          return;
        }
        await expect(page.getByTestId('dial')).toHaveAttribute('data-day', day);
        await expect(page.getByTestId('register')).toBeVisible();
      });
    }

    for (const tab of Object.keys(TABS) as Tab[]) {
      test(`${tab} has no serious or critical axe violation`, async ({ page }) => {
        await open(page, lang, tab);
        const { violations } = await new AxeBuilder({ page }).analyze();
        const serious = violations
          .filter((v) => v.impact === 'serious' || v.impact === 'critical')
          .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
        expect(serious).toEqual([]);
      });
    }
  });
}
