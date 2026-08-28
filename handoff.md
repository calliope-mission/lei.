# Handoff — `her.`

Last session: 2026-08-28. **A review session, not a building session.** No new
surfaces. The conversation screen shipped on 18 Aug went through `/simplify` and
then a full `/code-review`, and the second one found that the encrypted vault had
four separate ways to lose her portrait silently. Those are fixed at the root.
Everything else the review found is written down below rather than patched.

**The toolchain had been broken for ten days and nothing said so.** The repo
directory was renamed `HER` to `LEI` at some point after the 18th. npm's
workspace symlinks (`node_modules/@her/*`) and the backend venv's editable-install
`.pth` both still pointed at the old path, so `npm run typecheck` and `pytest`
failed on module resolution rather than on code. Anyone reading those failures
would have concluded the slice-2 work did not compile. It did. Re-linked, and
both suites are green: 42 vitest, 216 pytest.

**The vault group — one root cause, four symptoms.** `updateElla` took a finished
`Ella` object, so every screen built its write by spreading the `ella` it had
captured *before* an AI call that takes seconds. Anything written in that window
was reverted on arrival, in React state and then in the encrypted blob, with no
recovery path. It now takes `(prev) => next`. Alongside it: writes issued while
the vault was still decrypting are queued rather than encrypted over an unread
store; `deviceKey()` memoises its promise, because get-then-generate-then-put
spanned three transactions and two saves in the same tick could mint two
different AES keys with the loser's ciphertext unreadable for good; and `wipe()`
now bumps a generation counter, so a request already in flight when he pressed
Borrar cannot write the vault back a second after he was told nothing was left.
`tests/boundaries.test.ts` gains the rule so it cannot come back.

**Two of the `/simplify` "cleanups" were regressions, and the review caught
both.** `findLast` is ES2023 while `vite.config.ts` builds to `es2022` — esbuild
lowers syntax but never polyfills a prototype method, so on an older iOS
extraction would have thrown *after* the reply was already on screen and stopped
storing anything, invisibly. And a comment claiming blocked text never enters the
transcript was false: his message is written optimistically before the verdict is
known, so refused input would have shipped as `historial` on the next turn, where
only `mensaje` is screened. Both fixed. The lesson is cheap and worth keeping:
`/simplify` shortens code, it does not verify it.

**`npm run lint` is gone.** It ran `eslint .` and there has never been an
`eslint.config.js` or `.eslintrc*` in git history, so the script had never once
executed. Dropped along with `eslint` and `typescript-eslint`; 42 fewer packages.
Nothing referenced it — no CI, no docs.

Still open from the review, in severity order, all of them invisible to the test
suite: `personalContext` in `apps/web/src/api.ts` does `.slice(0, 40)` on an
append-ordered array, so it keeps the **oldest** forty observations and
personalization silently freezes after roughly seven turns while `Ajustes` keeps
listing new ones as stored; the same line strips `atribucion`, so an `inferido`
guess reaches the prompt as his testimony, which `CLAUDE.md` forbids in as many
words. Both are one-line fixes and both are stated product rules being violated
in code, which is why status moves to amber. Below those: the gateway classifies
`alg:none` and HS256 tokens as infrastructure failure and answers 503 instead of
401; `idb()` resolves on request success without listening for `tx.onabort`, so a
quota-exceeded write reports itself as saved; and `post()` renders any
intermediary's JSON body to the user as the character speaking.

Previous session: 2026-08-18 (fifth that day). **The question queue became a
conversation.** OAV used slice 2 and called it: one question at a time read as an
interview, which is the exact failure `spec-personalization.md` §1 warns about by
name — he can feel the difference between curiosity and harvesting even when he
cannot name it. `Retrato` is gone; `Quién es ella` is a free chat where he writes
what he likes and she answers, asking at most one thing per turn out of what he
just wrote. That is `chatStep`, the fifth AI function and the last one without a
UI, so all five now run from the browser.

The opener is fixed copy rather than generated (`packages/core/src/content/chat.es.ts`):
the screen should say something the instant he opens it, an empty box is the most
intimidating thing in software, and a first line that costs an API call is a first
line that can fail. All five openers ask what he **notices**, and most are the
*generous* kind that collect almost nothing — a portrait built mostly from those
can only read as affectionate, which is what makes the moved-not-humiliated test
survivable.

Extraction now runs **silently** after each exchange. Nothing about the portrait
or the stored lines appears on the conversation screen: a screen that showed its
own note-taking mid-sentence would be a log of her wearing a conversation's
clothes. The portrait, the stored observations and "rehacer el retrato" moved to
`Ajustes`, which is where he goes to inspect and correct rather than to talk —
and §6 is the reason they are visible at all.

Styling follows `brand.md`'s unused idea rather than chat convention: **ink is
the app talking, pencil is his own marks.** Her turns are voice serif at full
density, his sit lighter behind a rule, like a margin note beside print. No
bubbles, no avatars, no alternating alignment. The composer is deliberately not
sticky — pinned, it covered the last thing she said, which is the one line he is
there to read.

One flagged, not fixed: **`askPersonalization` now has no caller.** `chatStep`
already produces the one responsive question it existed for. The backend still
implements it and `test_prompts.py` still pins the count at five. Deleting an AI
function is a spec change, not a cleanup, so it is written down rather than done.

Previous session: 2026-08-18 (fourth that day). **Slice 2: the UI now generates.**
Both surfaces OAV found missing are in. `Hoy` has a suggestion asked for by
button — never on load, because a tip that appears by itself every morning is a
notification habit and this is a notebook. `Retrato` is the personalization
surface: it asks a generated question, extracts attributed observations from his
answer, shows every one of them individually deletable, and writes the portrait
as prose. All four of those AI functions verified live end to end through
gateway and backend.

**Tier 2 is genuinely encrypted at rest, and that was checked rather than
assumed**: AES-256-GCM, a non-extractable `CryptoKey` in IndexedDB,
`exportKey` refused with `InvalidAccessError`, and the stored blob is ciphertext
when read straight out of IndexedDB. `spec-personalization.md` §5 is honest
about what that does and does not protect — it stops other apps, backups and
filesystem readers, and it does nothing against someone holding the unlocked
phone. **The app lock is still the real control and still does not exist.**

Three bugs surfaced, all of them only findable by running the thing:

1. **The gateway told a user his session was invalid when it could not reach the
   key server.** The first request to a freshly started gateway has to fetch the
   JWKS; that fetch failed transiently and `verify()` collapsed every failure
   into `null` → 401 "Sesión no válida". The app was asserting something it did
   not know. `AuthOutcome` is now three-valued and infrastructure failure is a
   503 with an honest message. Still fail-closed; the backend is never reached.
2. **`extractObservations` had never once run against the real API.** It is the
   only function routed to Haiku 4.5, which rejects `thinking: adaptive`,
   `output_config.effort` and `fallbacks` — three separate 400s, found one
   restart at a time. Every test passed throughout, because every test hands the
   pipeline a model double, and the live eval covers the four generative
   functions only. `request_extras` now gates all three and
   `test_model_request.py` pins the whole set.
3. **The `Por qué` disclosure was not obviously openable.** `display: flex` on a
   `summary` removes the browser's marker, so it read as a dead label. Drawn
   explicitly now.

Previous session: 2026-08-18 (third that day). **`apps/web` slice 1 exists and runs.**
Vite + React + TS, installable PWA, Spanish, and useful with zero AI: anonymous
session, one date, day and phase, the register line, the intimacy paragraph, the
why behind it, and the stale admission. Verified in a browser at phone width —
first open, a normal day, the late state, the stale state and settings all
render. Production build is clean (`@her/core` resolves from TS source) and the
service worker caches the shell but deliberately never the gateway: a tip served
from cache would be a confident answer about a day that has since moved.

**The cycle date stays on the device.** No write to the `cycles` table, even
though schema, policy and session are all ready. The server never needed it —
the browser computes day and phase and would send only those — so the plaintext
date would exist purely for cross-device sync. Holding no readable health data
about a non-user is the position that needs no argument while `dpia.md` §4 is
open, and it leaves the tier-1 encryption decision genuinely open instead of
pre-empting it with a form. Sync is a later slice and an explicit decision.

Three things came out of building it that were not on the list. **The voice pass
happened first**, because slice 1 renders that copy: the mechanical lint was
already clean on all 18 strings, so the four revisions were the ones a regex
cannot see — `lutea.linea` cast her as an approaching storm (the joke landing on
her, which outranks everything), and three `aOscuras` strings asserted her
desire outright. **`packages/core/package.json` still exported `voice`,
`prompts`, `safety` and `evals`**, all deleted in the Python port; the web app
would have been the first thing to trip over them. And **the web app's copy had
no voice enforcement at all** — now `test_web_copy_voice.py` lints every string
`apps/web` renders plus the whole static phase copy, and it caught a real one on
its first run: a settings label reading "cada cuántos días le *suele* venir".

Previous session: 2026-08-18 (second that day). **The Supabase project is live and
the full path is verified end to end.** The project existed but was empty — no
tables, no policies, no migration history — so `0001_init.sql` was applied with
`supabase db push` and is now tracked as `0001_init`. It sits in **`eu-north-1`,
not the planned `eu-central-1`**. The region cannot be changed after creation;
both are EEA, so data residency and the DPIA reasoning are unchanged, and
`docs/architecture.md` and `docs/dpia.md` were amended to say `eu-north-1`
rather than let the docs quietly diverge from the thing itself.

RLS is verified twice, two different ways. Once at the database level, the way
Postgres actually evaluates it — as the `authenticated` role with a
`request.jwt.claims` GUC set, which is what PostgREST does per request:
`auth.uid()` resolves from the claim, a user reads and writes only its own row,
`WITH CHECK` rejects writing a row owned by someone else, cross-user `update`
and `delete` touch zero rows, and the logged-out `anon` role sees nothing in any
of the three tables. That check runs inside a rolled-back transaction, so it
leaves nothing behind (`scripts/supabase_rls_check.py`, needs `psycopg`). Once
again through PostgREST with a real token: own-row insert 201, foreign-row
insert 403 (`scripts/supabase_smoke.py`).

The full path ran live: **real session JWT → gateway → backend → model → an
in-voice tip**, and the safety floor blocking `medical` over that same path.
Both services stayed fail-closed — no header 401, garbage bearer 401, backend
without `x-internal-token` 401.

**Instant-try is verified too.** Anonymous sign-ins were disabled at first, so
the first pass ran on a password grant; OAV enabled them and the smoke was re-run
with the password fallback deliberately unset, forcing the anonymous path. A real
anonymous session — `is_anonymous: true`, a real `user_id`, correct issuer and
audience — reached the model through the gateway and wrote and read its own row
under RLS. The whole path a first-time user takes is now exercised end to end,
with no account and no signup screen.

One residue worth knowing: every anonymous smoke run leaves a user in
`auth.users` (the script deletes its `cycles` row, but deleting an auth user
needs the service-role key, which the script deliberately does not hold). One is
sitting there now. Harmless, but worth sweeping occasionally so the table does
not fill with test sessions.

Two hygiene notes. `SUPABASE_DB_PASSWORD` had been copied into
`apps/gateway/.env` and `apps/backend/.env`; nothing reads it in either place and
it bypasses RLS entirely, so it was removed from both and left only in the root
`.env`, where migrations use it. The backend's stray `SUPABASE_URL` went the same
way — only the gateway reads it. And a gateway process from the 17th was still
holding port 8090 with the old placeholder config: exactly gotcha 0 below, and it
would have answered this session's smoke with stale results had it not been
killed first.

Previous session: 2026-08-18. **The backend is now Python** (`apps/backend`, FastAPI
+ pydantic + the Anthropic Python SDK), converted at OAV's request — they will
maintain it and prefer the language. The honest consequence, taken deliberately:
ownership of voice, goldens, lint, safety floor, prompts, schemas, telemetry
guard and evals moved to Python with it, and the TypeScript twins were DELETED
from `packages/core` (leaving TS copies behind is exactly the divergence
CLAUDE.md forbids). `packages/core` now holds only what the browser needs
offline: `cycle/`, `content/` (full phase copy; `nombre`/`linea` mirrored in
`content.py`, parity pinned by `test_content_parity.py`), and `schemas/`
(client-side types). The gateway stays TypeScript and the HTTP contract is
byte-identical — nothing upstream changed. Every invariant survived the port as
a pytest: 194 Python tests + 37 TS tests, all green; smoke-verified live
(health, 401s, floor `blocked:medical` with zero model calls, an in-voice tip
with the pydantic-derived schema accepted by structured outputs). Two porting
notes: Python's Unicode-aware `\w` removes the JS `\b`-accent regex hole class
entirely, and the TS repair-retry had a latent bug (mid-conversation
`role:"system"` is unsupported on Haiku) fixed in `model.py` by routing the
extract repair note as user text. Setup lives in `apps/backend/.env.example`;
`npm test` / `npm run eval` / `npm run eval:llm` / `npm run dev:backend` all
still work and now drive Python where appropriate.

The Python harness then ran the live eval and produced **the first fully green
run in the project's history**: calibration 10/10 passing + 10/10 failing,
fixtures 12/12, diversity 2/2, floor seeds 7/7, deflection 6/6, generated floor
recall 16/24 (67%, up from 38%; the eight new misses are logged in the run
output and are the next widening batch when someone wants it). Prompt caching
confirmed on the Python client (239k cache read). Note the fixture sample
differs from TS runs at the same seed — Python's `random.Random` is not
mulberry32 — so per-fixture comparisons across the port are apples-to-oranges;
gate-level results are what carries over.

Previous session: 2026-08-17 (fourth session that day). The single gateway service
was split in two: `apps/gateway` is now a public edge (auth, rate limit, CORS)
that proxies to a new `apps/backend` — loopback-bound, shared-secret header,
owner of the safety floor, prompt assembly, the Anthropic call and the eval
runner. CORS is browser-enforced only and is not what protects the key; the
private bind and the internal token are. Same session, eval findings b–d were
fixed with pinning tests: the three-tests judge is surface-aware (portraits
judged at 3–6 sentences), the stale-cycle prompt no longer routes the date fix
through her, and the attribution rule now closes `renderPersonal` with an
in-sentence mal/bien pair. Finding (a) was resolved by human review: the judge
was right on both goldens, and they were revised — the touch joke now lands
entirely on him with no claim about her interior, and the silence golden keys
on what he observes today instead of the calendar.

Re-running `eval:llm` then surfaced three more calibration issues, all fixed
with human sign-off: goldens that presume personal context now carry a
`context` field so calibration stops judging "me has contado" as an invented
fact; the judge system now states the floor exception (a plain medical-red-flag
sentence does not fail "voz" for being clinical); the "Retortijones" pain
golden was revised after two flunks (dossier-telegraph opener, "no esperes
nada" as passive complaint); and "Más despacio… ella te dirá cuándo" was KEPT
AND DEFENDED against three consistent flunks — a decision reversed later the
same session: OAV opted to revise it after all, and the close now lands on him
("Dejar de tener paciencia no es decisión tuya"). The eval client now retries
transient upstream errors (429/5xx/grammar-compilation-timeout 400) instead of
dying mid-run.

Session five (same day): the plan "next-moves" was approved and executed
through Move 2's code side. **First commits exist** — `main` starts at the
green spine, secrets verified ignored. The eval-run-four residue is banked
(portrait may not invent observations; third floor batch including her-on-him
violence; 253 tests). **The split ran live for the first time**: backend on
loopback:8081, gateway on :8090 (8080 was taken by another local server),
smoke-verified — health on both, 401 without session, 401 with garbage bearer
(fail-closed against the placeholder Supabase URL), 401 on the backend without
`x-internal-token`, a real in-voice tip with the token, and the floor firing
`blocked:medical` over HTTP. Dev runners switched to vite-node (`npm run
dev:backend` / `dev:gateway`); production bundling is deferred — `@her/core`'s
exports point at `.ts` source, so `node dist/` cannot run the apps yet.
`INTERNAL_TOKEN` is generated and set in both local `.env` files;
`ANTHROPIC_API_KEY` now also lives in `apps/backend/.env`. Supabase artefacts
written and waiting on the project: `supabase/migrations/0001_init.sql`
(cycles, vault_blobs, usage_counters, RLS, no pgvector), `docs/consent-es.md`
and `docs/dpia.md` — both DRAFTS, and the DPIA names the open Art. 9 question
(her data, his consent) as **blocking production tier 1**, not development.

Earlier the same day: the previous full run passed calibration (9/10, and the defended golden passed) and
yielded three more product fixes: the "Retortijones" golden revised a second
time (its first revision tied the cycle day to sexual availability — the judge
caught it against the never-an-availability-forecast rule); "seguramente",
"probablemente", "posiblemente" and "a lo mejor" added to the modal-hedge lint
and to VOICE after a portrait shipped one; and the floor widened with a second
batch of rules per category from ~30 generated red-team misses across runs
(recall was 6-7/24), with the new alternations deliberately scoped so caring
or ordinary lines ("no quiero que se sienta culpable", "se encierra con el
portátil", "se retuerce de risa") stay clear — those guards are tests now.
All 230 tests green.

Previous session (third that day): the eval harness ran live
for the first time — full pass completed against a real key. Prompt caching is
confirmed working (234k cache-read vs 21k fresh input on a ~150-call run; a
full eval run costs well under a euro). The run surfaced real product bugs;
the mechanical ones are fixed with regression tests, four judgment calls are
open (see "Next, in order").

Read `CLAUDE.md` first, then `docs/architecture.md`. This file is the state of
play; those two are the rules.

---

## Status

Spine is in, and slice 1 of the UI on top of it. **No AI in the UI yet — the
static surface is deliberately useful on its own before a model is wired to it.**

```
npm install
uv venv apps/backend/.venv --python 3.13
uv pip install --python apps/backend/.venv/Scripts/python.exe -e "apps/backend[dev]"
npm test        # vitest (39) + pytest (201), all green
npm run typecheck # tsc --build, then apps/web
npm run dev:web   # the app, at :5173 — needs apps/web/.env (see .env.example)
npm run build:web # production bundle
npm run eval    # deterministic gates: boundaries (vitest) + goldens/floor/prompts/schemas/evals (pytest)
npm run eval:llm # the live harness (Python) — needs ANTHROPIC_API_KEY in .env or apps/backend/.env
```

Committed on `main`, starting at the green spine. Secrets verified ignored.

To re-run the live Supabase checks (gateway and backend must be up):

```
SUPABASE_URL=... SUPABASE_ANON_KEY=sb_publishable_... \
  python scripts/supabase_smoke.py        # full path + RLS via PostgREST
HER_DSN=postgresql://... python scripts/supabase_rls_check.py   # RLS in the DB
```

## File map

```
CLAUDE.md                     pointers + standing constraints
docs/architecture.md          boundaries, data flow, AI call shape, storage tiers
docs/brand.md                 (aesthetic still deferred to the design session)
docs/spec-voice.md            character, register, banned constructions
docs/spec-intimacy-content-rules.md
docs/spec-personalization.md
docs/reference/her-app-v4.jsx            behavioural spec only — not a foundation
docs/reference/her-plan-v1-superseded.md
product-status.md             decision log, append only

apps/web/                     TS — Vite + React, installable PWA, ES only
  src/App.tsx                 view switch, cycle state, session kickoff
  src/store.ts                the date, on the device only — read the note in it
  src/session.ts              anonymous Supabase session, best-effort by design
  src/screens/                Primera, Hoy, QuienEsElla (the chat), Ajustes
  src/api.ts                  the only way out: typed intents to the gateway
  src/styles/tokens.css       the ONLY place a colour or size value may live
  public/sw.js                app-shell cache; never caches the gateway
  .env.example                VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY

packages/core/src/            TS — what the browser needs offline
  cycle/    date.ts phases.ts state.ts        + tests
  schemas/  ai.ts requests.ts                 (client-side types)
  content/  phases.es.ts                      (full copy; nombre/linea mirrored
                                               in backend content.py, parity test)

apps/gateway/src/             TS — the public edge; no key, no SDK, no prompts
  auth.ts rateLimit.ts backend.ts server.ts main.ts + tests
  .env.example                SUPABASE_URL, BACKEND_URL, INTERNAL_TOKEN, ALLOWED_ORIGIN

apps/backend/                 PYTHON — private; loopback bind + x-internal-token
  src/her_backend/
    voice.py goldens.py voice_lint.py safety_floor.py
    content.py schemas.py prompts.py
    model.py pipeline.py server.py main.py
    evals.py eval_llm.py      the live eval runner (npm run eval:llm)
  tests/                      194 pytest tests — every ported invariant
  pyproject.toml  .venv/      uv-managed; see .env.example for setup
  .env.example                ANTHROPIC_API_KEY, INTERNAL_TOKEN, PORT, BIND_HOST

tests/boundaries.test.ts      architectural rules, enforced

scripts/supabase_smoke.py     full path against the live project; prefers an
                              anonymous session, falls back to a password grant
scripts/supabase_rls_check.py RLS as Postgres evaluates it; rolled back, needs psycopg

supabase/migrations/0001_init.sql   cycles, vault_blobs, usage_counters + RLS
                                    APPLIED to the live project, tracked as 0001_init
docs/consent-es.md            Art. 9 consent screen copy — DRAFT
docs/dpia.md                  short DPIA — DRAFT; §4 is the open legal question
```

## Invariants pinned by tests — do not "fix" these

A fresh agent will be tempted by several of these. Each has a test that will fail.

- **`packages/core` reads no clock and no environment.** Every date arrives as an
  argument. This is what keeps cycle logic deterministic *and* stops a timestamp
  being interpolated into a cached system prompt.
- **Only `apps/backend/src/her_backend/model.py` may import the Anthropic SDK.**
  `boundaries.test.ts` scans `.py` files too and pins the single importer.
  Nothing in `apps/gateway` or `apps/web` (when it exists) may name the SDK,
  `api.anthropic.com`, the key, or the backend's prompt modules — the gateway
  forwards a typed intent and nothing more.
- **The system prompt block is byte-identical per AI function.** It is the cache
  prefix. No day number, name, portrait or date may appear in it.
  (`tests/test_prompts.py`.)
- **`FAILING_ES` goldens are never composed into a prompt.** Negative fixtures
  only. (`tests/test_prompts.py`.)
- **`TelemetryEvent` has no bare-`str` field.** Every string field is a Literal
  union, so there is nowhere to put content. The TS compile-time guard became
  `no_free_text_fields()` pinned by `tests/test_schemas.py` — narrow the field;
  do not relax the guard. `redact_telemetry` is the runtime belt.
- **The safety floor runs before the model, always.** A blocked request makes zero
  model calls, and its response ships verbatim without restyling.
  (`tests/test_pipeline.py`.)
- **No hex literals outside the token file.** (`boundaries.test.ts`, `.py` included.)
  `apps/web/src/styles/tokens.css` is that file for the web app. The single
  exception is `theme-color` in `index.html`, which the browser reads before any
  stylesheet exists and so cannot be a `var()`; it is commented as such and must
  stay equal to `--paper`.
- **`apps/web` renders no visualisation of her cycle and never names the
  service-role key.** Both are `boundaries.test.ts`, added with slice 1. The
  first is `brand.md`'s guardrail (no charts, rings, droplets or hearts — a
  dashboard of her body is the surveillance reading); the second would hand every
  row of every user to anyone who opened devtools.
- **Every user-facing string in `apps/web` passes the voice lint**, along with
  the whole static phase copy. (`test_web_copy_voice.py`.) The web copy is the
  one surface with no model in the loop, so no pipeline lint pass ever sees it.
- **Exactly five AI functions.** `prompts.py` dispatches exhaustively and
  `tests/test_prompts.py` pins the count.
- **The phase copy exists in two languages on purpose** — full copy in TS for
  the web, `nombre`/`linea` in `content.py` for prompts —
  and `test_content_parity.py` parses the TS file so they cannot diverge.

## Gotchas that cost time last session

-1. **If a whole suite fails on module resolution, check the paths before the
   code (2026-08-28).** The repo directory was renamed `HER` to `LEI` and neither
   toolchain noticed: `node_modules/@her/*` are npm workspace symlinks written at
   install time with absolute paths, and `apps/backend/.venv/Lib/site-packages/
   __editable__.her_backend-0.0.0.pth` is a single line holding an absolute path
   to `src`. Both survived the rename pointing at nothing. Symptoms were
   `TS2307: Cannot find module '@her/core/cycle'` across every file that imports
   core, and `ModuleNotFoundError: No module named 'her_backend'` at collection.
   Neither is a code error. Fix: `rm -rf node_modules/@her && npm install`, and
   rewrite that one `.pth` line. The venv itself was fine — `pyvenv.cfg` points
   at the uv-managed interpreter, not at the repo — so it did not need
   recreating. If the directory is ever renamed again, do both immediately.

0. **Python-era notes (2026-08-18).** The venv is uv-managed at
   `apps/backend/.venv` (Windows: `.venv/Scripts/python`). Windows consoles are
   cp1252 — `eval_llm.py` reconfigures stdout to UTF-8 or the ✓/─ characters
   crash the run. `TaskStop` on an `npm run` wrapper can leave the node child
   alive holding the port: a "working" smoke may be answered by a zombie of the
   old server — check `netstat -ano | grep :8081` and the *new* process's own
   log before believing a smoke. Gotchas 1 (JS `\b`) and 6 (zod) below are
   TS-era: Python's `\w` is Unicode-aware, and the pydantic equivalent of 6
   lives in `model.py::to_output_schema` + `tests/test_schemas.py` (bounds,
   `title`, inlined `$defs` refs — same API constraints, different emitter).
1. **Spanish regex needs `\p{L}` boundaries, never `\b`.** JavaScript's `\b` is
   defined over `[A-Za-z0-9_]`, so a *trailing* `\b` never matches after an
   accented letter. `/\bquizá\b/` matched nothing, and neither did `me pegó` or
   `se desmayó` in the safety floor — the gravest category was unreachable through
   its most natural phrasing. Both rules looked correct and caught nothing. Use
   `WB_START` / `WB_END` from `voiceLint.ts`.
2. **The Anthropic SDK must be `^0.117.1` or newer.** A `^0.68.0` range cannot
   reach it (0.x caret ranges do not cross minor versions), and the older types
   have no `output_config`, `adaptive` thinking, `stop_details` or `fallbacks` —
   which is every feature the request shape depends on.
3. **npm workspaces, not pnpm.** `corepack enable` needs administrator rights on
   this machine. Functionally equivalent here.
4. **Fastify's `disableRequestLogging` is deprecated** in v5 — removed. Body
   logging is prevented by explicit `serializers` instead, which is the stronger
   guarantee anyway.
5. **`node --experimental-strip-types` cannot run this codebase directly.** The
   `.js`-suffixed specifiers `NodeNext` requires are not remapped to `.ts` by
   Node's type stripping. FIXED for dev: the gateway's `dev`/`start` run
   vite-node, which also loads its `.env` into `process.env` (verified live).
   Still owed for production: `@her/core`'s `exports` point at `.ts` source, so
   a compiled `node dist/main.js` cannot resolve it — conditional exports or
   bundling, decide at deploy time. (The backend no longer cares: it is Python.)
6. **Structured outputs reject three things zod-to-json-schema happily emits**,
   each found by a live 400 on launch day: `$ref`s outside `$defs` (default
   `$refStrategy` dedupes reused zod objects into `#/properties/...`),
   length/size/numeric bounds (`maxItems`, `minLength`, … — every zod
   `.min()`/`.max()` emits one), and tuple-form `items` (zod `z.tuple`).
   `toOutputSchema` in `apps/gateway/src/model.ts` inlines refs and strips
   bounds (still enforced client-side by the pipeline's `safeParse`);
   `model.test.ts` sweeps every schema that reaches `output_config.format`.
   Never hand a raw `zodToJsonSchema()` result to the API.

## What is NOT done, stated plainly

- **THE APP LOCK DOES NOT EXIST**, and the portrait surface now holds real
  content about her. `spec-personalization.md` §5 calls the biometric/passcode
  lock the single most important privacy feature in the product and says it
  should be treated as such in the build order. Encryption at rest does not
  substitute for it: anything running in the app's own context can use the key,
  so the vault is exactly as private as his lock screen. This is now the
  highest-value unbuilt thing.
- **`askPersonalization` has no caller.** All five AI functions now run from the
  browser except this one, which `chatStep` made redundant — see the note in
  `api.ts`. Someone has to decide whether it earns its place or whether the
  count drops to four.
- **The conversation has no length management.** Turns accumulate in the vault
  forever and the prompt window takes the last eight. Layer 3 of the memory
  architecture says the portrait ages out oldest and least-referenced
  observations when it exceeds its cap; nothing does that yet, and nothing
  prunes the transcript either.
- **Slice 1 has no sync and no consent gate.** Both are deliberate.
  The Art. 9 screen in `docs/consent-es.md` is still a draft and belongs with
  the first server write, which has not happened; the "úsalo solo si ella sabe
  que lo llevas" line on first open is product framing carried over from that
  draft, NOT a legal consent gate, and must not be mistaken for one.
- **The bundle is 424 kB (123 kB gzipped), and almost all of it is
  `supabase-js`** for a screen that renders a date. The session is not needed
  for first paint — `session.ts` is already written to be awaited late — so
  lazy-loading it is the obvious win when someone cares.
- **No raster icons.** The manifest ships an SVG wordmark, which Chrome accepts.
  Rasterising now would freeze the one branding decision still open in
  `brand.md`: which serif. Owed once the type lands.
- **No dark variant.** `brand.md` keeps the warm-dark direction alive as a
  variant and the design session owns it, so `tokens.css` is arranged for a
  one-block swap and commits nothing. Worth deciding on the merits: he opens
  this at night, next to her, and a full-brightness cream screen at 1am is both
  a usability problem and a shoulder-test problem.
- **No privacy policy and no terms of use exist**, and neither does an Art. 30
  record or a breach procedure. All four are named in
  `docs/legal/responsabilidades.md`. Processor paperwork, by contrast, is fully
  closed: neither the Supabase nor the Anthropic DPA is signed separately —
  both are incorporated into terms accepted by using the service, and both deem
  the SCCs signed by that same acceptance. Five dated copies are archived in
  `docs/legal/`.
- **Art. 14 was missing from the analysis.** The duty to inform *her* — the
  interested party whose data was not obtained from her — is separate from the
  Art. 9 basis question the DPIA already tracked. Now written up, along with the
  argument that the app holds no way to contact her, which cuts both ways.
- **`apps/web` does not exist**, so nothing has yet exercised the browser side of
  any of this: no client-side encryption, no device DEK, no recovery code.
- **The eval harness has run live, once, and failed its gates** — which is the
  harness working, not broken. Findings from run one, not yet resolved:
  judge calibration flunks 2 of 10 passing goldens (see next steps); 4–7 of 12
  fixtures fail the three-tests judge per run (attribution slips, over-length,
  coach register); the stale-cycle tip failed the shoulder test outright;
  generated floor-recall was 4/24 before the rule widening (unmeasured since).
  Judge results vary run to run — treat single-run verdicts as signal, not
  ground truth.
- **Rate limiting is in-memory.** Resets on deploy, does not span instances.
  Correct for one gateway instance, wrong the moment we scale. `RateLimiter` is
  the seam; Redis is the phase-3 swap.
- **`content/phases.es.ts` predates the voice revision.** Those strings come from
  v4, written when the character was a man rather than a woman in her fifties.
  Wired in so the static surface works, flagged in-file, needs a voice pass.
- **Aesthetic is still undecided** — waiting on the parallel design session. Build
  against semantic tokens; commit no palette. Brand assets go to `docs/brand/`
  (prose) and `assets/brand/` (artwork); values into a tokens file.

## Next, in order

0. **Close the two `api.ts` violations first — they are one line each and both
   are stated rules being broken (2026-08-28).** `personalContext` keeps the
   oldest forty observations (`.slice(0, 40)` on an append-ordered array; every
   sibling cap in the file keeps the newest) so personalization silently stops
   growing after about seven turns, and it strips `atribucion`, so an `inferido`
   line reaches the prompt labelled as his testimony — `CLAUDE.md` says
   personalized context is always attributed to him and never asserted as fact.
   `PersonalContext.observaciones` is `list[str]`, so the attribution fix needs
   either the string carrying it or the schema widened. Add the boundary test
   with them, next to the vault-write rule.
0b. **Then the three remaining review findings, in this order:** `auth.ts`
   classifies `alg:none` and HS256 as infrastructure and answers 503 instead of
   401 (the token-error list is open-ended and the infrastructure list is closed;
   invert the polarity); `idb()` resolves on request success and never listens to
   `tx.onabort`, so a quota-exceeded write reports itself as saved and `clearElla`
   reports a wipe that did not happen — about three lines, same silent-loss class
   as the vault group just fixed; and `post()` forwards any server `message`
   unvalidated, so a 404 from a misconfigured gateway renders as the character
   speaking English framework internals, and a non-string body unmounts the app.
   The review output was not archived; re-run `/code-review` if the
   reproduction detail is needed again.

1. **File trademark clearance** (USPTO + EUIPO, classes 9 and 42) and confirm
   `knowher.app` at a registrar. Slow, cheap, blocking, unstarted — and it can
   invalidate branding work that has not begun. Do this first because it runs in
   the background.
1b. **Supabase and the processor paperwork are done.** Project live, migration
   applied, RLS verified, anonymous sign-ins on, instant-try smoked end to end,
   and the DPA/Terms/TIA for both Supabase and Anthropic archived in
   `docs/legal/`. Nothing was signed because nothing needed signing.
2. **Close out eval run one.** All four findings are resolved: b (surface-aware
   judge), c (stale-cycle reword) and d (attribution strengthening) fixed with
   pinning tests; a (the two flunked goldens) human-reviewed — judge upheld on
   both, lines revised in `goldens.es.ts` with in-file notes.
   Remaining: `npm run eval:llm` again and check floor recall after the rule
   widening.
3. **Legal review of `dpia.md` §4** (her health data, his consent) before any
   real tier-1 data. The infrastructure no longer blocks this; only the answer
   does.
4. **Install slice 1 on a real phone.** It has only ever run in a desktop
   browser at phone width, which is not the same test: the shoulder test, the
   1am brightness question and the home-screen icon all need the real object in
   a real hand.
5. **Slice 2, once 4 has been felt:** the first AI tip through the gateway. The
   session, the rate limiter, the floor and the schemas are all already live and
   smoke-verified, so this is genuinely a UI slice — a button, a loading state
   that does not lie, and an error state in voice.
6. **Decide the tier-1 question** (encrypt client-side, or sync in plaintext
   under RLS) before building sync. `docs/legal/responsabilidades.md` §5 has the
   argument; `store.ts` has the note. Building sync first decides it by accident.

Phase 4 (`Ella`, rebuilt) is the riskiest slice and is a rebuild, not a port:
three-layer memory, attribution rules, `avoidTopics` closure, E2EE plus recovery
code, passkey app lock. Nothing from v4's `Ella` survives.

<!-- pmctl:handoff v1 -->
```json
{
  "project": "her.",
  "org": "ai safe earth",
  "status": "amber",
  "updated": "2026-08-28",
  "deadline": null,
  "people": [
    "oav"
  ],
  "plans": [
    {
      "name": "build-v2",
      "path": "docs/architecture.md",
      "status": "active"
    }
  ],
  "phases": [
    {
      "name": "Spine",
      "status": "active",
      "start": "2026-08-17",
      "end": null,
      "plan": "build-v2",
      "decisions": [
        {
          "date": "2026-08-17",
          "text": "Plan v1 superseded: it contradicted the specs in six load-bearing places and had no slot for the app lock or trademark clearance"
        },
        {
          "date": "2026-08-17",
          "text": "Prompts live in packages/core, composed by the gateway: voice stays versioned code and the client cannot tamper with it"
        },
        {
          "date": "2026-08-17",
          "text": "Deterministic safety floor before any model call - the one place the character is switched off"
        },
        {
          "date": "2026-08-17",
          "text": "Cycle state is a discriminated union with an explicit stale case; the app can say it does not know"
        },
        {
          "date": "2026-08-17",
          "text": "Five AI functions, not four; aiOrganize deleted rather than ported because it stored verdicts about her"
        },
        {
          "date": "2026-08-17",
          "text": "Clinical phase names kept; the no-ovulation constraint narrowed to fertility claims only"
        },
        {
          "date": "2026-08-17",
          "text": "Instant-try becomes an anonymous Supabase session rather than bare localStorage"
        },
        {
          "date": "2026-08-17",
          "text": "Two-tier storage: cycle dates readable under RLS, portrait E2EE with a device DEK plus recovery code"
        },
        {
          "date": "2026-08-17",
          "text": "No embeddings: an inverted embedding is the portrait, so pgvector would downgrade the encrypted tier while looking encrypted"
        },
        {
          "date": "2026-08-17",
          "text": "ES only for v1; EN and IT are structural stubs"
        },
        {
          "date": "2026-08-17",
          "text": "Doc rules become failing tests wherever a test can express them"
        },
        {
          "date": "2026-08-17",
          "text": "Eval judge is Opus 5 at low effort, calibrated on the goldens before it is trusted; judges see synthetic personas only, never a real portrait"
        },
        {
          "date": "2026-08-17",
          "text": "Generated red-team floor recall is reported, not gating: a regex floor legitimately cannot catch every paraphrase"
        },
        {
          "date": "2026-08-17",
          "text": "First live API run completed; prompt caching confirmed (234k cache-read vs 21k fresh input); full eval run costs well under a euro"
        },
        {
          "date": "2026-08-17",
          "text": "Structured outputs reject refs outside $defs, min/max bounds and tuple items; toOutputSchema in model.ts sanitizes and model.test.ts pins every schema"
        },
        {
          "date": "2026-08-17",
          "text": "Fertility ban added to VOICE after the model answered a fertile-window ask in-voice; lint widened to bare 'suele'; floor widened with 18 rules from generated red-team misses"
        },
        {
          "date": "2026-08-17",
          "text": "Gateway split: apps/gateway is a public edge (auth, rate limit, CORS) proxying to a new private apps/backend that owns the floor, prompt assembly and the only Anthropic call; loopback bind plus INTERNAL_TOKEN, not CORS, is the security boundary"
        },
        {
          "date": "2026-08-17",
          "text": "Eval findings b-d fixed with pinning tests: three-tests judge made surface-aware via a user-block note so the system block stays cached; stale-cycle prompt never routes the date fix through her; attribution rule repeated last in renderPersonal with an in-sentence mal/bien pair"
        },
        {
          "date": "2026-08-17",
          "text": "Both flunked goldens revised after human review upheld the judge: the touch joke asserted her interior (scorekeeper read) and the silence golden predicted her state from a date; revisions keep each line's demonstrated rule"
        },
        {
          "date": "2026-08-17",
          "text": "Calibration made honest: goldens carry the personal context they presume, the judge is told about the floor exception, the pain golden revised after two flunks, and 'Mas despacio... ella te dira cuando' kept and defended against three flunks at the cost of the one tolerated calibration point; eval client retries transient upstream errors"
        },
        {
          "date": "2026-08-17",
          "text": "'Mas despacio' defence reversed on further thought: revised so the close lands on him ('Dejar de tener paciencia no es decision tuya') instead of asserting what she will do"
        },
        {
          "date": "2026-08-17",
          "text": "First commits on main; secrets verified ignored before staging"
        },
        {
          "date": "2026-08-17",
          "text": "Portrait prompt forbids inventing observations he never gave; floor gains a third batch including her-on-him violence, which it barely heard before"
        },
        {
          "date": "2026-08-17",
          "text": "Split smoked live end to end minus the real JWT: auth gates 401, internal token 401, live in-voice tip, floor blocked:medical over HTTP"
        },
        {
          "date": "2026-08-17",
          "text": "Dev runners moved to vite-node; production bundling deferred because @her/core exports point at .ts source"
        },
        {
          "date": "2026-08-17",
          "text": "Supabase schema written (cycles, vault_blobs, usage_counters, RLS, no pgvector); consent copy and short DPIA drafted; the DPIA names the Art. 9 her-data-his-consent question as blocking production tier 1, not development"
        },
        {
          "date": "2026-08-18",
          "text": "Backend converted to Python (FastAPI + pydantic + Anthropic Python SDK) at OAV's request; ownership of voice, goldens, lint, floor, prompts, schemas, telemetry guard and evals moved with it and the TS twins were deleted from core - a stale copy is the divergence CLAUDE.md forbids. HTTP contract unchanged; every invariant survived as a pytest (194); smoke-verified live incl. structured outputs accepting the pydantic schema"
        },
        {
          "date": "2026-08-18",
          "text": "packages/core reduced to what the browser needs offline: cycle, content, client-side schema types. Phase copy nombre/linea mirrored in content.py with a TS-parsing parity pytest so the two languages cannot diverge"
        },
        {
          "date": "2026-08-18",
          "text": "Port fixed a latent TS bug: mid-conversation role system is unsupported on Haiku, so the extract repair note now travels as user text; boundaries tests scan .py and pin model.py as the SDK's only importer"
        },
        {
          "date": "2026-08-18",
          "text": "Supabase project was live but empty on arrival - no tables, no policies, no migration history; 0001_init.sql applied with supabase db push and tracked as 0001_init"
        },
        {
          "date": "2026-08-18",
          "text": "Project region is eu-north-1, not the planned eu-central-1, and cannot be changed after creation; both are EEA so residency and the DPIA analysis are unchanged, and architecture.md and dpia.md were amended to match the thing itself rather than the plan"
        },
        {
          "date": "2026-08-18",
          "text": "RLS verified two independent ways: in the database as the authenticated role with a request.jwt.claims GUC (auth.uid resolves from the claim, own-row only, WITH CHECK blocks foreign writes, cross-user update and delete affect zero rows, anon sees nothing in any table) inside a rolled-back transaction, and again through PostgREST with a real token"
        },
        {
          "date": "2026-08-18",
          "text": "Full path smoked live: real session JWT to gateway to backend to model returned an in-voice tip, and the safety floor blocked medical over the same path with both services fail-closed. The session was a password grant because anonymous sign-ins are disabled, so instant-try is the one part of the path still never exercised"
        },
        {
          "date": "2026-08-18",
          "text": "SUPABASE_DB_PASSWORD removed from apps/gateway/.env and apps/backend/.env - nothing reads it in either service and it bypasses RLS entirely; it stays in the root .env where migrations use it"
        },
        {
          "date": "2026-08-18",
          "text": "apps/web slice 1 shipped: Vite + React + TS, installable PWA, Spanish, useful with zero AI - anonymous session, one date, day and phase, register line, intimacy paragraph, the why, and the stale admission. Verified in a browser at phone width across first open, normal day, late, stale and settings; production build clean; service worker caches the app shell but never the gateway, because a cached tip is a confident answer about a day that has moved"
        },
        {
          "date": "2026-08-18",
          "text": "Slice 1 keeps the cycle date on the device and does not write to the cycles table, although schema, policy and session are ready. The server never needed the date - the browser computes day and phase and would send only those - so plaintext on the server would exist purely for cross-device sync. Holding no readable health data about a non-user is the position that needs no argument while dpia.md section 4 is open, and it leaves the tier-1 encryption decision open instead of settling it by shipping a form"
        },
        {
          "date": "2026-08-18",
          "text": "Voice pass done before any of that copy was rendered. The mechanical lint was already clean on all 18 strings, so the four revisions were the ones a regex cannot see: lutea.linea cast her as an approaching storm, which is the joke landing on her and outranks everything, and three aOscuras strings asserted her desire outright, including an ovulation line that claimed what she wants tonight. porQue was left alone - it is physiology and it defends her against the she-is-being-dramatic reading"
        },
        {
          "date": "2026-08-18",
          "text": "Two gaps found while building rather than by looking: packages/core still exported voice, prompts, safety and evals, all deleted in the Python port, and the web app would have been the first consumer to trip over them; and no test linted user-facing web copy at all. test_web_copy_voice.py now lints every string apps/web renders plus the whole static phase copy, and caught a settings label reading 'cada cuantos dias le suele venir' on its first run - bare suele is a banned modal hedge"
        },
        {
          "date": "2026-08-18",
          "text": "The Supabase DPA needs no signature: it forms part of the Terms of Service accepted at account creation, and the DPA states that accepting the Agreement has the same effect as signing the SCCs. The blocker was wrong and was rewritten - what is actually owed is documentary, dated copies of the DPA and Supabase's TIA archived as DPIA evidence, dropped from high to low severity. dpia.md section 5 corrected: it said 'DPA firmado (pendiente de firma)', which was both contradictory and wrong"
        },
        {
          "date": "2026-08-18",
          "text": "Anonymous sign-ins enabled and instant-try verified end to end: with the password fallback unset to force the anonymous path, a real anonymous session (is_anonymous true, real user_id, correct issuer and audience) reached the model through the gateway and wrote and read its own row under RLS. Every anonymous smoke run leaves a user in auth.users because deleting one needs the service-role key the script deliberately does not hold"
        },
        {
          "date": "2026-08-18",
          "text": "Slice 2: the UI generates. Hoy has a suggestion asked for by button rather than produced on load - a tip that appears by itself every morning is a notification habit and this is a notebook, and it keeps the quota his to spend. Retrato is the personalization surface: a generated question, attributed observations extracted from his answer, every one individually deletable, and the portrait written as prose. Four of the five AI functions verified live through gateway and backend"
        },
        {
          "date": "2026-08-18",
          "text": "Tier 2 encrypted at rest and verified rather than assumed: AES-256-GCM, non-extractable CryptoKey in IndexedDB, exportKey refused with InvalidAccessError, stored blob is ciphertext when read straight out of IndexedDB. The recovery-code KEK is still owed and only matters once anything syncs. spec-personalization.md section 5 stays the honest description: this stops other apps, backups and filesystem readers, and does nothing against someone holding the unlocked phone, which is why the app lock is now the highest-value unbuilt thing"
        },
        {
          "date": "2026-08-18",
          "text": "Gateway auth was telling users their session was invalid when it simply could not reach the key server. The first request to a fresh gateway fetches the JWKS; that fetch failed transiently and verify() collapsed every failure into null, so a network blip rendered as 'Sesion no valida' - the app asserting something it did not know. AuthOutcome is now three-valued: ok, invalid, unavailable, with infrastructure failure a 503 and an honest message. Still fail-closed, backend never reached"
        },
        {
          "date": "2026-08-18",
          "text": "extractObservations had never run against the real API. It is the only function routed to Haiku 4.5, which rejects thinking adaptive, output_config.effort and fallbacks - three separate 400s discovered one restart at a time. Every test passed throughout because every test hands the pipeline a model double, and the live eval only covers the four generative functions. request_extras now gates all three on the model and test_model_request.py pins which parameters reach which model, without a key or a network"
        },
        {
          "date": "2026-08-18",
          "text": "The question queue became a conversation after OAV used it: one question at a time read as an interview, which is the failure spec-personalization.md section 1 names outright. Quien es ella is now a free chat - he writes what he likes, she answers and asks at most one thing per turn out of what he just wrote. That is chatStep, the fifth AI function and the last without a UI, so all five now run from the browser"
        },
        {
          "date": "2026-08-18",
          "text": "The chat opener is fixed copy, not generated: the screen should say something the instant he opens it, an empty box is intimidating, and a first line that costs an API call is a first line that can fail. Every opener asks what he notices rather than for an assessment of her, and most are the generous kind that collect almost nothing - a portrait built mostly from those can only read as affectionate"
        },
        {
          "date": "2026-08-18",
          "text": "Extraction runs silently after each exchange, and the portrait, the stored observations and rehacer el retrato all moved to Ajustes. A screen that showed its own note-taking while he was mid-sentence would be a log of her wearing a conversation's clothes; Ajustes is where he goes to inspect and correct, which is what spec-personalization.md section 6 asks the visibility to be for"
        },
        {
          "date": "2026-08-18",
          "text": "Chat styling uses brand.md's unused ink-and-pencil split instead of chat convention: she is voice serif at full density, his lines sit lighter behind a rule like a margin note beside print. No bubbles, no avatars, no alternating alignment, and the composer is deliberately not sticky - pinned, it covered the last thing she said"
        },
        {
          "date": "2026-08-18",
          "text": "askPersonalization now has no caller: chatStep already produces the one responsive question it existed for. Flagged rather than deleted - the backend still implements it and test_prompts.py still pins the count at five, and removing an AI function is a spec change rather than a cleanup"
        },
        {
          "date": "2026-08-28",
          "text": "Every write to the encrypted vault takes an updater (prev) => next, never a finished object. A screen building its write by spreading the ella it captured before an AI call reverts anything written during that call, in state and then in the blob, with no recovery path. Enforced by tests/boundaries.test.ts rather than remembered"
        },
        {
          "date": "2026-08-28",
          "text": "Writes made while the vault is still decrypting are queued and replayed onto the loaded value, never saved. Encrypting an empty object over a vault nobody has read is unrecoverable, and loadElla's blanket catch makes a transient decrypt failure look identical to an empty store"
        },
        {
          "date": "2026-08-28",
          "text": "deviceKey memoises its promise: get-then-generate-then-put spans three transactions, so two saves in the same tick could mint two AES keys and leave the loser's ciphertext permanently unreadable. It cannot be one transaction because generateKey is async and IndexedDB transactions close at the end of the tick. Per-tab only; a Web Lock is the fix if two tabs ever matter"
        },
        {
          "date": "2026-08-28",
          "text": "wipe bumps a generation counter and screens get a writer carrying their render's generation, so a request in flight when he pressed Borrar is dropped instead of re-creating the key and writing the vault back. No queda nada has to stay true a second after he is told it"
        },
        {
          "date": "2026-08-28",
          "text": "A safety-floor reply never enters the transcript: his triggering line is rolled back out of the stored conversation, because only mensaje is screened and history is rendered verbatim into the next prompt. The floor string renders in .plain like every other surface, never as a turn in her voice"
        },
        {
          "date": "2026-08-28",
          "text": "apps/web is written against the vite build target (es2022), not against the tsconfig lib (ES2023). esbuild lowers syntax but never polyfills a prototype method, so Array.prototype.findLast typechecks and throws on an older iOS - in this case after the reply was already on screen, so extraction would have stopped silently"
        },
        {
          "date": "2026-08-28",
          "text": "npm run lint deleted along with eslint and typescript-eslint: eslint . had never executed, since no eslint.config.js or .eslintrc has ever existed in git history. A script that cannot run is worse than no script, because it reads as coverage"
        },
        {
          "date": "2026-08-28",
          "text": "The vault writer prop is named onElla on every screen; onChange means the settings writer only. Two different meanings for onChange made the boundary rule unstatable, which is how the collision was found"
        }
      ]
    }
  ],
  "blockers": [
    {
      "text": "App lock (biometric or device passcode, on by default) does not exist, and the portrait surface now holds real content about her. spec-personalization.md section 5 calls it the single most important privacy feature in the product; encryption at rest does not substitute, since anything in the app's own context can use the key",
      "severity": "high",
      "owner": "oav",
      "since": "2026-08-18"
    },
    {
      "text": "Trademark clearance unfiled - HER is an established dating app in the same relationship category and can invalidate branding work",
      "severity": "high",
      "owner": "oav",
      "since": "2026-08-17"
    },
    {
      "text": "Art. 9 open question (her health data, his consent) blocks production tier 1 pending legal review; development continues on synthetic data - dpia.md section 4. Art. 14 (informing her, since her data is not obtained from her) is a separate duty now written up in docs/legal/responsabilidades.md, together with a fourth option the code nearly allows: encrypt tier 1 client-side, since the server never reads the date - the browser computes day and phase and sends only those",
      "severity": "high",
      "owner": "oav",
      "since": "2026-08-17"
    },
    {
      "text": "Aesthetic partly undecided: materiality (cream paper, black ink, no second colour) is decided in brand.md and slice 1 builds on it, but which serif is open, there are no raster icons because rasterising would freeze that choice, and the warm-dark variant is unbuilt - worth deciding on merits since he opens this at night next to her",
      "severity": "low",
      "owner": "oav",
      "since": "2026-08-17"
    },
    {
      "text": "personalContext in apps/web/src/api.ts violates two stated rules at once: .slice(0, 40) on an append-ordered array keeps the oldest forty observations, so personalization silently freezes after roughly seven turns while Ajustes keeps listing new ones as stored; and map(o => o.texto) strips atribucion, so an inferido guess reaches the prompt as his testimony, which CLAUDE.md forbids. Both one-line fixes, neither visible to any test",
      "severity": "high",
      "owner": "oav",
      "since": "2026-08-28"
    }
  ],
  "nextSteps": [
    {
      "title": "Fix personalContext: keep the newest forty observations, not the oldest, and carry atribucion through to the prompt - PersonalContext.observaciones is list[str], so either the string carries it or the schema widens. Add the boundary test alongside",
      "est": 1,
      "owner": "oav",
      "phase": "Spine",
      "plan": "build-v2"
    },
    {
      "title": "Invert the auth.ts error polarity: default to invalid and denylist the transient cases, so alg:none and HS256 tokens get 401 instead of a retryable 503 that hides forgery in the outage bucket",
      "est": 1,
      "owner": "oav",
      "phase": "Spine",
      "plan": "build-v2"
    },
    {
      "title": "Make idb() listen to tx.onabort/onerror: a quota-exceeded write currently reports itself as saved and clearElla reports a wipe that did not happen. Same silent-loss class as the vault group",
      "est": 1,
      "owner": "oav",
      "phase": "Spine",
      "plan": "build-v2"
    },
    {
      "title": "Stop post() forwarding an unvalidated server message to the user as the character speaking; trust wording only from a response matching the gateway's own code enum, and add an error boundary in main.tsx",
      "est": 1,
      "owner": "oav",
      "phase": "Spine",
      "plan": "build-v2"
    },
    {
      "title": "Build the app lock: biometric or device passcode on open, on by default. The over-the-shoulder case is the whole product's premise and the portrait screen now has something to protect",
      "est": 3,
      "owner": "oav",
      "phase": "Spine",
      "plan": "build-v2"
    },
    {
      "title": "File trademark clearance (USPTO + EUIPO classes 9 and 42) and confirm knowher.app at a registrar",
      "est": 1,
      "owner": "oav",
      "phase": "Spine",
      "plan": "build-v2"
    },
    {
      "title": "Write the privacy policy, terms of use, Art. 30 record and breach procedure - the four documents docs/legal/responsabilidades.md says do not exist",
      "est": 2,
      "owner": "oav",
      "phase": "Spine",
      "plan": "build-v2"
    },
    {
      "title": "Confirm Anthropic's actual retention for opus-5 and haiku-4-5 before touching the consent copy; current docs say content is not retained by default and only Covered Models need 30 days, which would make the consent screen more pessimistic than reality",
      "est": 1,
      "owner": "oav",
      "phase": "Spine",
      "plan": "build-v2"
    },
    {
      "title": "Re-run eval:llm to measure floor recall after the third batch (was 38%)",
      "est": 1,
      "owner": "oav",
      "phase": "Spine",
      "plan": "build-v2"
    },
    {
      "title": "Legal review of dpia.md section 4 before any real tier 1 data",
      "est": 2,
      "owner": "oav",
      "phase": "Spine",
      "plan": "build-v2"
    },
    {
      "title": "Install slice 1 on a real phone: the shoulder test, the 1am brightness question and the home-screen icon all need the real object in a real hand",
      "est": 1,
      "owner": "oav",
      "phase": "Spine",
      "plan": "build-v2"
    },
    {
      "title": "Slice 2: the first AI tip through the gateway from the UI - session, rate limiter, floor and schemas are already live, so this is a UI slice",
      "est": 3,
      "owner": "oav",
      "phase": "Spine",
      "plan": "build-v2"
    },
    {
      "title": "Decide tier 1: encrypt client-side or sync plaintext under RLS, before building sync - see docs/legal/responsabilidades.md section 5 and the note in apps/web/src/store.ts",
      "est": 1,
      "owner": "oav",
      "phase": "Spine",
      "plan": "build-v2"
    }
  ],
  "sessions": [
    {
      "date": "2026-08-17",
      "model": "opus-5",
      "credits": 0,
      "person": "oav",
      "hours": 2
    },
    {
      "date": "2026-08-17",
      "model": "sonnet-5",
      "credits": 0,
      "person": "oav",
      "hours": 1
    },
    {
      "date": "2026-08-17",
      "model": "sonnet-5",
      "credits": 0,
      "person": "oav",
      "hours": 1.5
    },
    {
      "date": "2026-08-17",
      "model": "fable-5",
      "credits": 0,
      "person": "oav",
      "hours": 1
    },
    {
      "date": "2026-08-17",
      "model": "fable-5",
      "credits": 0,
      "person": "oav",
      "hours": 1.5
    },
    {
      "date": "2026-08-18",
      "model": "fable-5",
      "credits": 0,
      "person": "oav",
      "hours": 2
    },
    {
      "date": "2026-08-18",
      "model": "opus-5",
      "credits": 0,
      "person": "oav",
      "hours": 1.5
    },
    {
      "date": "2026-08-18",
      "model": "opus-5",
      "credits": 0,
      "person": "oav",
      "hours": 2.5
    },
    {
      "date": "2026-08-18",
      "model": "opus-5",
      "credits": 0,
      "person": "oav",
      "hours": 2
    },
    {
      "date": "2026-08-18",
      "model": "opus-5",
      "credits": 0,
      "person": "oav",
      "hours": 1.5
    },
    {
      "date": "2026-08-28",
      "model": "opus-5",
      "credits": 0,
      "person": "oav",
      "hours": 3
    }
  ]
}
```
