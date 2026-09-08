import { readFileSync } from 'node:fs';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';

/**
 * Two phones and one account, against the REAL local Supabase — the one thing
 * the unit tests cannot prove, because their server is a fake and the whole
 * question is whether the real one agrees: bytea over PostgREST, the
 * compare-and-set, the row RLS scopes to him, and `delete_own_account`.
 *
 * Runs only when the local stack's publishable key is exported, so a checkout
 * without Docker still gets a green `npm run e2e`:
 *
 *   SUPABASE_ANON_KEY=$(supabase status -o json | jq -r .PUBLISHABLE_KEY) npm run e2e
 *
 * The gateway is not involved: nothing here asks for a suggestion.
 */

/** The shipped Spanish strings, read rather than retyped, as the other specs do. */
const es = JSON.parse(readFileSync(new URL('../../../packages/content/es/ui.json', import.meta.url), 'utf8')) as {
  settings: { account: string; deleteDone: string };
  actions: { save: string };
  account: { synced: string };
};

const KEY = process.env['SUPABASE_ANON_KEY'];
const SUPABASE = 'http://127.0.0.1:55321';
const MAILPIT = 'http://127.0.0.1:55324';

test.skip(!KEY || KEY === 'e2e', 'needs the local Supabase stack: export SUPABASE_ANON_KEY');
test.describe.configure({ mode: 'serial' });

const email = `sync-${Date.now()}@lei.test`;
const googleEmail = `google-${Date.now()}@lei.test`;
/** Local calendar date `daysAgo` days back, as the app's own clock sees it — a
 *  UTC-derived date is a day out either side of midnight. */
function iso(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** The one-time code Supabase mailed, from Mailpit. The templates carry `{{ .Token }}`. */
async function codeFor(address: string): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const box = (await (await fetch(`${MAILPIT}/api/v1/messages?limit=20`)).json()) as {
      messages?: { ID: string; To?: { Address: string }[] }[];
    };
    const mine = (box.messages ?? []).find((m) => (m.To ?? []).some((to) => to.Address === address));
    if (mine) {
      const body = (await (await fetch(`${MAILPIT}/api/v1/message/${mine.ID}`)).json()) as { Text?: string; HTML?: string };
      const found = /\b\d{6}\b/u.exec(`${body.Text ?? ''} ${body.HTML ?? ''}`);
      if (found) return found[0];
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`no code mailed to ${address}`);
}

/** A phone: fresh storage, the disclosure already read, Spanish. */
async function phone(context: BrowserContext): Promise<Page> {
  const page = await context.newPage();
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.setItem('lei.disclosed', '1');
    localStorage.setItem('lei.lang', 'es');
  });
  await page.reload();
  return page;
}

const settings = async (page: Page) => {
  await page.goto('/#settings');
  await expect(page.getByRole('heading', { name: es.settings.account })).toBeVisible();
};

test('two phones, one account, one vault', async ({ browser }) => {
  test.setTimeout(180_000);

  // ── Phone A: her name and the date, then an account ────────────────────────
  const contextA = await browser.newContext();
  const a = await phone(contextA);
  await a.goto('/#cycle');
  await a.fill('input[name=name]', 'Ana');
  await a.fill('input[type=date][name=anchor]', iso(9));
  await a.getByRole('button', { name: es.actions.save }).click();
  await a.getByTestId('consent-accept').click();
  await expect(a.locator('main[data-state=confident]')).toBeVisible();

  await settings(a);
  await a.getByTestId('account-email').fill(email);
  await a.getByTestId('account-send-code').click();
  // Confirmations are off on the local stack, so the upgrade lands at once and
  // the first device — no row yet — is handed a code.
  await expect(a.getByTestId('recovery')).toBeVisible({ timeout: 30_000 });
  const code = ((await a.getByTestId('recovery-code').textContent()) ?? '').trim();
  expect(code).toMatch(/^[0-9A-Z]{4}(-[0-9A-Z]{4}){5}$/u);
  await a.getByTestId('recovery-saved').check();
  await a.getByTestId('recovery-done').click();
  await expect(a.getByTestId('sync-status')).toHaveText(es.account.synced, { timeout: 30_000 });

  // ── Phone B: the same address, and the code opens the vault ────────────────
  const contextB = await browser.newContext();
  const b = await phone(contextB);
  await settings(b);
  await b.getByTestId('account-email').fill(email);
  await b.getByTestId('account-send-code').click();
  // The address is taken, so this is a sign-in: a mailed code, not an upgrade.
  await expect(b.getByTestId('account-code')).toBeVisible({ timeout: 30_000 });
  await b.getByTestId('account-code').fill(await codeFor(email));
  await b.getByTestId('account-verify').click();
  // A row already exists, so B is offered restore and is NOT handed a new code:
  // issuing one here would rotate the key and strand A.
  await expect(b.getByTestId('restore')).toBeVisible({ timeout: 30_000 });
  await expect(b.getByTestId('recovery')).toHaveCount(0);

  await b.getByTestId('restore-code').fill('ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ');
  await b.getByTestId('restore-submit').click();
  await expect(b.getByTestId('restore-failed')).toBeVisible({ timeout: 30_000 });

  await b.getByTestId('restore-code').fill(code);
  await b.getByTestId('restore-submit').click();
  await expect(b.getByTestId('restore')).toHaveCount(0, { timeout: 30_000 });

  // Her name and her day crossed devices without either server ever holding them.
  await b.goto('/#today');
  await expect(b.locator('main[data-state=confident]')).toBeVisible();
  await expect(b.getByTestId('dial')).toHaveAttribute('data-day', '10');
  await expect(b.locator('main')).toContainText('Ana');

  // ── A change on B reaches A ───────────────────────────────────────────────
  await b.goto('/#cycle');
  await b.fill('input[name=name]', 'Ana B');
  await b.getByRole('button', { name: es.actions.save }).click();
  await b.waitForTimeout(4_000); // the push is debounced 2 s

  await a.goto('/#today');
  await a.reload(); // startSync pulls on open
  await expect(a.locator('main')).toContainText('Ana B', { timeout: 30_000 });

  // ── Delete everything, and nothing is left on the server ──────────────────
  const token = await a.evaluate(async () => {
    const raw = Object.keys(localStorage).find((k) => k.includes('auth-token'));
    return raw ? (JSON.parse(localStorage.getItem(raw) ?? '{}') as { access_token?: string }).access_token : undefined;
  });
  expect(token, 'phone A holds a session').toBeTruthy();

  await settings(a);
  await a.getByTestId('delete-all').click();
  await a.getByTestId('delete-confirm').click();
  await expect(a.getByText(es.settings.deleteDone)).toBeVisible({ timeout: 30_000 });

  // The row is gone, and so is the user: the token no longer resolves.
  const after = await fetch(`${SUPABASE}/rest/v1/vault?select=version`, {
    headers: { apikey: KEY as string, Authorization: `Bearer ${token as string}` },
  });
  expect([200, 401, 403]).toContain(after.status);
  if (after.status === 200) expect(await after.json()).toEqual([]);

  await contextA.close();
  await contextB.close();
});

/**
 * The Google upgrade, as far as a local stack can take it: the browser really
 * leaves for Google's authorize URL — which GoTrue only hands out when
 * `enable_manual_linking` and `[auth.external.google]` are both set — and the
 * return is picked up in Settings. Google itself is stubbed; there is no test
 * Google account, and none is needed to prove our two halves.
 */
test('the Google upgrade leaves for Google and is finished on the way back', async ({ browser }) => {
  test.setTimeout(180_000);
  const context = await browser.newContext();
  const page = await phone(context);
  await page.route('https://accounts.google.com/**', (route) => route.fulfill({ contentType: 'text/html', body: 'stub' }));

  await settings(page);
  await page.getByTestId('account-google').click();
  await page.waitForURL(/accounts\.google\.com/u, { timeout: 30_000 });
  expect(page.url(), 'the project has a Google client configured').toContain('client_id=');

  // He backed out at Google. Coming back still anonymous has to say so, in
  // Settings, instead of dropping him on Today with nothing said.
  await page.goto('/');
  await expect(page.getByTestId('account-failed')).toBeVisible({ timeout: 30_000 });
  // And the mark is spent: the next load is an ordinary one.
  await page.goto('/');
  await expect(page.getByRole('heading', { name: es.settings.account })).toHaveCount(0);

  // The other arm, which is the whole point: a return that did upgrade him owes
  // the same key work the email path does inline. Email gets us an upgraded
  // device with a row; a marked return on it must offer the restore rather than
  // do nothing at all, which is what shipped before.
  await settings(page);
  await page.getByTestId('account-email').fill(googleEmail);
  await page.getByTestId('account-send-code').click();
  await expect(page.getByTestId('recovery')).toBeVisible({ timeout: 30_000 });
  await page.getByTestId('recovery-saved').check();
  await page.getByTestId('recovery-done').click();
  await expect(page.getByTestId('sync-status')).toHaveText(es.account.synced, { timeout: 30_000 });

  await page.evaluate(() => sessionStorage.setItem('lei.google', '1'));
  await page.goto('/');
  await expect(page.getByTestId('restore')).toBeVisible({ timeout: 30_000 });

  await context.close();
});
