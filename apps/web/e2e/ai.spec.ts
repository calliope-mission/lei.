/**
 * The AI surface, with the gateway mocked at the edge of the page. Nothing
 * here needs a backend, a model or the Supabase stack: `page.route` answers
 * `POST **\/v1/generate` and the anonymous sign-in, so the smoke's rule holds
 * — every request stays on 127.0.0.1 — while the screens run the real
 * `api.ts` path: consent gate → session bearer → typed intent → three-way
 * result. Copy is read from the corpus, never retyped.
 *
 * Precondition: the served bundle must carry `VITE_GATEWAY_URL` and
 * `VITE_SUPABASE_*`, or `generate` returns `disabled` before any fetch. The
 * config's `webServer.env` pins them to loopback; a dev server you started
 * yourself on :5173 is reused as-is, so start it with `.env` intact.
 */
import { test as base, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const LANGS = ['es', 'en', 'it'] as const;
type Lang = (typeof LANGS)[number];

type Ui = {
  tabs: { today: string; cycle: string; knowHer: string };
  today: { askingHint: string; moveLabel: string; rateWhy: string; rateThanks: string; rateLocal: string };
  knowHer: { placeholder: string; send: string; delete: string };
  actions: { save: string; saved: string; askLei: string; tryAnother: string; retry: string };
  consent: { accept: string; notNow: string };
  errors: { limited: string; unavailable: string };
  ai: { chip: string };
};
type ConsentKind = 'her-data' | 'her-context-to-ai';
type ConsentText = { kind: ConsentKind; version: string; title: string; body: string };

const content = (lang: Lang, file: string): unknown =>
  JSON.parse(readFileSync(new URL(`../../../packages/content/${lang}/${file}.json`, import.meta.url), 'utf8'));
const ui = (lang: Lang) => content(lang, 'ui') as Ui;
const consentOf = (lang: Lang, kind: ConsentKind): ConsentText => {
  const found = (content(lang, 'consent') as ConsentText[]).find((c) => c.kind === kind);
  if (!found) throw new Error(`consent.json lacks ${kind}`);
  return found;
};

function today(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// ---- the mocked gateway --------------------------------------------------

type Req = { kind: 'tip' | 'chat' | 'extract' | 'portrait' } & Record<string, unknown>;
type Reply = { status?: number; body: unknown };

const TIP = { title: 'Un té a las seis', body: 'Sin preguntar si le apetece. Solo llévaselo.', tags: ['calma'] };
const HER = 'Eso dice más de ella que cualquier foto. ¿Y los domingos?';
const OBSERVATION = { text: 'Prefiere el té al café', category: 'food', attribution: 'said', source: 'toma té' };
const PORTRAIT = 'Alguien que prefiere el té al café y el silencio a los planes.';
const BLOCKED = { status: 'blocked', category: 'self-harm', text: 'Texto fijo del suelo de seguridad.' };

const OK: Record<Req['kind'], (n: number) => unknown> = {
  tip: (n) => ({ status: 'ok', kind: 'tip', generated: true, output: { ...TIP, title: `${TIP.title} ${n}` } }),
  chat: () => ({ status: 'ok', kind: 'chat', generated: true, output: { text: HER, deflect: false, closeTopic: null } }),
  extract: () => ({ status: 'ok', kind: 'extract', generated: true, output: { observations: [OBSERVATION], closeTopic: null } }),
  portrait: () => ({ status: 'ok', kind: 'portrait', generated: true, output: { text: PORTRAIT } }),
};

interface Gateway {
  /** Every body that reached `/v1/generate`, in order. */
  calls: Req[];
  /** Every body that reached `/v1/rate`, in order. */
  rates: Record<string, unknown>[];
  /** Override the answer; `undefined` falls back to the ok reply for the kind. */
  reply: (fn: (req: Req, n: number) => Reply | Promise<Reply> | undefined) => void;
}

const CORS = (origin: string) => ({
  'access-control-allow-origin': origin,
  'access-control-allow-headers': 'authorization, content-type, apikey, x-client-info, x-supabase-api-version',
  'access-control-allow-methods': 'POST, OPTIONS',
});

// A fake anonymous session for supabase-js, so no Supabase is needed either.
const SESSION = {
  access_token: 'e2e-token',
  token_type: 'bearer',
  expires_in: 3600,
  refresh_token: 'e2e-refresh',
  user: { id: '00000000-0000-4000-8000-000000000000', aud: 'authenticated', role: 'authenticated', is_anonymous: true, app_metadata: {}, user_metadata: {} },
};

const test = base.extend<{ page: Page; gateway: Gateway }>({
  page: async ({ page }, use) => {
    const leaked: string[] = [];
    const check = (url: string) => {
      const u = new URL(url);
      if (/^(https?|wss?):$/u.test(u.protocol) && u.hostname !== '127.0.0.1') leaked.push(url);
    };
    page.on('request', (r) => check(r.url()));
    page.on('websocket', (ws) => check(ws.url()));
    await page.route('**/auth/v1/signup', (route) => {
      const headers = CORS(route.request().headers()['origin'] ?? '*');
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
      return route.fulfill({ status: 200, headers, contentType: 'application/json', body: JSON.stringify(SESSION) });
    });
    await use(page);
    expect(leaked, 'every request stays on 127.0.0.1').toEqual([]);
  },
  gateway: [
    async ({ page }, use) => {
      let custom: Parameters<Gateway['reply']>[0] = () => undefined;
      const gateway: Gateway = { calls: [], rates: [], reply: (fn) => (custom = fn) };
      await page.route('**/v1/rate', async (route) => {
        const headers = CORS(route.request().headers()['origin'] ?? '*');
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
        gateway.rates.push(route.request().postDataJSON() as Record<string, unknown>);
        return route.fulfill({ status: 204, headers });
      });
      await page.route('**/v1/generate', async (route) => {
        const headers = CORS(route.request().headers()['origin'] ?? '*');
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
        const req = route.request().postDataJSON() as Req;
        gateway.calls.push(req);
        const n = gateway.calls.filter((c) => c.kind === req.kind).length;
        const { status = 200, body } = (await custom(req, n)) ?? { body: OK[req.kind](n) };
        return route.fulfill({ status, headers, contentType: 'application/json', body: JSON.stringify(body) });
      });
      await use(gateway);
    },
    { auto: true },
  ],
});

test.beforeAll(async ({ request }) => {
  const src = await (await request.get('/src/api.ts')).text();
  const gateway = /"VITE_GATEWAY_URL":\s*"([^"]*)"/u.exec(src)?.[1];
  expect(gateway, 'the served bundle needs VITE_GATEWAY_URL (start vite with .env intact; the config blanks it)').toMatch(/^https?:/u);
});

// ---- helpers -------------------------------------------------------------

const chip = '[data-ai-generated="true"]';
const consentCard = (page: Page) => page.getByTestId('consent');
const accept = (page: Page) => page.getByTestId('consent-accept').click();

async function open(page: Page, lang: Lang, tab: 'today' | 'cycle' | 'knowher') {
  await page.addInitScript((l) => {
    localStorage.setItem('lei.lang', l);
    localStorage.setItem('lei.disclosed', '1');
  }, lang);
  await page.goto(`/#${tab}`);
  await expect(page.locator('nav a[aria-current="page"]')).toBeVisible();
}

/** Fill the cycle form and press save; the caller settles Consent 1. */
async function submitCycle(page: Page, s: Ui) {
  await page.locator('input[name="name"]').fill('Ana');
  await page.locator('input[type="date"][name="anchor"]').fill(today());
  await page.getByRole('button', { name: s.actions.save, exact: true }).click();
}

/** A confident Today: anchor saved through the form, Consent 1 accepted. */
async function anchored(page: Page, lang: Lang, s: Ui) {
  await open(page, lang, 'cycle');
  await submitCycle(page, s);
  await accept(page);
  await expect(page.getByRole('status').getByText(s.actions.saved)).toBeVisible();
  await page.getByRole('link', { name: s.tabs.today, exact: true }).click();
  await expect(page.locator('main')).toHaveAttribute('data-state', 'confident');
}

// The test-id spans are flex items stretched to full width: click the button inside, not the span's centre.
const askLei = (page: Page) => page.getByTestId('ask-lei').getByRole('button').click();

/** Consent 2 must be showing for `her-context-to-ai`, in his language. */
async function expectConsent2(page: Page, lang: Lang) {
  const card = consentCard(page);
  await expect(card).toBeVisible();
  await expect(card).toHaveAttribute('data-kind', 'her-context-to-ai');
  await expect(card.getByText(consentOf(lang, 'her-context-to-ai').title)).toBeVisible();
}

async function sendChat(page: Page, s: Ui, text: string) {
  await page.getByLabel(s.knowHer.placeholder, { exact: true }).fill(text);
  await page.getByTestId('chat-send').getByRole('button').click();
}

// ---- es: the full surface ------------------------------------------------

test.describe('es', () => {
  const lang = 'es';
  const s = ui(lang);

  test('Consent 2 gates the first Ask lei.; Not now sends nothing and leaves the button', async ({ page, gateway }) => {
    await anchored(page, lang, s);
    await askLei(page);
    await expectConsent2(page, lang);
    await page.getByRole('button', { name: s.consent.notNow, exact: true }).click();
    await expect(consentCard(page)).toBeHidden();
    await expect(page.getByTestId('ask-lei')).toBeVisible();
    await expect(page.getByTestId('ai-result')).toHaveCount(0);
    expect(gateway.calls).toEqual([]);
    // Still gated: the next press asks again.
    await askLei(page);
    await expectConsent2(page, lang);
  });

  test('accepting Consent 2 persists across a reload', async ({ page, gateway }) => {
    await anchored(page, lang, s);
    await askLei(page);
    await accept(page);
    await expect(page.getByTestId('ai-result')).toBeVisible();
    await page.reload();
    await expect(page.locator('main')).toHaveAttribute('data-state', 'confident');
    await askLei(page);
    await expect(page.getByTestId('ai-result')).toBeVisible();
    await expect(consentCard(page)).toHaveCount(0);
    expect(gateway.calls.map((c) => c.kind)).toEqual(['tip', 'tip']);
  });

  test('Ask lei. shows a loading line, then the result card with the AI chip', async ({ page, gateway }) => {
    let release: (r: Reply) => void = () => {};
    gateway.reply(() => new Promise<Reply>((resolve) => (release = resolve)));
    await anchored(page, lang, s);
    await askLei(page);
    await accept(page);
    await expect(page.getByText(s.today.askingHint)).toBeVisible();
    await expect(page.getByTestId('ai-result')).toHaveCount(0);
    await expect.poll(() => gateway.calls.length).toBe(1);
    release({ body: OK.tip(1) });
    const result = page.getByTestId('ai-result');
    await expect(result).toBeVisible();
    await expect(page.getByText(s.today.askingHint)).toBeHidden();
    await expect(result.getByText(`${TIP.title} 1`)).toBeVisible();
    await expect(result.getByText(TIP.body)).toBeVisible();
    await expect(result.locator(chip)).toHaveText(s.ai.chip);
    const call = gateway.calls[0];
    expect(call?.kind).toBe('tip');
    expect(call?.['lang']).toBe(lang);
    expect(call?.['previous']).toEqual([]);
    // The anchor date never leaves the device: only day, phase, band.
    expect(Object.keys(call?.['cycle'] as object).sort()).toEqual(['band', 'day', 'late', 'phase', 'stale']);
  });

  test('Try another sends the previous tip and the generic move he already saw', async ({ page, gateway }) => {
    await anchored(page, lang, s);
    const heroTitle = (await page.locator('.card-gradient .card-title').first().textContent()) ?? '';
    expect(heroTitle).not.toBe('');
    await askLei(page);
    await accept(page);
    await expect(page.getByTestId('ai-result').getByText(`${TIP.title} 1`)).toBeVisible();
    await page.getByRole('button', { name: s.actions.tryAnother, exact: true }).click();
    await expect(page.getByTestId('ai-result').getByText(`${TIP.title} 2`)).toBeVisible();
    const [first, second] = gateway.calls;
    expect(second?.['previous']).toEqual([`${TIP.title} 1 — ${TIP.body}`]);
    const shown = second?.['shownGeneric'] as string[];
    expect(shown.length).toBeGreaterThanOrEqual(1);
    expect(shown.length).toBeLessThanOrEqual(2);
    expect(shown[0]?.startsWith(`${heroTitle} — `)).toBe(true);
    expect(first?.['shownGeneric']).toEqual(shown);
  });

  test('a blocked answer renders plain, without the chip', async ({ page, gateway }) => {
    gateway.reply(() => ({ body: BLOCKED }));
    await anchored(page, lang, s);
    await askLei(page);
    await accept(page);
    const blocked = page.getByTestId('ai-blocked');
    await expect(blocked).toBeVisible();
    await expect(blocked).toHaveClass(/\bplain\b/u);
    await expect(blocked).toHaveText(BLOCKED.text);
    await expect(page.getByTestId('ai-result')).toHaveCount(0);
    await expect(page.locator(chip)).toHaveCount(0);
  });

  test('429 renders errors.limited with a retry that asks again', async ({ page, gateway }) => {
    gateway.reply(() => ({ status: 429, body: { code: 'limited' } }));
    await anchored(page, lang, s);
    await askLei(page);
    await accept(page);
    const err = page.getByTestId('ai-error');
    await expect(err).toHaveAttribute('data-code', 'limited');
    await expect(err).toHaveText(s.errors.limited);
    await expect(page.locator(chip)).toHaveCount(0);
    gateway.reply(() => undefined);
    await page.getByRole('button', { name: s.actions.retry, exact: true }).click();
    await expect(page.getByTestId('ai-result')).toBeVisible();
    await expect(err).toHaveCount(0);
    expect(gateway.calls).toHaveLength(2);
  });

  test('503 renders errors.unavailable', async ({ page, gateway }) => {
    gateway.reply(() => ({ status: 503, body: { code: 'unavailable' } }));
    await anchored(page, lang, s);
    await askLei(page);
    await accept(page);
    const err = page.getByTestId('ai-error');
    await expect(err).toHaveAttribute('data-code', 'unavailable');
    await expect(err).toHaveText(s.errors.unavailable);
    await expect(page.getByRole('button', { name: s.actions.retry, exact: true })).toBeVisible();
  });

  test('Consent 2 gates the first chat send; then his turn, then hers with the chip', async ({ page, gateway }) => {
    await open(page, lang, 'knowher');
    await sendChat(page, s, 'Toma té, nunca café.');
    await expectConsent2(page, lang);
    await page.getByRole('button', { name: s.consent.notNow, exact: true }).click();
    await expect(page.getByTestId('chat-turn')).toHaveCount(0);
    expect(gateway.calls).toEqual([]);
    await page.getByTestId('chat-send').getByRole('button').click();
    await expectConsent2(page, lang);
    await accept(page);
    const turns = page.getByTestId('chat-turn');
    await expect(turns).toHaveCount(2);
    await expect(turns.nth(0)).toHaveAttribute('data-role', 'him');
    await expect(turns.nth(0)).toHaveText('Toma té, nunca café.');
    await expect(turns.nth(1)).toHaveAttribute('data-role', 'her');
    await expect(turns.nth(1)).toContainText(HER);
    await expect(turns.nth(1).locator(chip)).toHaveText(s.ai.chip);
    await expect(turns.nth(0).locator(chip)).toHaveCount(0);
    await expect.poll(() => gateway.calls.map((c) => c.kind)).toEqual(['chat', 'extract']);
    expect(gateway.calls[0]?.['message']).toBe('Toma té, nunca café.');
    // The registrar ran and said nothing: no line about her, no count of them.
    // Where it went, and how he deletes it, is the Settings test below.
    await expect(page.getByText(OBSERVATION.text)).toHaveCount(0);
  });

  test('a blocked chat rolls his line back', async ({ page, gateway }) => {
    gateway.reply((req) => (req.kind === 'chat' ? { body: BLOCKED } : undefined));
    await open(page, lang, 'knowher');
    await sendChat(page, s, 'Una línea que no debe quedar.');
    await accept(page);
    const blocked = page.getByTestId('ai-blocked');
    await expect(blocked).toHaveText(BLOCKED.text);
    await expect(page.getByTestId('chat-turn')).toHaveCount(0);
    await expect(page.locator(chip)).toHaveCount(0);
    expect(gateway.calls.map((c) => c.kind)).toEqual(['chat']);
    // Retry re-sends the same text: the draft was not cleared.
    await expect(page.getByLabel(s.knowHer.placeholder, { exact: true })).toHaveValue('Una línea que no debe quedar.');
  });

  test('the thumb goes to the gateway and his reason never does', async ({ page, gateway }) => {
    // The box asks him why, so the box has to be honest about where that goes.
    // `docs/architecture.md`: telemetry is literals. A sentence about a tip is a
    // sentence about her, and it stays on the device.
    await anchored(page, lang, s);
    await askLei(page);
    await accept(page);
    await expect(page.getByTestId('ai-result')).toBeVisible();

    await page.getByTestId('rate-down').click();
    await expect(page.getByText(s.today.rateLocal)).toBeVisible();
    await page.getByLabel(s.today.rateWhy, { exact: true }).fill('Me suena a horóscopo.');
    await page.getByTestId('rate-send').click();
    await expect(page.getByTestId('rate-done')).toHaveText(s.today.rateThanks);

    expect(gateway.rates).toEqual([{ rating: 'down' }]);
    expect(JSON.stringify(gateway.rates)).not.toContain('horóscopo');
    // Nor did it ride out on the next generate call.
    await page.getByRole('button', { name: s.actions.tryAnother, exact: true }).click();
    await expect.poll(() => gateway.calls.length).toBeGreaterThan(1);
    expect(JSON.stringify(gateway.calls)).not.toContain('horóscopo');
  });

  test('her chat lines take a thumb like a tip; it stays on the device and out of the tip count', async ({ page, gateway }) => {
    await open(page, lang, 'knowher');
    await sendChat(page, s, 'Toma té, nunca café.');
    await accept(page);
    await expect(page.getByTestId('chat-turn')).toHaveCount(2);

    await page.getByTestId('turn-rate-up').click();
    await expect(page.getByTestId('turn-rate-up')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('turn-rate-down').click();
    await expect(page.getByTestId('turn-rate-up')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByText(s.today.rateLocal)).toBeVisible();
    await page.getByLabel(s.today.rateWhy, { exact: true }).fill('Suena a informe, no a charla.');
    await page.getByTestId('turn-rate-send').click();
    await expect(page.getByTestId('turn-rate-done')).toHaveText(s.today.rateThanks);

    expect(gateway.rates).toEqual([]);
    expect(JSON.stringify(gateway.calls)).not.toContain('informe');
  });

  test('Know Her holds a conversation and shows no file; what it stores is in Settings', async ({ page, gateway }) => {
    // The screen she is likeliest to read over his shoulder. A portrait of her
    // and a list of her habits under the chat is a file being kept, whatever
    // the lines say, so neither is here — and both are still stored, and still
    // his to correct or delete, one screen away.
    await open(page, lang, 'knowher');
    await sendChat(page, s, 'Toma té, nunca café.');
    await accept(page);
    await expect(page.getByTestId('chat-turn')).toHaveCount(2);
    await expect(page.getByTestId('portrait')).toHaveCount(0);
    await expect(page.getByText(OBSERVATION.text)).toHaveCount(0);
    expect(gateway.calls.some((c) => c.kind === 'portrait')).toBe(false);

    await page.goto('/#settings');
    const remembered = page.getByTestId('remembered');
    await expect(remembered.getByText(OBSERVATION.text)).toBeVisible();
    await remembered.getByRole('button', { name: s.knowHer.delete, exact: true }).first().click();
    await expect(remembered.getByText(OBSERVATION.text)).toHaveCount(0);
    await page.reload();
    await expect(page.getByTestId('remembered').getByText(OBSERVATION.text)).toHaveCount(0);
  });

  test('Consent 1 appears before the first anchor save; Not now saves nothing, accept saves', async ({ page }) => {
    await open(page, lang, 'cycle');
    await submitCycle(page, s);
    const card = consentCard(page);
    await expect(card).toBeVisible();
    await expect(card).toHaveAttribute('data-kind', 'her-data');
    await expect(card.getByText(consentOf(lang, 'her-data').title)).toBeVisible();
    await page.getByRole('button', { name: s.consent.notNow, exact: true }).click();
    await expect(card).toBeHidden();
    await expect(page.getByRole('status').getByText(s.actions.saved)).toHaveCount(0);
    await expect(page.locator('main')).toHaveAttribute('data-state', 'unset');
    await page.getByRole('button', { name: s.actions.save, exact: true }).click();
    await expect(card).toHaveAttribute('data-kind', 'her-data');
    await accept(page);
    await expect(page.getByRole('status').getByText(s.actions.saved)).toBeVisible();
    await expect(page.locator('main')).toHaveAttribute('data-state', 'confident');
    // Second save: on file, no card.
    await expect(page.getByRole('status').getByText(s.actions.saved)).toBeHidden();
    await page.getByRole('button', { name: s.actions.save, exact: true }).click();
    await expect(page.getByRole('status').getByText(s.actions.saved)).toBeVisible();
    await expect(card).toHaveCount(0);
    await page.reload();
    await expect(page.locator('main')).toHaveAttribute('data-state', 'confident');
  });
});

// ---- en, it: one pass each through the gate and the chip -----------------

for (const lang of ['en', 'it'] as const) {
  test(`${lang}: Consent 2 in his language, then the result with the chip`, async ({ page, gateway }) => {
    const s = ui(lang);
    await anchored(page, lang, s);
    await askLei(page);
    await expectConsent2(page, lang);
    await expect(page.getByRole('button', { name: s.consent.accept, exact: true })).toBeVisible();
    await accept(page);
    const result = page.getByTestId('ai-result');
    await expect(result).toBeVisible();
    await expect(result.locator(chip)).toHaveText(s.ai.chip);
    expect(gateway.calls[0]?.['lang']).toBe(lang);
  });
}
