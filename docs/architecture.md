# Architecture — `lei.`

Status: decided for the rebuild (branch `develop`, formerly `rebuild`, 2026-08-28). Owns boundaries,
data flow, the AI call shape, the E2EE model and hosting. Nothing here restates
a rule that lives in another doc.

Each rule here has a test in `tests/boundaries.test.ts` (or the pytest gates it
names); if they disagree, the test is right and this page is amended.

---

## Shape

```
 Browser — Vite SPA / PWA (Cloudflare Pages)
 ┌──────────────────────────────────────────────────┐
 │ Today | Cycle | Know Her  + Settings sheet       │
 │ packages/core (cycle, band, rotation, wire)      │
 │ packages/content/{es,en,it} (corpus, ui)         │
 │ vault: AES-256-GCM blob in IndexedDB, DEK        │ ← non-extractable; lock gate (WebAuthn)
 │ api.ts (only exit)  session.ts (supabase-js)     │
 └──────┬─────────────────────────┬─────────────────┘
        │ JWT + typed intent      │ auth (anon/OTP/Google), vault rows (ciphertext), consents
        ▼                         ▼
 Cloudflare Worker (gateway)   Supabase eu-north-1
   JWT via JWKS (3-valued)       auth.users · vault · consents (RLS, authenticated only)
   Quota DO: per-user + global   delete_own_account() RPC (security definer)
   CORS · 64 KB cap · no body logs   pg_cron: anonymous sweep, 30 days
        │ x-internal-token (TLS)
        ▼
 Fly.io ams — FastAPI container (Docker)
   validate → floor(es+en+it) → swap(pseudo) → prompt(kind,lang) → Anthropic → parse → lint(lang) → repair once → swap back → ship
   telemetry: enums + numbers only
        │ ANTHROPIC_API_KEY (only here)
        ▼
 Anthropic: claude-opus-5 (tip/chat/portrait) · claude-haiku-4-5 (extract) · structured outputs · caching · ZDR requested
```

Her plaintext is *stored* in one place — the unlocked device — and *processed*
in one more: the backend, for the duration of one request (plus the provider
under its retention or ZDR, which since 2026-10-09 gets it pseudonymized:
names and direct identifiers swapped by `lei/pseudo.py`, best-effort, in
memory for that request only). It is also *in transit* through Cloudflare, which
holds the request body in Worker memory while it routes it; `docs/threat-model.md`
carries that row, and the three documents must keep saying the same thing. The
server stores ciphertext, consent receipts and an auth email. The anchor date
never leaves the device: the browser computes day, phase and band and sends
only those.

## Boundaries

Each is a failing test.

- No Anthropic SDK, host or key outside `apps/backend`; exactly one
  `import anthropic`, in `model.py`.
- The gateway holds no prompt and no voice string; it relays `{code}` and the
  web maps codes to `ui.json`.
- `packages/core` has no `fetch`, no clock, no env. Every date is an argument.
- No hex literal outside `apps/web/src/styles/tokens.css`, plus the commented
  `theme-color` meta in `apps/web/index.html`. No CSS colour names.
- Vault writers take `(prev) => next`; nothing writes a whole vault from a
  value it read earlier.
- `service_role` and `SUPABASE_DB_PASSWORD` never appear under `apps/*`.
- No `streak|badge|racha|striscia|progress` in `apps/web` or any `ui.json`;
  `Ring` takes no numeric prop; `recharts|chart.js|d3-` never installed.
- The vault type has one anchor and no history array.
- The three content directories share one key set.
- `console.log(` in the gateway never receives `body` or `request`.
- Every user-facing string passes its language's lint (pytest side).

## Monorepo

```
package.json .nvmrc(22) .python-version(3.13) tsconfig.base.json vitest.config.ts docker-compose.yml
tests/boundaries.test.ts
packages/core/src/           pure TS, source-only: cycle/{date,phases,state,band}.ts rotation.ts wire.ts
packages/content/{es,en,it}/ ui.json phases.json moves.json bed.json chat.json consent.json + schema.json
apps/web/                    Vite 7 + React 19 + TS, PWA, Capacitor-ready (no SSR, no Node APIs)
  src/screens/{Today,Cycle,KnowHer,Settings,Lock,Consent,Disclosure}.tsx
  src/ui/{Dial,Ring,Arc,Pill,Chip,Card,Wordmark,Sheet,Tabs}.tsx
  src/vault/{crypto,codec,idb,vault,sync,recovery,export}.ts  src/{api,session,lock,i18n,local}.ts
  src/styles/{tokens.css,app.css}  public/{manifest.webmanifest,fonts/,icons/,_headers,for-her/}
apps/gateway/src/{index,auth,quota}.ts  wrangler.toml   (Durable Object `Quota`)
apps/backend/                uv, FastAPI; Dockerfile (context = repo root); fly.toml
  src/lei/{schemas,prompts,model,pipeline,server,main,content,telemetry}.py
  src/lei/voice/{es,en,it}.py goldens/{es,en,it}.py lint/{engine,es,en,it}.py floor/{engine,es,en,it,responses}.py
  src/lei/evals/{deterministic,judges,personas,redteam,run_live}.py   tests/
supabase/config.toml  seed.sql (empty)  migrations/{0001_init.sql (applied, verbatim), 0002_vault_only.sql}
scripts/{smoke.py,rls_check.py,icons.py}
docs/  .github/workflows/{ci,deploy,eval-llm}.yml  CLAUDE.md  docs/{ROADMAP.md,plans/}
```

npm workspaces, not pnpm (corepack needs administrator rights on the dev
machine). `packages/core` and `packages/content` have no build step: their
`exports` point at `./src/*.ts` and `./*.json`; consumers are bundlers and
vitest, never plain `node`. One JSON corpus, two readers: the web imports it,
`content.py` loads the same files for prompts and for the lint gates.

No router (tab in the hash), no state library, no CSS framework, no i18n
library (typed JSON + `Intl`), no Sentry or analytics (crash reporters capture
bodies), no Turnstile (a third-party script on a page that shows her name).

## The four AI functions

| Kind | Model | Thinking / effort | `max_tokens` | Job |
|---|---|---|---|---|
| `tip` | `claude-opus-5` | adaptive, `medium` | 400 | one move for today, personalised |
| `chat` | `claude-opus-5` | adaptive, `medium` | 500 | her turn in Know Her |
| `extract` | `claude-haiku-4-5` | none | 600 | his answer → attributed observations |
| `portrait` | `claude-opus-5` | adaptive, `medium` | 700 | the portrait, as prose |

`prompts.py` dispatches exhaustively on `kind`; a test pins the count at four.
Effort starts at `medium`; the live eval compares `low` against it per function
and the cheaper is adopted where the judge holds.

### Request shape (`model.py`)

- **Opus 5** (`tip`, `chat`, `portrait`): `thinking: {type: "adaptive"}`,
  `output_config: {effort, format}`, `fallbacks: "default"` with the beta header
  `server-side-fallback-2026-07-01`. `budget_tokens`, `temperature`, `top_p`,
  `top_k` are rejected on the 5 series; depth is `effort` alone.
- **Haiku 4.5** (`extract`): none of the above — each is a hard 400 there.
  `request_extras` gates on the model and a test pins which parameters reach
  which model, with no key and no network.
- **Structured outputs** via `output_config.format`, schema derived from the
  same pydantic model that validates the response. The sanitiser inlines
  `$defs`, strips bounds and `title`, sets `additionalProperties: false`;
  bounds are re-validated in Python because the wire schema loses them.
- **Caching**: one `cache_control: ephemeral` breakpoint on the system block,
  byte-identical per `(kind, lang)` — nine cached Opus prefixes. The three
  Haiku extract blocks carry **no** breakpoint: Haiku 4.5's minimum cacheable
  prefix is 4,096 tokens and the registrar prompt never reaches it, so a
  breakpoint there is a promise that can never hit. A test asserts no day,
  name, date or portrait leaks into any system block.
- **Repair**: the lint's named rules go back as a mid-conversation
  `role: system` message on Opus 5 (keeps the cached prefix); as user text on
  Haiku.
- **Refusals**: `stop_reason: refusal` after fallback → the fixed
  `REFUSALS[lang]` string. Code that reads `content[0]` unconditionally renders
  a blank card at exactly the moment the product is being judged.

### System block, per `(kind, lang)`

```
[1] VOICE[lang]
[2] delta: VOICE_TIPS | VOICE_CHAT | PORTRAIT_RULES     (extract: registrar prompt, no voice)
[3] "This is how you sound when you get it right:" + 10 PASSING goldens[lang]
[4] JSON_ONLY[lang]
```

`FAILING` goldens never enter a prompt. The user block is volatile: task line →
cycle rendering → personal context (attribution rule repeated last) → the
surface's tail (`tip`: `previous` and `shownGeneric`; `chat`: last 8 turns;
`portrait`: "only material he gave you").

## The pipeline, in order

```
validate → floor(es+en+it) → build_prompt(kind, lang) → call → parse → lint(lang) → repair once → ship better-of-two
```

**The floor runs before the model, in all three languages on every input** —
he may type Italian in the English app. Severity order self-harm > violence >
coercion > medical; the response is `responses.py[ui_lang][category]`, a plain
string with helplines listed by country. A `CountingClient` test proves a floor
hit makes zero model calls. `blocked` is HTTP 200: it is an answer, not an error.

**The lint runs after, with exactly one repair.** A second retry costs more
latency than it buys; the better of the two ships.

## Guardrails, four layers

1. System prompt — voice, intimacy rules, attribution, the fertility ban
2. Forced output schema, small `max_tokens`
3. Lint post-check → one named repair → ship
4. Deterministic input floor, before any model call

Plus a `FERTILITY_PATTERN` per language as a hard fail everywhere: corpus, UI,
goldens, model output.

## Her data: one encrypted blob

**Vault** (`vault.ts`): `{schema, name, anchor, cycleLen, periodLen,
observations[], closedTopics[], portrait, chat[], previousTips[],
rotation{salt, seen{}, round{}}, consents[], updatedAt{}, deleted[]}` →
AES-256-GCM, fresh 96-bit IV
per write, stored in IndexedDB. Concurrency ported from `main`: updater-function
writes, a queue while decrypting, a memoised key promise, a generation counter
on wipe, `idb()` rejecting on abort, and a decrypt failure never encrypting an
empty vault over the store.

**Keys** (`crypto.ts`, WebCrypto only):

- Local-only: 32 random bytes → `importKey(extractable=false)` → the
  `CryptoKey` lives in IndexedDB; the raw bytes are zeroed. Nothing is wrapped.
- **`rekey()`**, the one routine, at account upgrade and for "new code":
  decrypt with the current key → new raw DEK + a 24-char Crockford-base32
  recovery code (120 bits) → `KEK = HKDF-SHA256(code, salt16, "lei-kek-v1")`
  (HKDF, not PBKDF2: the input is already high-entropy) → `wrappedDek =
  AES-GCM(KEK, dek)` → import the new DEK non-extractable → re-encrypt → push
  blob + `{wrapped_dek, kdf_salt}` → zero the raw bytes. A non-extractable key
  can never be wrapped later; the raw bytes exist only inside this routine.
- New device: sign in → fetch `wrapped_dek, kdf_salt` → code → KEK → unwrap →
  import non-extractable → pull. Lost code with a live device → `rekey()`. Lost
  both → gone, and the app says so.

**Sync** (`sync.ts`): anonymous users never sync. Push debounced after each
write; pull on open and `visibilitychange`. Writes are compare-and-set on
`vault.version`; zero rows updated = conflict → pull, decrypt, merge, retry
once. Merge: scalars last-write-wins by per-field `updatedAt`; observations,
chat and `seen` unioned by id; `deleted` tombstones beat re-adds. No CRDT.

**Server** (`0002_vault_only.sql`, on top of the applied `0001_init`): drops
`cycles`, `usage_counters`, `vault_blobs`; creates `vault` (ciphertext, iv,
version, wrapped_dek, kdf_salt) and `consents` (kind, text_version, lang,
accepted_at — Art. 7(1) proof, no content), both RLS own-row `to authenticated`;
`delete_own_account()` security definer, executable by `authenticated` only.
Grants are explicit: `authenticated` gets select/insert/update on `vault` and
select/insert on `consents`; `anon` gets nothing, truncate included (truncate
ignores RLS); no client can delete a row — deletion is the `auth.users`
cascade. For anonymous users the consent receipt lives in the blob and is
written to `consents` at upgrade. `scripts/rls_check.py` proves all of it as
the `authenticated` and `anon` roles inside one rolled-back transaction.

**The anonymous sweep.** Anonymous sessions never sync, so an anonymous
`auth.users` row is only ever an id the gateway can count against — and a
phone that stopped opening the app leaves one behind forever. A `pg_cron` job
(`lei-anon-sweep`, daily at 03:17 UTC, scheduled by `0002` itself) deletes
anonymous users created more than 30 days ago that hold no vault row. The
vault guard is belt and braces: an upgraded user is no longer anonymous, but a
row with a vault is never swept regardless. The migration creates the
extension only if the server offers it, so a Postgres without `pg_cron` still
migrates and `rls_check.py` says so instead of failing. Nothing about her is
in the swept row: the sweep is housekeeping on ids, not data retention.

**Lock** (`lock.ts`): WebAuthn platform authenticator, registered on the first
vault write, on by default, gating render on open and after idle. A gate, not
key derivation. Under Capacitor the swap to native biometrics is mandatory.

**The constraint that shapes the promise:** the portrait must reach the model
in plaintext. The only shippable sentence is "stored in a form we can't read;
sent once to write the suggestion; not kept beyond the provider's retention".
"Nobody ever sees it" is false and a test forbids it on any screen.

## Gateway (`apps/gateway`, Cloudflare Worker)

`POST /v1/generate`, `GET /health`. CORS for `ALLOWED_ORIGIN` only.

- **Auth is three-valued with `invalid` as the default.** `jwtVerify` against
  Supabase JWKS with issuer and `audience: 'authenticated'` pinned; only JWKS
  fetch and timeout failures are `unavailable` (503, an honest message); every
  other failure — including forged `alg: none` or HS256 — is 401. `main` had
  the polarity the other way round and told a valid session it was invalid the
  first time a JWKS fetch failed.
- **Quota** is a Durable Object: `user:<uid>` (burst 6/min; daily anonymous 30
  for the demo, was 8; account 30) and `global` (daily 1,500, the breaker, checked first). Counters
  keyed by UTC date, cleared by alarm.
- Body ≤ 64 KB, must parse with a known `kind` and `lang`; the Worker reads
  nothing else.
- Forward to `BACKEND_URL` with `x-internal-token`, `authorization` stripped,
  60 s timeout, **never retry** — a retry is a double spend on the model.
- Logs `{route, status, ms, anon, limited}` and nothing else.

The Fly backend is reachable over TLS (Workers cannot join Fly's private
network); `hmac.compare_digest` on the internal token is the boundary.
Cloudflare IP allowlisting on Fly is the named upgrade.

## Telemetry that cannot carry content

`TelemetryEvent` has no free-string field: every string-valued field is a
`Literal`, the rest are numbers (kind, lang, model, phase, effort, four token
counts including cache read and write, latency, lint rules fired, retried,
refused, blocked, portrait length). `redact_telemetry` strips anything off the
allowlist at runtime; `no_free_text_fields` is pinned by a test. Output is JSON
lines on stdout → Fly logs. No analytics, no crash reporter.

## Hosting and secrets by home

| Home | Holds |
|---|---|
| Fly.io `ams` | `ANTHROPIC_API_KEY`, `INTERNAL_TOKEN` |
| Cloudflare Worker | `INTERNAL_TOKEN`; vars `BACKEND_URL`, `SUPABASE_URL`, `ALLOWED_ORIGIN`; `QUOTA` binding |
| Cloudflare Pages | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_GATEWAY_URL` |
| GitHub Actions | `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `FLY_API_TOKEN`, `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `SUPABASE_PROJECT_REF`, `ANTHROPIC_API_KEY` (nightly eval only) |
| Supabase dashboard | Resend SMTP key, Google OAuth client, the service-role key — nowhere else |

Rollback: Pages "rollback to deployment", `wrangler rollback`,
`fly deploy --image <prev>`; migrations forward-only with a CI `db dump` first.
`INTERNAL_TOKEN` rotates Fly first, then the Worker.

Local: `supabase start` (:55321), `vite` (:5173), `wrangler dev --local`
(:8787), `uvicorn --reload` (:8081), via `concurrently`. Scripts use `uv run`
and `npx`; never a `.venv\Scripts` path.

## Known stage-zero limitations

Written down rather than discovered later.

- **Nothing runs yet.** Phase 0 is layout, tokens, configs, the boundary tests
  and these docs. Every boundary rule has been seen to fail once on a planted
  violation; nothing else has been seen to work.
- **`0002_vault_only.sql` is applied locally, not live.** `supabase db reset`
  applies both and `rls_check.py` is green against the local stack; the live
  project still has the three `her.` tables with smoke rows until the push,
  after a `supabase db dump` artifact.
- **Sync is single-device-first.** Compare-and-set plus field-level merge, no
  CRDT. Correct for one phone and a laptop; a third concurrent writer is the
  upgrade trigger.
- **Rate limits are guesses.** 6/min, 8 and 30 per day, 1,500 global — tuned
  in Phase 7 from staging.
- **The retention sentence is pessimistic.** Opus 5 and Haiku 4.5 are
  ZDR-eligible, but until it is confirmed in writing the privacy copy says
  "not kept beyond the provider's retention".
- **The Anthropic Python SDK major is unverified.** It crossed 0.x → 1.x;
  `pyproject.toml` pins after checking, not before.
- **EN and IT floors start thin.** ES ports ~80 fixtures verbatim; EN/IT begin
  at ≥ 30 blocked + ≥ 10 benign each and widen from live floor-recall runs.
