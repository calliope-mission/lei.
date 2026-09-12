# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: apps\web\e2e\ai.spec.ts >> es >> Consent 2 gates the first Ask lei.; Not now sends nothing and leaves the button
- Location: apps\web\e2e\ai.spec.ts:183:3

# Error details

```
TypeError: apiRequestContext.get: Invalid URL
```

# Test source

```ts
  24  |   actions: { save: string; saved: string; askLei: string; tryAnother: string; retry: string };
  25  |   consent: { accept: string; notNow: string };
  26  |   errors: { limited: string; unavailable: string };
  27  |   ai: { chip: string };
  28  | };
  29  | type ConsentKind = 'her-data' | 'her-context-to-ai';
  30  | type ConsentText = { kind: ConsentKind; version: string; title: string; body: string };
  31  | 
  32  | const content = (lang: Lang, file: string): unknown =>
  33  |   JSON.parse(readFileSync(new URL(`../../../packages/content/${lang}/${file}.json`, import.meta.url), 'utf8'));
  34  | const ui = (lang: Lang) => content(lang, 'ui') as Ui;
  35  | const consentOf = (lang: Lang, kind: ConsentKind): ConsentText => {
  36  |   const found = (content(lang, 'consent') as ConsentText[]).find((c) => c.kind === kind);
  37  |   if (!found) throw new Error(`consent.json lacks ${kind}`);
  38  |   return found;
  39  | };
  40  | 
  41  | function today(): string {
  42  |   const d = new Date();
  43  |   const pad = (n: number) => String(n).padStart(2, '0');
  44  |   return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  45  | }
  46  | 
  47  | // ---- the mocked gateway --------------------------------------------------
  48  | 
  49  | type Req = { kind: 'tip' | 'chat' | 'extract' | 'portrait' } & Record<string, unknown>;
  50  | type Reply = { status?: number; body: unknown };
  51  | 
  52  | const TIP = { title: 'Un té a las seis', body: 'Sin preguntar si le apetece. Solo llévaselo.', tags: ['calma'] };
  53  | const HER = 'Eso dice más de ella que cualquier foto. ¿Y los domingos?';
  54  | const OBSERVATION = { text: 'Prefiere el té al café', category: 'food', attribution: 'said', source: 'toma té' };
  55  | const PORTRAIT = 'Alguien que prefiere el té al café y el silencio a los planes.';
  56  | const BLOCKED = { status: 'blocked', category: 'self-harm', text: 'Texto fijo del suelo de seguridad.' };
  57  | 
  58  | const OK: Record<Req['kind'], (n: number) => unknown> = {
  59  |   tip: (n) => ({ status: 'ok', kind: 'tip', generated: true, output: { ...TIP, title: `${TIP.title} ${n}` } }),
  60  |   chat: () => ({ status: 'ok', kind: 'chat', generated: true, output: { text: HER, deflect: false, closeTopic: null } }),
  61  |   extract: () => ({ status: 'ok', kind: 'extract', generated: true, output: { observations: [OBSERVATION], closeTopic: null } }),
  62  |   portrait: () => ({ status: 'ok', kind: 'portrait', generated: true, output: { text: PORTRAIT } }),
  63  | };
  64  | 
  65  | interface Gateway {
  66  |   /** Every body that reached `/v1/generate`, in order. */
  67  |   calls: Req[];
  68  |   /** Override the answer; `undefined` falls back to the ok reply for the kind. */
  69  |   reply: (fn: (req: Req, n: number) => Reply | Promise<Reply> | undefined) => void;
  70  | }
  71  | 
  72  | const CORS = (origin: string) => ({
  73  |   'access-control-allow-origin': origin,
  74  |   'access-control-allow-headers': 'authorization, content-type, apikey, x-client-info, x-supabase-api-version',
  75  |   'access-control-allow-methods': 'POST, OPTIONS',
  76  | });
  77  | 
  78  | // A fake anonymous session for supabase-js, so no Supabase is needed either.
  79  | const SESSION = {
  80  |   access_token: 'e2e-token',
  81  |   token_type: 'bearer',
  82  |   expires_in: 3600,
  83  |   refresh_token: 'e2e-refresh',
  84  |   user: { id: '00000000-0000-4000-8000-000000000000', aud: 'authenticated', role: 'authenticated', is_anonymous: true, app_metadata: {}, user_metadata: {} },
  85  | };
  86  | 
  87  | const test = base.extend<{ page: Page; gateway: Gateway }>({
  88  |   page: async ({ page }, use) => {
  89  |     const leaked: string[] = [];
  90  |     const check = (url: string) => {
  91  |       const u = new URL(url);
  92  |       if (/^(https?|wss?):$/u.test(u.protocol) && u.hostname !== '127.0.0.1') leaked.push(url);
  93  |     };
  94  |     page.on('request', (r) => check(r.url()));
  95  |     page.on('websocket', (ws) => check(ws.url()));
  96  |     await page.route('**/auth/v1/signup', (route) => {
  97  |       const headers = CORS(route.request().headers()['origin'] ?? '*');
  98  |       if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
  99  |       return route.fulfill({ status: 200, headers, contentType: 'application/json', body: JSON.stringify(SESSION) });
  100 |     });
  101 |     await use(page);
  102 |     expect(leaked, 'every request stays on 127.0.0.1').toEqual([]);
  103 |   },
  104 |   gateway: [
  105 |     async ({ page }, use) => {
  106 |       let custom: Parameters<Gateway['reply']>[0] = () => undefined;
  107 |       const gateway: Gateway = { calls: [], reply: (fn) => (custom = fn) };
  108 |       await page.route('**/v1/generate', async (route) => {
  109 |         const headers = CORS(route.request().headers()['origin'] ?? '*');
  110 |         if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
  111 |         const req = route.request().postDataJSON() as Req;
  112 |         gateway.calls.push(req);
  113 |         const n = gateway.calls.filter((c) => c.kind === req.kind).length;
  114 |         const { status = 200, body } = (await custom(req, n)) ?? { body: OK[req.kind](n) };
  115 |         return route.fulfill({ status, headers, contentType: 'application/json', body: JSON.stringify(body) });
  116 |       });
  117 |       await use(gateway);
  118 |     },
  119 |     { auto: true },
  120 |   ],
  121 | });
  122 | 
  123 | test.beforeAll(async ({ request }) => {
> 124 |   const src = await (await request.get('/src/api.ts')).text();
      |                                    ^ TypeError: apiRequestContext.get: Invalid URL
  125 |   const gateway = /"VITE_GATEWAY_URL":\s*"([^"]*)"/u.exec(src)?.[1];
  126 |   expect(gateway, 'the served bundle needs VITE_GATEWAY_URL (start vite with .env intact; the config blanks it)').toMatch(/^https?:/u);
  127 | });
  128 | 
  129 | // ---- helpers -------------------------------------------------------------
  130 | 
  131 | const chip = '[data-ai-generated="true"]';
  132 | const consentCard = (page: Page) => page.getByTestId('consent');
  133 | const accept = (page: Page) => page.getByTestId('consent-accept').click();
  134 | 
  135 | async function open(page: Page, lang: Lang, tab: 'today' | 'cycle' | 'knowher') {
  136 |   await page.addInitScript((l) => {
  137 |     localStorage.setItem('lei.lang', l);
  138 |     localStorage.setItem('lei.disclosed', '1');
  139 |   }, lang);
  140 |   await page.goto(`/#${tab}`);
  141 |   await expect(page.locator('nav a[aria-current="page"]')).toBeVisible();
  142 | }
  143 | 
  144 | /** Fill the cycle form and press save; the caller settles Consent 1. */
  145 | async function submitCycle(page: Page, s: Ui) {
  146 |   await page.locator('input[name="name"]').fill('Ana');
  147 |   await page.locator('input[type="date"][name="anchor"]').fill(today());
  148 |   await page.getByRole('button', { name: s.actions.save, exact: true }).click();
  149 | }
  150 | 
  151 | /** A confident Today: anchor saved through the form, Consent 1 accepted. */
  152 | async function anchored(page: Page, lang: Lang, s: Ui) {
  153 |   await open(page, lang, 'cycle');
  154 |   await submitCycle(page, s);
  155 |   await accept(page);
  156 |   await expect(page.getByRole('status').getByText(s.actions.saved)).toBeVisible();
  157 |   await page.getByRole('link', { name: s.tabs.today, exact: true }).click();
  158 |   await expect(page.locator('main')).toHaveAttribute('data-state', 'confident');
  159 | }
  160 | 
  161 | // The test-id spans are flex items stretched to full width: click the button inside, not the span's centre.
  162 | const askLei = (page: Page) => page.getByTestId('ask-lei').getByRole('button').click();
  163 | 
  164 | /** Consent 2 must be showing for `her-context-to-ai`, in his language. */
  165 | async function expectConsent2(page: Page, lang: Lang) {
  166 |   const card = consentCard(page);
  167 |   await expect(card).toBeVisible();
  168 |   await expect(card).toHaveAttribute('data-kind', 'her-context-to-ai');
  169 |   await expect(card.getByText(consentOf(lang, 'her-context-to-ai').title)).toBeVisible();
  170 | }
  171 | 
  172 | async function sendChat(page: Page, s: Ui, text: string) {
  173 |   await page.getByLabel(s.knowHer.placeholder, { exact: true }).fill(text);
  174 |   await page.getByTestId('chat-send').getByRole('button').click();
  175 | }
  176 | 
  177 | // ---- es: the full surface ------------------------------------------------
  178 | 
  179 | test.describe('es', () => {
  180 |   const lang = 'es';
  181 |   const s = ui(lang);
  182 | 
  183 |   test('Consent 2 gates the first Ask lei.; Not now sends nothing and leaves the button', async ({ page, gateway }) => {
  184 |     await anchored(page, lang, s);
  185 |     await askLei(page);
  186 |     await expectConsent2(page, lang);
  187 |     await page.getByRole('button', { name: s.consent.notNow, exact: true }).click();
  188 |     await expect(consentCard(page)).toBeHidden();
  189 |     await expect(page.getByTestId('ask-lei')).toBeVisible();
  190 |     await expect(page.getByTestId('ai-result')).toHaveCount(0);
  191 |     expect(gateway.calls).toEqual([]);
  192 |     // Still gated: the next press asks again.
  193 |     await askLei(page);
  194 |     await expectConsent2(page, lang);
  195 |   });
  196 | 
  197 |   test('accepting Consent 2 persists across a reload', async ({ page, gateway }) => {
  198 |     await anchored(page, lang, s);
  199 |     await askLei(page);
  200 |     await accept(page);
  201 |     await expect(page.getByTestId('ai-result')).toBeVisible();
  202 |     await page.reload();
  203 |     await expect(page.locator('main')).toHaveAttribute('data-state', 'confident');
  204 |     await askLei(page);
  205 |     await expect(page.getByTestId('ai-result')).toBeVisible();
  206 |     await expect(consentCard(page)).toHaveCount(0);
  207 |     expect(gateway.calls.map((c) => c.kind)).toEqual(['tip', 'tip']);
  208 |   });
  209 | 
  210 |   test('Ask lei. shows a loading line, then the result card with the AI chip', async ({ page, gateway }) => {
  211 |     let release: (r: Reply) => void = () => {};
  212 |     gateway.reply(() => new Promise<Reply>((resolve) => (release = resolve)));
  213 |     await anchored(page, lang, s);
  214 |     await askLei(page);
  215 |     await accept(page);
  216 |     await expect(page.getByText(s.today.askingHint)).toBeVisible();
  217 |     await expect(page.getByTestId('ai-result')).toHaveCount(0);
  218 |     await expect.poll(() => gateway.calls.length).toBe(1);
  219 |     release({ body: OK.tip(1) });
  220 |     const result = page.getByTestId('ai-result');
  221 |     await expect(result).toBeVisible();
  222 |     await expect(page.getByText(s.today.askingHint)).toBeHidden();
  223 |     await expect(result.getByText(`${TIP.title} 1`)).toBeVisible();
  224 |     await expect(result.getByText(TIP.body)).toBeVisible();
```