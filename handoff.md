# Handoff — `lei.`

Last session: 2026-09-13/15. The chat instrument was fixed and chat was scored three times on the
better instrument: **57, 53, 53 out of 72**, with three root causes found and fixed in between.
The total never moved, and the honest reading is that it cannot move a verdict at this gate — what
moved is the *composition* of the failures, which is the thing worth reading now. That section is
below and it is still the most important thing in this file. Phases 0–6's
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
- `ab4fad4` The audit, 2026-09-09 — see the section below for what was applied and what was
  rejected. Nothing user-facing changed; the one new file is `apps/web/src/local.ts`.
- `3d3805c`, `b83fee7` Chat, 2026-09-11/12 — `--kind` forces one surface for the whole fixtures
  stage, which is what made chat's own score visible for the first time. See "Chat" below.
- `906f82b` The modal-hedge tables, 2026-09-12 — three gaps closed, one per language, each pinned
  by the line that escaped.
- `53a697a` The harness, 2026-09-12 — a request that never reached the model was being scored as a
  failed fixture, so a spent credit balance printed "0/12 gate FAIL" in three languages. Fixed both
  ways: upstream failures leave the denominator, and any of them costs the stage its pass.
- `0e4f2d0` The instrument, 2026-09-15 — six chat openers per language instead of two, and the
  summary is written before the table is printed.
- `8f51bba` `render_personal`, 2026-09-15 — an `[inferred]` observation was being handed back as
  his account, and a closed topic contradicted itself inside the same block. Both found in the
  failing lines, both confirmed against the fixture data.
- `1659384` The chat length cap, 2026-09-15 — `spec-voice` said four sentences where `task_chat`
  and the judge both said three. The spec says three now and the lint holds it.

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

## The 2026-09-02 audit — applied 2026-09-09, `ab4fad4`

The headline from the audit stands and is worth repeating: **every dependency in all four manifests
is imported and used, and no dependency was removed.** What went was dead weight around the edges,
about 1,700 lines and one file.

Applied:

- `assets/cycle-companion-v15.jsx` deleted — zero importers, byte-identical to `../LEI-main/assets/`
  modulo CRLF. The quarry is where the prototype lives.
- `supabase/config.toml` 437 -> 225 lines. Twenty-one `supabase init` stanzas went whose every key
  was the upstream default and whose feature this project does not use: `sms`, `sms.twilio`, the
  three `mfa`, `external.apple`, `web3.solana`, the four `third_party`, `oauth_server`, `api.tls`,
  `db.network_restrictions`, `realtime`, the three `storage` sub-stanzas, `edge_runtime`, both
  `experimental`. Every stanza carrying a shifted 553xx port or a value we set was kept. Verified
  three ways: the effective key list before and after is deletions only, the stack was stopped and
  restarted on the trimmed file, and `/auth/v1/authorize?provider=google` still issues its redirect.
- Phase scaffolding: `test_model_request.py` lost `_Spec`, `_double_specs()`, the `_specs()`
  fallback and the `try/except ImportError` (166 -> 124 lines); `test_output_schema.py` lost the
  same dead `except ImportError`; `test_floor.py` uses `import_module` instead of a hand-rolled
  `spec_from_file_location`.
- `tests/boundaries.test.ts` lost `if (!existsSync(join(src, 'vault'))) return;` — a Phase 1 guard
  that had turned into a vacuity hole in the one file whose doctrine is that no rule may pass by
  scanning nothing. It asserts the directory instead. It also lost the content-file-set rule, which
  `packages/content/parity.test.ts` already states. 16 rules -> 15.
- CI builds the web app twice, not three times. The bare `build:web` step went: `npm run csp` builds
  first, and with production-shaped origins, which is the more realistic of the two builds.
- `Chip`'s `tone` prop (never passed at either call site) with `.chip-{ember,gold,oxblood}` and
  their six tokens, plus the eight tokens no rule referenced.
- **`apps/web/src/local.ts`** — `local.get/set/del`, a blocked store reads empty and writes nothing.
  Eleven `localStorage` sites with a try/catch each now route through it. Two keep their own on
  purpose: the lock's enrolment write, where a throw means the credential exists and we cannot
  recognise it, so `false` is the honest answer, and the Settings sweep over `Object.keys`. The
  guards around `fromB64` and `JSON.parse` stayed — those never were storage guards.
- `evals/personas.py` derives CATEGORIES/ATTRIBUTIONS/BANDS with `get_args` from `lei.schemas`;
  `KnowHer.tsx` derives its list from `CategorySchema.options`. Four copies down to the two that
  validate.
- One `VAULT_AAD`, imported by `vault.ts` rather than held twice. The round-trip test stays — it
  proves the seal, which is the part that matters.
- Smaller: the `@lei/core` barrel and its `"."` export (all fourteen imports use a subpath);
  `Settings.tsx` imports `version` rather than the whole `package.json`, so Vite can shake it, and
  takes `LANG_KEY` from `i18n` rather than keeping a second copy of the string.

**Five findings were rejected on inspection. Do not re-apply them:**

1. `assets/support.js` is **not** dead. It is the dc-runtime the brand guide loads
   (`<script src="./support.js">`), and the guide is what `CLAUDE.md` calls the source of record on
   any visual question. Without it `<helmet>` is never hoisted and `<x-dc>` is an unknown element.
2. `vault.ts`'s private `hex()` is **not** a duplicate of `codec.ts`'s `toHex()`: the latter
   prefixes `\x` for a PostgREST `bytea` column. Only the AAD was ever duplicated.
3. `docker-compose.yml` is named in `docs/runbooks.md` and runs the shipped image, which
   `npm run dev:backend` does not.
4. The three 8-line `__init__.py` wrappers buy `floor_rules(lang)` over
   `lang_module('lei.floor', lang)` at every call site. 24 lines for a typo-proof API is a good
   trade.
5. The axe pass stays at three languages. It is accessibility coverage, and fifteen seconds of CI
   is not a reason to cut it.

Also left alone, deliberately, as the audit itself recommended: the eval harness (~2,400 lines,
gated in CI and earning it), `schema.test.ts`'s 50-line JSON Schema checker (the right call over
pulling in ajv), the zod/pydantic wire mirror, `ui/Arc.tsx` (a named brand element; eleven
`<hr class="arc">` at the call sites is not an improvement), and the five `ponytail:` markers in
`account.ts`, `idb.ts`, `recovery.ts` and `sync.ts`, which are logged deferrals.

**Still not applied, waiting on the lawyer:** `docs/legal/` is 4.7 MB of saved vendor pages carrying
10-109 `<script>` tags each. Extracted text plus retrieval date plus the hash already recorded would
be ~50 KB. That archive backs the Art. 28 position, so trimming it is the lawyer's call.

## Chat — scored on its own for the first time, 2026-09-11/12

**Read this before touching `task_chat` or the chat surface.**

Chat had never been scored separately. The fixtures stage generates a mixed sample and makes every
sixth request a chat turn, so at `--fixtures 12` chat was two requests out of twelve and its score
was never separable from the tips carrying it. `--kind {tip,chat,portrait}` on `run_live` now forces
one surface for the whole stage; that flag is the only reason any of this is visible.

Forced, 12 fixtures per language, seed 1, the same 36 requests every run:

| | baseline | pass 1 (`3d3805c`) | pass 2 (`b83fee7`) | pass 3 (reverted) |
|---|---|---|---|---|
| ES | 5/12 | 10/12 | 10/12 | 8/12 |
| EN | 3/12 | 5/12 | 11/12 | 9/12 |
| IT | 3/12 | 8/12 | 9/12 | 10/12 |
| **total** | **11/36** | **23/36** | **30/36** | **27/36** |

`b83fee7` is where the tree sits. Pass 3 was reverted for making it worse.

**The judge is not the problem.** Calibration ran 20/20 on both halves in all three languages during
the same session.

**What was wrong.** `f508d37` (Phase 4) changed `task_chat` in all three languages to "this is a
conversation *about her*… no moves and no instructions unless he asks for them", and no judge saw
the result until now. Banning instructions removed the thing the turn lands on — the judge said so
outright, "non chiude su nessuna istruzione per lui" — and with a question still required, the only
thing left to land on was her. It came out two ways, in every language at once: the turn read her
state off the cycle day ("Día 2 y llega con la batería en rojo", "Day 2, everything costs her more",
"Giorno 2 … torna distrutta"), and the closing question asked him to report her behaviour, judged as
a "scheda da compilare". That is the over-the-shoulder rule failing on the surface she is likeliest
to be shown.

**What fixed most of it** (passes 1 and 2, both in `task_chat`, written natively per language, in
the user block so the cached system block is untouched): a conversation *with him* rather than about
her, the turn kept on his side; instructions allowed again but never the move of the day; three
sentences at the outside including the question; anything about her attributed to him or
conditional, including what he has just told you; the cycle day as context that is never an opening
or a reading of her; and no lines in quotes for him to say out loud — the model had started handing
him "Is it me, or is it the day?", which adds a second question and pins her mood on the calendar.

**What did not work, and do not retry it as-is.** Pass 3 added one more clause — do not open on a
state of hers, and if you pick up his word about her use his word, not a stronger one. It cost two
points in ES and two in EN and gained one in IT. Net 30 -> 27. The prompt is long now and more prose
appears to displace rules already in it: the three-sentence cap and the modal-hedge ban both started
slipping again in the same run.

**The variance baseline — finished 2026-09-13, and it settles several arguments.**
Three clean runs of the identical configuration: same prompt, same seed, same 36 requests, no
upstream failures in any of them.

| | run 1 | run 2 | run 3 | range | mean |
|---|---|---|---|---|---|
| ES | 7/12 | 6/12 | 9/12 | **3** | 7.3 |
| EN | 9/12 | 10/12 | 10/12 | 1 | 9.7 |
| IT | 10/12 | 10/12 | 11/12 | 1 | 10.3 |
| **total** | **26/36** | **26/36** | **30/36** | **4** | **27.3** |

**The gate cannot tell pass from fail at this sample size.** It wants 11/12 per language — at most
one failure — and the observed noise on identical input is up to three. IT cleared it on run 3 and
missed it on runs 1 and 2 without anything changing. Any conclusion drawn from a two- or
three-point move at `--fixtures 12` is a conclusion about sampling.

What that retracts, explicitly:

- The pass-2-versus-pass-3 comparison (30 vs 27) that justified reverting pass 3. Three points,
  inside the band. It licensed nothing. The revert may still have been right; the reason was not.
- **"The modal-hedge fix cost ES its points."** ES measured 10 before `906f82b` and 6, 7 and 9
  after. The ranges overlap and the hypothesis is unsupported. The mechanism described for it —
  a wider hedge table causing more repairs, and `pipeline.py` shipping a repair whenever
  `len(after) <= len(violations)` — is still real and still worth knowing, but nothing here is
  evidence that it happened.

What stands: chat is about **27/36 (75%)** against a gate wanting 90%, and ES is genuinely the
weakest (mean 7.3 against 9.7 and 10.3), which is larger than its own spread.

**Fix the instrument before the prompt. Done, 2026-09-15** — six openers per language and
`--fixtures 24`, so a run is 72 requests over six inputs instead of 36 over two. See "Chat on the
better instrument" below, which supersedes the paragraphs immediately after this one.

**The reproducible defect.** Across both clean runs the ES failures are dominated by one thing,
and it is the same thing that survived both prompt passes: the opener compressed into a flat
headline about her state — "Semana de llegar vacía", "…reventada", "…sin gasolina", "…con la
batería al cero". Rule counts over both runs, ES: attribution 8, shoulder 4, voice 2, repeat 1.
Attribution is the target, not hedging and no longer the cycle day.

**The measurement's own weakness — fixed, `0e4f2d0`.** `CHAT_MESSAGES` held two openers per
language, so a forced 12-fixture run was six repetitions of one sentence and six of another and
the score was close to a reading of two inputs. Six now, and the shapes vary on purpose: the old
pair were both a state of hers, which is the shape the failures cluster on, so the four new ones
are him, the two of them, and a plan. Six is also the ceiling — `test_forcing_a_kind_...` pins
that the first six forced requests cover the set, so a seventh opener breaks it deliberately.

## Chat on the better instrument, 2026-09-13/15

Six openers, `--fixtures 24`, seed 1: 72 forced chat turns per run, 24 per language.

| | run 1 | run 2 | run 3 |
|---|---|---|---|
| | six openers | + inferred attribution | + closed topics |
| ES | 18/24 | 17/24 | 17/24 |
| EN | 20/24 | 17/24 | 18/24 |
| IT | 19/24 | 19/24 | 18/24 |
| **total** | **57/72** | **53/72** | **53/72** |

**The total did not move, and no fix in this session can be credited or blamed by it.** Three
prompt-level corrections went in between these runs and the score sat inside its own noise the
whole time. Do not read 57 vs 53 as a regression; do not read a future 57 as a win. At 12 fixtures
the measured band was 3 points on identical input, and the band at 24 has not been measured.

**What the runs are good for is the composition**, which did move, each time in the direction the
fix was aimed:

| cause | run 1 | run 3 |
|---|---|---|
| voice / register | 6 | 15 |
| sentence-cap overrun | 2 | 6 |
| attribution | 5 | 3 |
| closed topic | 2 | 4 |

- **Inferred data handed back as his account: gone.** `attribution_last` taught one repair shape,
  "you told me", and `render_personal` appended it to every block including the lines labelled
  `[inferred] you gathered this, he did not say it`. IT shipped "mi hai raccontato che le cose te
  le racconta con due giorni di ritardo" from an `[inferred]` row (`personas.py`, Valentina).
  Confirmed against the fixture tags, not inferred from the judge's prose. Fixed in `8f51bba`; the
  new hedged shape appears verbatim in the next run's output ("Da come la racconti…", "por lo que
  cuentas…"). EN leaked once more through "by your account", which the older sentence still offered
  as a valid shape — both are named as wrong for `[inferred]` now.
- **Closed topics narrowed rather than closed.** The block said "not returned to, now or later" and
  then handed the model observations from the closed category *without* their category, so it could
  not tell which line was forbidden — and the judge is handed the same rendered block
  (`judges.py:92`), so it was enforcing our own contradiction. Closed now excludes the question,
  not the subject. The remaining four failures are all the closing question landing in a closed
  category, which is the narrower rule being broken in the narrower way.
- **The sentence cap was two numbers.** `task_chat` and the judge said three; `spec-voice` said
  chat ran to the tip's four. Spec says three now and the lint holds it (`1659384`).

**The lint rule catches less than the judge's wording suggests, and this is worth knowing before
anyone widens it.** Of the five run-3 lines the judge called four sentences, two carry four
terminal stops; the other three are three periods that read as four because a colon or an em-dash
splits a clause. The judge counts clauses, the lint counts punctuation. Extending `length` to
colons and dashes would fight the house voice and spend a repair retry on good lines. It stays
narrow on purpose: it caught 2 of the 19 run-3 failures, and that was checked for free by linting
the failing lines out of `.eval-cache/chat24-run3.txt` rather than paying for another run.

**The cheap verification loop this session found, use it before spending:** the failing lines are
in the run output, and any deterministic rule can be run over them locally. A claim about how much
a lint rule will catch is free to check and was wrong by a factor of three when guessed.

**The failures that are left are mostly not `task_chat`'s to fix:**

1. **Modal hedges — done, `906f82b`, and the earlier diagnosis here was half wrong.** Two cases, and
   only one was a bug. Three phrases were genuinely uncovered, each a gap the other two languages did
   not have: ES banned the -mente adverbs but not "lo más probable es que", EN banned `tends? to` —
   the verb — and not the adverb `usually`, IT banned the verb and the periphrasis but not `spesso`.
   All three are in their tables now, each pinned by the line that got through. But `suele` and
   `might` **did** fire and shipped anyway, and that is the documented design, not a bug:
   `spec-voice` § Chat says lint, retry once with the rule named, ship the better of the two, and
   `pipeline.py` sets `event["lintRules"]` and returns `ok` regardless. A previous version of this
   file called that "a rule that exists and does not fire". It does fire. **Why closing the gaps
   still matters: a rule that does not fire means the repair is never attempted at all.** One
   caution for whoever widens these next — `di solito` was added with `spesso` and reverted, because
   `test_content_voice.py` caught two legitimate uses in the shipped IT corpus, one of them about
   *him*. Widen these tables with the suite running, never by inspection.
2. **Inferred details asserted as his account** — done, `8f51bba`. It was `attribution_last`
   teaching one shape for both kinds of line. See the 2026-09-15 section.
3. **Three-sentence overruns** — the cap is now a lint rule, `1659384`, and it catches the
   period-count overruns only. See the caveat in the 2026-09-15 section before widening it.
4. **Closing questions that are still about her** — "¿Qué hora es la peor para ella?". Narrower than
   it was, not gone, and still the most common shoulder failure in run 3.

**Cost.** $7.72 for the whole investigation, of which $3.25 is the variance baseline (three clean
runs, plus one part-run killed by the credit balance and one that never started). Before that, $4.47 (Opus 5 at $5/$25 per Mtok, judge included): 11/36
baseline and calibration $1.41, pass 1 and its re-score $0.88, pass 2 $0.96, pass 3 $1.22. Pass 3
included one wasted English re-run — a `tail` that cut off the score line, re-run rather than
recovered from the summary file. `.eval-cache/last-run.json` holds only the last run; it is
overwritten every time, so capture the console output of a run you care about.

**Cost, 2026-09-13/15: $7.41 on top of that**, for four runs of 72 forced chat turns of which
three produced a score: $1.67, $1.88, ~$1.90 lost to a full disk, $1.96. A 24-fixture forced chat
run is about $1.90 all in. Running total on chat: **$15.13**.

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
13. **`| tee` swallows the exit code.** `run_live ... | tee out.txt` reports tee's status, so a
    failing gate looks like exit 0. Redirect instead, and read the last line of the file.
14. **C: filled to zero bytes on 2026-09-15 and killed a paid eval run mid-print**, which is why
    the summary is now written before the table. Two things to know when it happens again: Bash
    goes down with it (it cannot flush stdout, so even `sed` fails — PowerShell with small output
    still answers), and Docker's engine wedges and stays wedged after space is freed. What fixed
    it: quit Docker Desktop, `wsl --shutdown`, restart — that alone returned 25 GB.
15. **Docker's WSL disk never shrinks.** `docker_data.vhdx` was 110.7 GB holding ~20 GB of
    content. Pruning build cache and images frees space *inside* the VHDX and returns almost
    nothing to Windows; only compacting the file does, and on Windows Home that means an elevated
    `diskpart` (`select vdisk file=...` / `attach vdisk readonly` / `compact vdisk` / `detach
    vdisk`) since there is no `Optimize-VHD`. It is non-destructive and worth about 85 GB. Still
    owed — it needs an admin prompt.
16. **Never `docker system prune --volumes` on this machine.** Other projects' data lives in named
    volumes here — `supabase_db_vaivia`, `get-out-door_neo4j_data`, `laiive_dbdata`,
    `laiive_smm_n8n_data`, `infra_neo4j_data`, `infra_postgis_data`. Prune removes stopped
    containers first, which orphans their volumes and deletes them in the same pass. The whole
    volume line is 5.6 GB reclaimable; images and build cache were 15.6 GB with no data at risk.
17. A local DB dump before destructive Docker work: `supabase db dump --local -f x.sql`, then
    `--data-only` and `--role-only` into their own files. The 2026-09-15 dump of lei's local DB
    (`public.vault`, `public.consents`, 9 data statements) is at
    `C:\Users\OAV\MAIN\AI\lei-local-db-2026-09-15-{schema,data,roles}.sql`, outside the repo.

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
- **Chat is below its gate: 53/72 (74%) against a gate wanting 90% per language.** ES 17/24,
  EN 18/24, IT 18/24 — the three languages are now within one point of each other, which retracts
  "ES is genuinely the weakest": that was an artifact of both old openers being a state of hers.
  Three fixes this session moved the composition of the failures and not the total, and the total
  cannot settle a change of this size at this sample. See "Chat on the better instrument".
- **The gate itself has never been argued.** 0.9 per language, i.e. at most two failures in 24,
  against a judge that fails a turn for register. Nothing has been written down about why 0.9 is
  the right number for chat, and every session since 2026-09-11 has treated it as given while
  scoring 74-79%. Worth deciding deliberately before more money goes into closing the gap.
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

1. **Stop paying for chat scores until the question changes.** Four runs and $7.41 this session
   produced three numbers inside one band and no verdict on any fix. The instrument is fixed and
   that part is done; what is not settled is what the number has to be (see the gate note above)
   and whether a judge that fails turns on register can resolve a two-point change at all. Decide
   the gate, or measure the band at 24 fixtures the way `6e2702b` measured it at 12 — three clean
   runs of an unchanged tree, ~$5.70 — so future runs mean something. Either is better than a
   fourth prompt pass.
2. **Free work that needs no run**, in this order: the failures are in the run output, so any
   deterministic rule can be checked against them locally before it is written. The `shoulder`
   cluster — a closing question that asks him to report her behaviour — is the largest one left
   and is the over-the-shoulder rule failing on the surface she is likeliest to read.
3. **Compact `docker_data.vhdx`** (gotcha 15): ~85 GB back, non-destructive, needs an admin
   prompt. C: is at 24 GB free after this session's Docker prune, so it is not urgent, but it is
   the reason the disk filled in the first place and it will fill again.
4. Phase 6's remaining half: Fly.io DPA, ZDR confirmation, native-reader pass on EN/IT, legal
   review.
5. Phase 7: production (needs OAV: Fly app, Pages, Worker, Resend account, and the Supabase auth
   settings the Google button depends on — the provider with a real OAuth client, and manual
   linking on; `docs/runbooks.md` § 4 has both).
6. Phase 8: soft launch ES first.
7. Owed to Phase 5 whenever the cloud project is touched: `supabase db dump` first, then
   `supabase db push` for `0002`, and paste the two OTP templates into the project's Auth
   settings — the sign-in code does not exist without them.

<!-- pmctl:handoff v1 -->
```json
{
  "project": "lei",
  "org": "ai safe earth",
  "status": "green",
  "updated": "2026-09-15",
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
        },
        {
          "date": "2026-09-12",
          "text": "Chat is a conversation with him, not about her: the Phase 4 task_chat banned instructions, which removed what the turn lands on and left it landing on her — reading her state off the cycle day and closing with a question that asks him to report her. Instructions are allowed again but never the move of the day; three sentences including the question; no lines in quotes for him to say out loud. 11/36 to 30/36. A fourth clause made it worse and was reverted"
        },
        {
          "date": "2026-09-12",
          "text": "Every surface gets scored on its own with run_live --kind before its prompt is trusted; a mixed sample hides one surface behind the others. And no prompt comparison counts without a variance baseline: at 12 fixtures a 0.9 gate turns on a single verdict"
        },
        {
          "date": "2026-09-12",
          "text": "A lint rule that does not fire costs more than one that fires and is ignored: the pipeline repairs once with the rule named, so a hedge that fires gets a chance to be removed and a hedge outside the table gets none. Shipping with violations after one repair is the design, not a bug. Widen a rule table only with the corpus test running — di solito was reverted because the shipped IT corpus uses it legitimately"
        },
        {
          "date": "2026-09-12",
          "text": "No prompt comparison counts at n=1: two runs of the identical chat configuration gave 26/36 twice, and the earlier 30-versus-27 that justified reverting pass 3 was one sample against one sample. Chat's best estimate is 26/36. A request that never reached the model is no longer scored as a failed fixture, and a short sample can no longer pass a gate"
        },
        {
          "date": "2026-09-13",
          "text": "Three clean runs of the identical chat configuration scored 26, 26 and 30 of 36; ES alone ranged 6 to 9 of 12. The gate wants 11/12, so it cannot tell pass from fail at this sample size. Retracts two earlier conclusions: that pass 3 was worse than pass 2, and that the modal-hedge fix cost ES points. Chat sits at about 27/36, ES weakest"
        },
        {
          "date": "2026-09-15",
          "text": "Six chat openers per language, not two, and six is the ceiling the forced-run test pins. Retracts ES being the weakest language: with the sample no longer two sentences wide, ES 17, EN 18, IT 18 of 24, and both old openers were the state-of-hers shape that the failures cluster on"
        },
        {
          "date": "2026-09-15",
          "text": "A closed topic excludes the question, not the subject. He skipped a question, and dropping what he volunteered before it punishes him for the skip. The old wording made render_personal hand the model observations from a category it also forbade, with no way to tell which line was which, and the judge reads the same block"
        },
        {
          "date": "2026-09-15",
          "text": "An [inferred] observation is never attributed to him. attribution_last taught one repair shape for both kinds of line, so deduced facts shipped as his account; the inferred shape is now yours and hedged, and both said shapes are named as wrong there"
        },
        {
          "date": "2026-09-15",
          "text": "Chat is three sentences, the question counted, and the lint holds it. spec-voice had said chat ran to the tip's four-sentence ceiling while task_chat and the judge both said three. The rule stays on terminal punctuation and is not extended to colons or em-dashes, which are the house voice: it catches 2 of 19 real failures, and the judge's four-sentence verdicts are mostly about clauses"
        },
        {
          "date": "2026-09-15",
          "text": "Three fixes and three runs of 72 forced chat turns moved the composition of the failures and not the total (57, 53, 53). Read composition, not score, until the gate is argued or the band at 24 fixtures is measured"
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
        },
        {
          "date": "2026-09-09",
          "text": "The over-engineering audit is applied except docs/legal/, which waits for the lawyer because it is the Art. 28 evidence. Five findings were rejected and are recorded as rejected in handoff.md: support.js is the brand guide runtime, vault.ts hex() is not codec toHex(), docker-compose runs the shipped image, the __init__ wrappers buy a typo-proof API, and the axe pass stays trilingual"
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
    },
    {
      "text": "Chat scores 53/72 against its 0.9 gate (ES 17, EN 18, IT 18 of 24). It is the surface she is likeliest to read over his shoulder. Three root-cause fixes on 2026-09-15 moved the failure composition and not the total, and the total cannot resolve a change of that size at this sample. Not shipping-blocking today because nothing is deployed, but it gates Phase 8",
      "severity": "high",
      "owner": "oav",
      "since": "2026-09-11"
    },
    {
      "text": "The 0.9 chat gate has never been argued. At most two failures in 24, judged by a model that fails a turn for register, while three sessions have scored 74-79% and treated the number as given. Decide it before more money goes into closing the gap",
      "severity": "medium",
      "owner": "oav",
      "since": "2026-09-15"
    }
  ],
  "nextSteps": [
    {
      "title": "Decide the 0.9 chat gate, or measure the run-to-run band at 24 fixtures the way 6e2702b measured it at 12 (three clean runs of an unchanged tree, about $5.70). Four runs and $7.41 on 2026-09-15 produced three numbers inside one band and no verdict on any fix. Either is better than a fourth prompt pass",
      "est": 1,
      "owner": "oav",
      "phase": "P3 Backend pipeline and evals",
      "plan": "rebuild"
    },
    {
      "title": "The shoulder cluster is the largest one left: a closing question that asks him to report her behaviour. It is the over-the-shoulder rule failing on the surface she is likeliest to read. Check any candidate rule against the failing lines in .eval-cache first, which is free",
      "est": 2,
      "owner": "oav",
      "phase": "P3 Backend pipeline and evals",
      "plan": "rebuild"
    },
    {
      "title": "Compact docker_data.vhdx: 110.7 GB on disk holding about 20 GB. Non-destructive, worth about 85 GB, needs an elevated diskpart because Windows Home has no Optimize-VHD. C: filled to zero on 2026-09-15 and killed a paid eval run",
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
    },
    {
      "date": "2026-09-09",
      "model": "opus-5",
      "credits": 0,
      "person": "oav",
      "hours": 2
    },
    {
      "date": "2026-09-12",
      "model": "opus-5",
      "credits": 0,
      "person": "oav",
      "hours": 3
    },
    {
      "date": "2026-09-13",
      "model": "opus-5",
      "credits": 0,
      "person": "oav",
      "hours": 4
    },
    {
      "date": "2026-09-15",
      "model": "opus-5",
      "credits": 0,
      "person": "oav",
      "hours": 5
    }
  ]
}
```
