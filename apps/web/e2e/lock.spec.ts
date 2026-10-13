import { readFileSync } from 'node:fs';
import { expect, test, type CDPSession, type Page } from '@playwright/test';

/**
 * The app lock, driven by a real WebAuthn authenticator.
 *
 * `docs/spec-personalization.md` § 5 calls this the single most important
 * privacy feature in the product, and until now it was the least tested thing
 * in the repo: nothing exercised `navigator.credentials` at all. Chromium's
 * virtual authenticator makes the whole flow testable — enrol, gate, refuse —
 * without a fingerprint reader.
 *
 * What this cannot prove is the thing it protects against: a person picking up
 * an unlocked phone. It proves the gate is there, that it holds when
 * verification fails, and that it is not load-bearing for the vault key — that
 * last one matters, because a lock that could lose her data would be worse
 * than no lock.
 *
 * Everything here runs against `localhost` rather than the suite's
 * `127.0.0.1` baseURL: WebAuthn requires the RP ID to be a domain, and an IP
 * address is refused. `enrollLock` uses `location.hostname`, so on an IP
 * origin the lock cannot be enrolled at all — worth knowing before someone
 * tries to demo it from a phone pointed at a laptop's IP.
 */

const BASE = 'http://localhost:5173';

const es = JSON.parse(readFileSync(new URL('../../../packages/content/es/ui.json', import.meta.url), 'utf8')) as {
  settings: { account: string; lockOn: string; lockOff: string };
  lock: { title: string };
  tabs: { today: string };
  today: { unsetTitle: string };
};

/** A platform authenticator that verifies the user, as Face ID would. */
async function virtualAuthenticator(page: Page, verified = true): Promise<{ client: CDPSession; id: string }> {
  const client = await page.context().newCDPSession(page);
  await client.send('WebAuthn.enable');
  const { authenticatorId } = await client.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: verified,
      automaticPresenceSimulation: true,
    },
  });
  return { client, id: authenticatorId };
}

async function open(page: Page, path = '/#today') {
  // Seeded before any page script runs: a hash navigation does not reload, so
  // setting storage after the first load leaves the disclosure card up.
  await page.addInitScript(() => {
    localStorage.setItem('lei.disclosed', '1');
    localStorage.setItem('lei.lang', 'es');
  });
  await page.goto(`${BASE}${path}`);
}

test.describe('the app lock', () => {
  test('enrols, gates the app on the next open, and opens with verification', async ({ page }) => {
    await virtualAuthenticator(page);
    await open(page, '/#settings');

    // The toggle is only offered where a user-verifying platform authenticator
    // exists; with the virtual one attached, that is here.
    const toggle = page.getByTestId('lock-toggle');
    await expect(toggle).toBeEnabled();
    await expect(toggle).toHaveText(es.settings.lockOff);
    await toggle.click();
    await expect(toggle).toHaveText(es.settings.lockOn, { timeout: 15_000 });

    // A fresh load is the case that matters: the gate stands before anything renders.
    await page.reload();
    await expect(page.getByText(es.lock.title)).toBeVisible();
    await expect(page.getByRole('link', { name: es.tabs.today })).toHaveCount(0);

    await page.getByTestId('lock-unlock').click();
    await expect(page.getByText(es.lock.title)).toHaveCount(0, { timeout: 15_000 });
    await expect(page.getByRole('link', { name: es.tabs.today })).toBeVisible();
  });

  test('stays shut when the authenticator refuses to verify', async ({ page }) => {
    const { client, id } = await virtualAuthenticator(page);
    await open(page, '/#settings');
    await page.getByTestId('lock-toggle').click();
    await expect(page.getByTestId('lock-toggle')).toHaveText(es.settings.lockOn, { timeout: 15_000 });

    // The phone is picked up by someone whose face is not his.
    await client.send('WebAuthn.setUserVerified', { authenticatorId: id, isUserVerified: false });
    await page.reload();
    await expect(page.getByText(es.lock.title)).toBeVisible();
    await page.getByTestId('lock-unlock').click();

    // Still shut, and no tab bar behind it.
    await page.waitForTimeout(1_500);
    await expect(page.getByText(es.lock.title)).toBeVisible();
    await expect(page.getByRole('link', { name: es.tabs.today })).toHaveCount(0);
  });

  // "The lock is a gate, not a key" is enforced in tests/boundaries.test.ts
  // instead: nothing under src/vault imports the lock, which is a stronger
  // statement than any single UI path can make.
});
