# Handoff — `lei.`

Last session: 2026-09-08, the Google upgrade path. It had never worked, in two independent ways,
and both failed silently; both are fixed and proven against the real local stack. The 2026-09-02
over-engineering audit below is still findings only — nothing from it has been applied. Phases 0–6's
code is done; what is left before a real user is paperwork, accounts and a lawyer. OAV decided to
rebuild `her.` from zero as `lei.` on the orphan branch `rebuild`; `main` is the quarry, checked
out read-only as a git worktree at `../LEI-main`. The approved plan (nine phases to production)
is at `C:\Users\OAV\.claude\plans\lets-do-a-plan-vectorized-flurry.md`; the twelve locked
decisions and the judged design corrections are logged in `product-status.md`. Read `CLAUDE.md`
first, then `docs/architecture.md`; this file is the state of play, those are the rules.

**Committed on `rebuild`, every gate green at each commit:**

- `c041bd0` Phase 0 — the skeleton: npm workspaces (`@lei/core`, `@lei/content`, `@lei/web`,
  `@lei/gateway`), Python backend `lei` (uv), tokens.css as the only hex file, 13 boundary rules
  as failing tests (planted violations seen to fail), CI, docker build from the repo root, the
  rewritten docs (CLAUDE.md, brand, spec-voice, spec-intimacy, spec-personalization,
  architecture, product-status).
- `ec401db` Phase 1 — core cycle math with a single anchor (no history), the luteal-late band,
  a seeded no-repeat rotation, zod wire types; trilingual content JSON read by both TS and
  Python; the three screens on the Lei brand (dial, register line, hero move + "another", in-bed
  line, phase cards, Know Her scaffold, Settings sheet, disclosure, WebAuthn lock gate); the
  AES-256-GCM vault in IndexedDB with the updater/queue/generation guards from `main` and the
  `rekey()` primitives; lazy anonymous Supabase session; ring icons. Playwright smoke 30/30 at
  390×844 in three languages with axe (contrast on) and a no-request-leaves-127.0.0.1 assertion.
- `77349be` Phase 2 — VOICE/goldens/lint/floor per language (ES ported and dialled up, EN and IT
  native), a lint engine with per-surface exclamation/question semantics and the
  conditional-marker desire guard, a floor engine that runs all three languages' rules on every
  input and answers in the UI language, and the corpus: 74 moves + 34 bed lines per language,
  every string lint-clean, corpus-size gate hard. A reviewer read every line; the regex misses
  it found are fixed in the JSON.

- `48944be`, `912cef9`, `c3b2150` Phase 3 — pydantic schemas mirroring `wire.ts`, prompts per
  language with a byte-identical cached system block per (kind, lang), `model.py` as the only
  anthropic importer (beta endpoint; adaptive thinking + effort + fallbacks on Opus 5 only;
  nothing and no cache breakpoint on Haiku), the pipeline (floor → prompt → call → parse → lint →
  one repair → ship the better; Literal-only telemetry), the eval harness (three judges, 12
  personas and red-team seeds per language, live runner). Three live eval passes (~$5 total)
  found and closed: output caps stripped by the API (now stated in characters, repaired with the
  pydantic error, soft-trimmed within 15%, else `invalid`); the boss-battle line read as a period
  gag (moved onto him); EN regeneration collapse (rotation named); deflections smuggling
  forecasts. Floor batches four to six banked from paraphrase misses; recall ≈ 60%.
- `f508d37` Phase 4 — the Worker gateway (JWKS auth with invalid as default, Quota Durable Object,
  CORS, cap, no retry, five-field logs; 24 tests in workerd), `api.ts` as the single egress,
  AI wired into Today and Know Her with the AI chip, Consent 1 before the first anchor save and
  Consent 2 before the first AI call, the storage note, 13 more Playwright tests against a mocked
  gateway, `scripts/smoke.py`. Verified live through the real local stack (Supabase 55321 →
  Worker 8787 → backend 8081 → Opus 5) in three languages, with the floor blocking at zero model
  calls and the burst limit tripping.

- `e9a531b`..`782a883` Phase 5 — `0002_vault_only.sql` (vault + consents, RLS own-row `to
  authenticated` with explicit grants, `delete_own_account()`, a guarded pg_cron sweep of
  month-old anonymous users), proven by `scripts/rls_check.py` the way Postgres evaluates it;
  the E2EE sync layer (CAS push with merge-on-conflict, pull, `rekey()`/recovery code, restore,
  Art. 20 export, email-OTP and Google upgrade) and the screens that drive it. Verified two ways:
  59 web unit tests against a fake PostgREST that honours the compare-and-set, and
  `apps/web/e2e/sync.spec.ts` driving two browser contexts against the real local Supabase —
  A upgrades and is handed a code, B signs in with the mailed code and restores, her name and day
  cross devices, a change on B reaches A, and Delete everything leaves no row.
- `34ef1ad`, `c937417` Phase 6 (documents) — the compliance pack: controller memo, DPIA v2,
  Art. 14 and Art. 30, breach procedure, DSAR playbook, retention, subprocessors, AI Act memo,
  threat model, privacy and terms in three languages, the consent texts, the Anthropic retention
  note; `docs/legal/` archives dated Cloudflare, Resend and Fly copies. The consent bodies are
  hashed against their versioned documents by a test, the "nobody can see" claim is now a rule
  with a test on every surface, and Settings opens the public `/for-her/<lang>.html`.

- `1aa3597`, `1dca990`, `0194264`, `368fa9f` Hardening, 2026-09-01 — the AI Act's Art. 50(2)
  marker (`generated: Literal[True]` on every ok response, required by the browser's zod contract,
  pinned by `TestGeneratedMarker`); `deploy.yml` written and unreachable until the secrets exist,
  plus `docs/runbooks.md` (secrets by home, why `INTERNAL_TOKEN` rotates Fly-first, rollback per
  target and the one that has none); `npm audit --omit=dev` and `pip-audit` in CI, both clean.
  **`ci.yml` was run step by step, verbatim** — including `npm ci` and `uv sync` without the dev
  flag, and pytest with `.env` moved aside — all green; only the GitHub-specific half (checkout,
  the setup actions, `--with-deps`) is still unexercised, because there is still no remote.
  Two promises that had never been tested now are: the shipped CSP (`npm run csp` serves the real
  build with `_headers` and found zod 4 filing a `script-src` violation on every load, fixed with
  `z.config({ jitless: true })`) and offline (`npm run offline`, the only place a service worker
  exists, since it registers only in a production build). The app lock is driven by a Chromium
  virtual authenticator: it enrols, gates, and **stays shut when verification is refused**;
  `watchIdle` is unit-tested; and "the lock is a gate, not a key" is now a boundary rule —
  nothing under `src/vault` imports it.

- `a52ef9c` The Google upgrade, 2026-09-08 — it had never once run: `linkGoogle` calls
  `linkIdentity` on the anonymous user, which GoTrue refuses with `manual_linking_disabled` unless
  manual linking is on, and `supabase/config.toml` had it off with no `[auth.external.google]`
  stanza at all. And the return did nothing: the email upgrade finishes inside one handler, which
  is where `afterSignIn` was called from, while Google's finishes as a fresh page load — so an
  upgrade through Google left him with an account and no recovery code, no vault row and no
  restore offer on a later phone. A session mark set before leaving is read on the way back, `App`
  lands him in Settings, and Settings does the same key work the email path does inline; the
  button also reports the failure it had been swallowing. One e2e test covers both arms against
  the real stack, and was watched to fail with `takeGoogleReturn` planted to return false. The
  authorize endpoint was probed directly both ways. `docs/runbooks.md` now names the two dashboard
  settings Phase 7 needs, because each fails in its own quiet way.

**Phase 6's remaining half is not code**: the ZDR confirmation from Anthropic, the Fly.io DPA
(dashboard-only download), a native-reader pass on the EN and IT copy, and the legal review
itself. Privacy and terms are written but not published: where they live is a Phase 7 decision,
so their Settings entries are deliberately inert rather than pointing at a 404.

## Status

```
npm install && (cd apps/backend && uv sync --group dev)
npm run typecheck      # tsc -b, web, gateway, tools, e2e
npm test               # root vitest + web vitest + gateway (workerd) + pytest
npm run eval           # boundaries + pytest gates
npm run e2e            # Playwright (installs: npx playwright install chromium)
npm run csp            # the shipped CSP against the real build
npm run offline        # the service worker and the offline promise
npm run build:web
npm run dev            # vite :5173 + wrangler :8787 + backend :8081 (needs apps/backend/.env)
docker build -f apps/backend/Dockerfile .
```

`apps/backend/.env` exists locally (ANTHROPIC_API_KEY, INTERNAL_TOKEN, LEI_DEV=1) and is
gitignored; the backend never loads the repo-root `.env` (it holds the DB password, which the
backend has no use for).

## Invariants pinned by tests — do not "fix" these

- Only `apps/backend/src/lei/model.py` may import `anthropic` (`tests/boundaries.test.ts`).
- No hex outside `apps/web/src/styles/tokens.css`; `index.html`'s theme-color must equal `--ink`;
  `public/` (manifest, icons) is the documented exception.
- No gamification vocabulary in `apps/web` or any content JSON; `Ring` takes no numeric prop.
- Vault writers take `(prev) => next`; `update({...})` fails the build.
- The three content directories share one file set and one key set; every string passes its
  language's lint (`test_content_voice.py`); the fertility rule is a hard fail everywhere.
- Passing goldens are lint-clean; each failing golden fires the rule named by its tag; the ten
  `BREAKS` keys are identical across languages.
- The floor runs before the model on every input, in all three languages, severity
  self-harm > violence > coercion > medical; blocked responses ship verbatim in the UI language.
- The system block per (kind, lang) is byte-identical across requests and carries no day, name,
  date or portrait (Phase 3, `test_prompts.py`).
- `packages/core` reads no clock and no environment except `cycle/date.ts`.

## The 2026-09-02 audit — findings only, nothing applied

A repo-wide over-engineering pass (`/ponytail-audit`, two sweeps) over all 279 tracked files.
Nothing was changed; this is the list, ranked by size, so the next session can take it or leave it.
The honest headline is that the codebase is lean: **every dependency in all four manifests is
imported and used, and there is no dead dependency to remove.** What there is, is dead weight
around the edges.

Worth doing, biggest first:

1. **`assets/cycle-companion-v15.jsx` (1,252 lines) and `assets/support.js` (1,603 lines) are
   dead.** Neither is referenced by any import, script, test or config in the rebuild, and both
   are the same bytes as `../LEI-main/assets/` modulo CRLF (76,087 vs 74,835 = exactly 1,252
   newlines; 59,650 vs 58,047 = exactly 1,603). `support.js` is generated dc-runtime whose only
   consumer is one `<script src>` in the brand guide. CLAUDE.md already says the quarry is where
   the prototype lives. Keep `Lei - Brand Guide.dc.html` — `docs/brand.md` and `tokens.css` name
   it as the source of record.
2. **`docs/legal/` is 4.7 MB of saved vendor pages** carrying 10–109 `<script>` tags of vendor
   app JS each (the Anthropic retention page alone is 686 KB / 109 scripts). The evidentiary need
   is text plus retrieval date plus the hash already recorded. Extracted text would be ~50 KB.
   Check with the lawyer before trimming — this is the archive that backs the Art. 28 position.
3. **`supabase/config.toml` is 426 lines of `supabase init` boilerplate** (225 comment lines),
   carrying `[auth.sms]`, `[auth.sms.twilio]`, `[auth.mfa*]`, `[auth.external.apple]`,
   `[auth.web3.solana]`, `[auth.third_party.{firebase,auth0,aws_cognito,clerk}]`,
   `[auth.oauth_server]`, `[storage.{s3_protocol,analytics,vector}]`, `[realtime]`,
   `[edge_runtime]`, `[analytics]`, `[experimental.pgdelta]` — every one `enabled = false`, which
   is also the default. Keep the ~15 stanzas actually set.
4. **Phase scaffolding that outlived its phase.** `tests/test_model_request.py` still carries a
   local `_Spec` dataclass duplicating `PromptSpec`, `_double_specs()`, an `_specs()` fallback, a
   `try/except ImportError` around `lei.prompts` and a `pytest.skip("lei.prompts not present
   yet")` — none of it can execute since Phase 3. Same dead `except ImportError` in
   `test_output_schema.py:59`. And `tests/boundaries.test.ts:304` has
   `if (!existsSync(join(src, 'vault'))) return;` — a Phase 1 guard that is now a vacuity hole in
   the one file whose stated doctrine is that no rule may pass by scanning nothing.
5. **CI builds the web app three times per run** — `npm run build:web` at `ci.yml:29`, then
   `buildWeb(ROOT)` inside `csp_check.mjs`, then again inside `offline_check.mjs`. The last two
   are byte-identical (same `BUILD_ENV`). Build once, skip when `dist/` is fresh.
6. **`Chip`'s `tone` prop is never passed** at either call site; cutting it also kills
   `.chip-ember/.chip-gold/.chip-oxblood` and their six tokens.
7. **Eight tokens are defined and referenced by no rule**: `--ring-gradient`, `--cream-40` (only
   named in a comment explaining why it fails contrast), `--size-mono-34`, `--size-serif-58`,
   `--size-serif-28`, `--size-ui-28`, `--track-24`, `--track-16`.
8. **Eleven `localStorage` read/write sites across seven files**, each with its own try/catch and
   comment (~66 lines). One `local.get/set/del` module of ~12 lines.
9. **The category and band lists exist in four places**: `wire.ts`, `schemas.py`,
   `evals/personas.py:18-40` (three bare tuples) and `screens/KnowHer.tsx:13`. `get_args(Category)`
   and `CategorySchema.options` already give them.
10. Smaller: `packages/core/src/index.ts` (the bare `@lei/core` barrel has zero importers — all 14
    imports use a subpath); `ui/Arc.tsx` (a module and four import lines for `<hr class="arc">`);
    the three 8-line `__init__.py` lang-module wrappers; `vault.ts`'s private `AAD` and `hex()`
    duplicating `codec.ts`'s exports plus the test that exists only to pin them equal;
    `boundaries.test.ts:249-260` duplicating `parity.test.ts:34`; `Settings.tsx` importing the
    whole `package.json` to render a version permanently `"0.0.0"`; `docker-compose.yml` running
    what `npm run dev:backend` already runs; `test_floor.py:166` hand-rolling
    `spec_from_file_location` where `importlib.import_module` would do; the axe pass running
    3 langs x 3 tabs on a DOM that only differs in string content.

Total if all of it went: about **-3,400 lines and -4.6 MB, and no dependency removed.**

Deliberately **not** cut, and the next session should not "tidy" them: the eval harness (~2,400
lines) is gated in CI and earns it; `schema.test.ts`'s 50-line JSON Schema checker is the right
call over pulling in ajv; the zod/pydantic wire mirror is a real two-language boundary and
`AiResponseSchema` validates untrusted input; the five `ponytail:` markers in `account.ts`,
`idb.ts`, `recovery.ts` and `sync.ts` are logged deferrals, not oversights.

## Gotchas that cost time this session

1. A background `until` loop waiting on a Workflow's task output file must test `-s`
   (non-empty), not `-f`: the file is created empty at launch.
2. Python's `write_text` on Windows writes CRLF unless `newline='\n'`; `.gitattributes`
   normalises the index, but the working copy then shows spurious CRLF warnings. Always pass
   `newline='\n'`.
3. `@cloudflare/vitest-pool-workers` 0.12 caps vitest at 3.2.x; the root pins `~3.2.0`. Moving to
   vitest 4 means pool-workers ^0.22 + wrangler ^4.124 + workers-types ^5 together.
4. The Worker's `compatibility_date` is pinned to 2026-03-10 (what the pinned runtime supports);
   raise it when wrangler is bumped.
5. A plain Playwright script outside `apps/web` resolves a different Playwright and asks for a
   browser that is not installed; run scripts from inside `apps/web`.
6. The brand guide draws the primary button as ink text on ember; cream on ember is 3.25:1 and
   fails axe. `brand.md` says so now.
7. A date built with `toISOString()` is a day out on either side of local midnight; the e2e
   anchors are computed on the local calendar, like `localToday()`.
8. The local Supabase runs on 553xx because another project on this machine holds 54321/54322.
9. `supabase status -o json` gives the publishable key; `apps/web/e2e/sync.spec.ts` skips
   unless `SUPABASE_ANON_KEY` is exported, so `npm run e2e` stays green without Docker.
10. A `cd` inside one Bash call persists into the next call in this harness. Absolute paths, or
    an explicit `cd` back to the repo root, or the second call reads the wrong tree.
11. `grep -rn` across the repo root from Bash walks `apps/backend/.venv` and `node_modules` and
    times out; use the Grep tool, or scope the path.
12. `supabase start` began failing on `supabase_analytics_lei container is not ready: unhealthy`
    partway through 2026-09-08, after three clean starts the same day. Logflare boots and logs
    normally; only its health check times out, and the CLI then tears the whole stack down.
    `supabase start -x logflare,vector` works every time. Nothing in this repo reads Logflare —
    it is the Studio log viewer — so `[analytics] enabled = false` is the other way out.

## What is NOT done, stated plainly

- **Phase 7 (production) has not started and needs OAV**: no Fly app, Pages project, Worker,
  Resend account or custom domain exists, `0002` is applied locally but not pushed to the cloud
  project, and every one of those costs money or a signature. `fly auth whoami` works on this
  machine; nothing was created.
- **Phase 8 (soft launch)** unstarted.
- **The Google path is now exercisable locally but never completes a real Google sign-in**:
  the provider carries placeholder credentials so the stack boots, and the e2e stubs
  `accounts.google.com`. What is proven is our two halves — the authorize URL is issued, and the
  return is finished in Settings. A real round trip waits for a Google OAuth client at Phase 7.
  `linkGoogle` is still linking only: a second phone whose account already carries the Google
  identity needs `signInWithOAuth`, which is the standing `ponytail:` marker in `account.ts`.
- **Chat register**: her turn now converses and closes with one question; the judge has not
  re-scored chat fixtures since that prompt change.
- **Floor recall** sits around 60% on generated paraphrases; coercion is the weakest category.
  Bank a batch from every live run.
- **Nothing is deployed.** `fly auth whoami` works on this machine (arroscar@gmail.com) but no
  Fly app, Pages project, Worker or Resend account exists yet. Creating them costs money and is
  OAV's call at Phase 7.
- **The app has only run in a desktop browser at phone width.** Install on a real phone is a
  Phase 1 exit criterion still owed to OAV (the lock, the 1 a.m. brightness, the home icon).
- **Legal:** the Art. 9 basis for her data (his consent is not hers) still needs the lawyer;
  the E2EE design and the controller/processor memo (Phase 6) are the position to test.
  Trademark/domain for "lei." unfiled.
- **Native-reader review** of the EN and IT copy has not happened; the reviewer's
  translated-sounding list was applied, the register list (f) is in the Phase 2 review output.

## Next, in order

1. Decide on the audit list above. The two dead `assets/` files and the phase scaffolding are
   free; the `docs/legal/` trim should wait for the lawyer, since that archive is the evidence.
2. Phase 6's remaining half: Fly.io DPA, ZDR confirmation, native-reader pass on EN/IT, legal
   review.
3. Phase 7: production (needs OAV: Fly app, Pages, Worker, Resend account, and the Supabase auth
   settings the Google button depends on — the provider with a real OAuth client, and manual
   linking on; `docs/runbooks.md` § 4 has both).
4. Phase 8: soft launch ES first.
5. Owed to Phase 5 whenever the cloud project is touched: `supabase db dump` first, then
   `supabase db push` for `0002`, and paste the two OTP templates into the project's Auth
   settings — the sign-in code does not exist without them.

<!-- pmctl:handoff v1 -->
```json
{
  "project": "lei",
  "org": "ai safe earth",
  "status": "green",
  "updated": "2026-09-09",
  "deadline": null,
  "people": [
    "oav"
  ],
  "plans": [
    {
      "name": "rebuild",
      "path": "product-status.md",
      "status": "active"
    }
  ],
  "phases": [
    {
      "name": "Spine (her., main)",
      "status": "done",
      "start": "2026-08-17",
      "end": "2026-08-28",
      "plan": "rebuild",
      "decisions": []
    },
    {
      "name": "P0 Skeleton",
      "status": "done",
      "start": "2026-08-28",
      "end": "2026-08-28",
      "plan": "rebuild",
      "decisions": [
        {
          "date": "2026-08-28",
          "text": "Rebuild from zero as lei. on orphan branch rebuild; main is the quarry at ../LEI-main; port assets by hand, never merge"
        },
        {
          "date": "2026-08-28",
          "text": "Voice = v15 prototype register + hard floor; narrator the woman in her fifties; brand guide wins incl. the dial; ES/EN/IT written natively"
        },
        {
          "date": "2026-08-28",
          "text": "Her data E2EE in one blob; rekey() mints DEK and recovery code together because a non-extractable key cannot be wrapped later; single anchor date, no history"
        },
        {
          "date": "2026-08-28",
          "text": "Hosting: Cloudflare Pages + Worker (Durable Object quota) + Fly.io ams Python backend + Supabase eu-north-1; sign-in email OTP via Resend EU + Google, Apple deferred"
        },
        {
          "date": "2026-08-28",
          "text": "Content is JSON in packages/content read by both TS and Python; tokens.css is the only hex file; vitest pinned ~3.2 for the workers pool"
        }
      ]
    },
    {
      "name": "P1 Core, shell, vault, lock",
      "status": "done",
      "start": "2026-08-28",
      "end": "2026-08-28",
      "plan": "rebuild",
      "decisions": [
        {
          "date": "2026-08-28",
          "text": "Today shows one hero move + another; rotation day-change bookkeeping in localStorage lei.shown holds corpus ids only"
        },
        {
          "date": "2026-08-28",
          "text": "Primary pill is ink on ember as the guide draws it; cream on ember fails contrast"
        }
      ]
    },
    {
      "name": "P2 Voice system and corpus",
      "status": "done",
      "start": "2026-08-28",
      "end": "2026-08-28",
      "plan": "rebuild",
      "decisions": [
        {
          "date": "2026-08-28",
          "text": "Floor runs all three languages' rules on every input and answers in the UI language with country-listed helplines"
        },
        {
          "date": "2026-08-28",
          "text": "Exclamation semantics live in the lint engine per surface (tip: max one, never in the last sentence; chat: none; ui: max one); desire claims allowed only after a conditional marker in the same sentence"
        },
        {
          "date": "2026-08-28",
          "text": "Corpus-size gate hard from Phase 2: 74 moves and 34 bed lines per language"
        }
      ]
    },
    {
      "name": "P3 Backend pipeline and evals",
      "status": "done",
      "start": "2026-08-28",
      "end": "2026-08-28",
      "plan": "rebuild",
      "decisions": [
        {
          "date": "2026-08-28",
          "text": "Output caps are stated in characters and repaired with the concrete pydantic error; a still-over answer within 15% is cut at a sentence; otherwise invalid, never a blank card"
        },
        {
          "date": "2026-08-28",
          "text": "The boss battle is against his urge to be right: the calibrated judge read the v15 title as a period gag twice, and the shoulder rule outranks the prototype's phrasing"
        },
        {
          "date": "2026-08-28",
          "text": "The regeneration rotation is named in the prompt (sense, scale, place, time; never chores twice); floor batches are banked from every live run"
        }
      ]
    },
    {
      "name": "P4 Gateway, AI in the UI, consents",
      "status": "done",
      "start": "2026-08-28",
      "end": "2026-08-28",
      "plan": "rebuild",
      "decisions": [
        {
          "date": "2026-08-28",
          "text": "Gateway auth polarity: invalid is the default, unavailable only for a key-server outage; the Quota DO counts only allowed calls and the global breaker is taken first"
        },
        {
          "date": "2026-08-28",
          "text": "Consent 2 gates the first AI call of any kind, tip included; receipts live in the vault until account upgrade"
        },
        {
          "date": "2026-08-28",
          "text": "Chat is a conversation, not a tip: task_chat says so and closes with one question"
        }
      ]
    },
    {
      "name": "P5 Sync, recovery, account, export, deletion",
      "status": "done",
      "start": "2026-08-28",
      "end": "2026-08-29",
      "plan": "rebuild",
      "decisions": [
        {
          "date": "2026-08-29",
          "text": "A device joining an account that already has a vault restores and never issues a code: issuing rotates the DEK and strands the phone holding the old one"
        },
        {
          "date": "2026-08-29",
          "text": "In the merge a value beats an absence when neither side stamped the field, or a restore onto a fresh phone drops her name"
        },
        {
          "date": "2026-08-29",
          "text": "The OTP email templates live in the repo and carry {{ .Token }}: Supabase's default mail has a link and no code, and the app asks for a code"
        }
      ]
    },
    {
      "name": "P6 Compliance pack",
      "status": "active",
      "start": "2026-08-28",
      "end": null,
      "plan": "rebuild",
      "decisions": [
        {
          "date": "2026-08-29",
          "text": "Consent bodies are hashed against their versioned documents by a test; an unversioned edit fails the build because the receipts already collected would stop meaning what they say"
        },
        {
          "date": "2026-08-29",
          "text": "Privacy and terms stay unlinked until they are published somewhere; a link to a 404 is worse than one that says it is not ready"
        },
        {
          "date": "2026-09-01",
          "text": "Art. 50(2) is a Literal[True] on every ok response that the browser's contract requires, so an unmarked response is rejected rather than rendered; the floor's fixed copy stays unmarked because it is ours, not the model's"
        },
        {
          "date": "2026-09-01",
          "text": "The lock is a gate, not a key, enforced as a boundary rule: nothing under src/vault imports it. A lock woven into key derivation would turn a changed passcode into lost notes"
        },
        {
          "date": "2026-09-08",
          "text": "The Google upgrade needs manual linking on and a provider stanza, and its return is a page load: the mark set before leaving is what makes Settings do the key work the email path does inline"
        }
      ]
    },
    {
      "name": "P7 Production",
      "status": "planned",
      "start": null,
      "end": null,
      "plan": "rebuild",
      "decisions": []
    },
    {
      "name": "P8 Soft launch",
      "status": "planned",
      "start": null,
      "end": null,
      "plan": "rebuild",
      "decisions": []
    }
  ],
  "blockers": [
    {
      "text": "Art. 9 basis for her data (his consent is not hers) needs legal review before real users; E2EE + controller/processor memo is the position to test",
      "severity": "high",
      "owner": "oav",
      "since": "2026-08-17"
    },
    {
      "text": "Trademark clearance and domain for lei. unfiled (EUIPO/USPTO classes 9 and 42)",
      "severity": "medium",
      "owner": "oav",
      "since": "2026-08-28"
    },
    {
      "text": "Phase 7 needs OAV: a Fly app, a Cloudflare Pages project and Worker, a Resend account and a domain, plus supabase db push of 0002 and the two OTP templates pasted into the cloud project. All cost money or a signature; none was created",
      "severity": "medium",
      "owner": "oav",
      "since": "2026-08-29"
    },
    {
      "text": "Fly.io DPA is downloadable only from the dashboard and is the one processor agreement still missing; Fly runs the process that sees her context in plaintext, so it gates the first real user",
      "severity": "high",
      "owner": "oav",
      "since": "2026-08-29"
    }
  ],
  "nextSteps": [
    {
      "title": "Take the free half of the 2026-09-02 audit: delete assets/cycle-companion-v15.jsx and assets/support.js (dead copies of the quarry), the dead phase scaffolding in test_model_request.py and test_output_schema.py, the vault vacuity guard in boundaries.test.ts, the eight unused tokens and Chip's unused tone prop",
      "est": 1,
      "owner": "oav",
      "phase": "P6 Compliance pack",
      "plan": "rebuild"
    },
    {
      "title": "Audit's second half if wanted: trim supabase/config.toml to the stanzas actually set, stop CI building the web app three times, fold the eleven localStorage try/catch sites into one helper, derive the category and band lists instead of keeping four copies",
      "est": 1,
      "owner": "oav",
      "phase": "P6 Compliance pack",
      "plan": "rebuild"
    },
    {
      "title": "Re-score the chat surface with the live eval: task_chat changed after the last judged run (about EUR 2 of Anthropic spend)",
      "est": 1,
      "owner": "oav",
      "phase": "P3 Backend pipeline and evals",
      "plan": "rebuild"
    },
    {
      "title": "Download the Fly.io DPA from the dashboard and archive it in docs/legal/",
      "est": 1,
      "owner": "oav",
      "phase": "P6 Compliance pack",
      "plan": "rebuild"
    },
    {
      "title": "Native-reader pass on EN and IT copy and goldens",
      "est": 1,
      "owner": "oav",
      "phase": "P6 Compliance pack",
      "plan": "rebuild"
    },
    {
      "title": "Ask the lawyer whether docs/legal/ can hold extracted text plus hashes instead of 4.7 MB of saved vendor pages, then trim if yes",
      "est": 1,
      "owner": "oav",
      "phase": "P6 Compliance pack",
      "plan": "rebuild"
    },
    {
      "title": "Phase 7: create the cloud resources (Fly ams app, Pages project, Worker, Resend), push 0002 after a db dump, paste the OTP templates, turn on manual linking and add the Google provider with a real OAuth client, wire the deploy workflows and the spend caps",
      "est": 3,
      "owner": "oav",
      "phase": "P7 Production",
      "plan": "rebuild"
    },
    {
      "title": "Decide where privacy and terms are published, then wire those two Settings links",
      "est": 1,
      "owner": "oav",
      "phase": "P7 Production",
      "plan": "rebuild"
    },
    {
      "title": "Install the Phase 1 app on a real phone: lock, brightness at night, home icon",
      "est": 1,
      "owner": "oav",
      "phase": "P1 Core, shell, vault, lock",
      "plan": "rebuild"
    }
  ],
  "sessions": [
    {
      "date": "2026-08-28",
      "model": "fable-5",
      "credits": 0,
      "person": "oav",
      "hours": 12
    },
    {
      "date": "2026-09-01",
      "model": "opus-5",
      "credits": 0,
      "person": "oav",
      "hours": 4
    },
    {
      "date": "2026-09-02",
      "model": "opus-5",
      "credits": 0,
      "person": "oav",
      "hours": 2
    },
    {
      "date": "2026-09-08",
      "model": "opus-5",
      "credits": 0,
      "person": "oav",
      "hours": 2
    }
  ]
}
```
