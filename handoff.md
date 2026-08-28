# Handoff — `lei.`

Last session: 2026-08-28. **The rebuild started and reached Phase 3 of nine.** OAV decided to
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

**In flight when this was written: Phase 3** (schemas, prompts per language, `model.py`,
pipeline, server route, eval harness, then a live eval run). If `apps/backend/src/lei/model.py`
exists and `uv run pytest -q` is green, Phase 3 landed; check `git log` and
`apps/backend/.eval-cache/last-run.json`. If not, the workflow was interrupted — the contract for
those modules is in the Phase 3 workflow script under
`~/.claude/projects/C--Users-OAV-MAIN-AI-LEI/…/workflows/scripts/lei-phase3-*.js`.

## Status

```
npm install && (cd apps/backend && uv sync --group dev)
npm run typecheck      # tsc -b, web, gateway, tools, e2e
npm test               # root vitest + web vitest + gateway (workerd) + pytest
npm run eval           # boundaries + pytest gates
npm run e2e            # Playwright smoke (installs: npx playwright install chromium)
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

## What is NOT done, stated plainly

- **Phase 3** (backend pipeline + evals) was in flight; see above.
- **Phases 4–8** are unbuilt: Worker gateway (JWT, Quota DO), AI in the UI + consents, sync +
  recovery code + account upgrade (Resend EU SMTP, Google) + export + deletion, the compliance
  pack (`docs/compliance/`, `/for-her` page, threat model), production infra (Fly `ams`, Pages,
  Worker, Supabase cloud migration `0002_vault_only.sql`, CI deploys), soft launch.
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

1. Land Phase 3 (or verify it landed), commit, and read the live eval report per language.
2. Phase 4: Worker gateway + AI in the UI + the two consent screens; local end-to-end with
   `supabase start`.
3. Phase 5: sync, recovery code, account upgrade, export, deletion; `0002_vault_only.sql`.
4. Phase 6: compliance pack; legal review.
5. Phase 7: production; Phase 8: soft launch ES first.

<!-- pmctl:handoff v1 -->
```json
{
  "project": "lei",
  "org": "ai safe earth",
  "status": "green",
  "updated": "2026-08-28",
  "deadline": null,
  "people": ["oav"],
  "plans": [
    { "name": "rebuild", "path": "product-status.md", "status": "active" }
  ],
  "phases": [
    { "name": "Spine (her., main)", "status": "done", "start": "2026-08-17", "end": "2026-08-28", "plan": "rebuild", "decisions": [] },
    { "name": "P0 Skeleton", "status": "done", "start": "2026-08-28", "end": "2026-08-28", "plan": "rebuild",
      "decisions": [
        { "date": "2026-08-28", "text": "Rebuild from zero as lei. on orphan branch rebuild; main is the quarry at ../LEI-main; port assets by hand, never merge" },
        { "date": "2026-08-28", "text": "Voice = v15 prototype register + hard floor; narrator the woman in her fifties; brand guide wins incl. the dial; ES/EN/IT written natively" },
        { "date": "2026-08-28", "text": "Her data E2EE in one blob; rekey() mints DEK and recovery code together because a non-extractable key cannot be wrapped later; single anchor date, no history" },
        { "date": "2026-08-28", "text": "Hosting: Cloudflare Pages + Worker (Durable Object quota) + Fly.io ams Python backend + Supabase eu-north-1; sign-in email OTP via Resend EU + Google, Apple deferred" },
        { "date": "2026-08-28", "text": "Content is JSON in packages/content read by both TS and Python; tokens.css is the only hex file; vitest pinned ~3.2 for the workers pool" }
      ] },
    { "name": "P1 Core, shell, vault, lock", "status": "done", "start": "2026-08-28", "end": "2026-08-28", "plan": "rebuild",
      "decisions": [
        { "date": "2026-08-28", "text": "Today shows one hero move + another; rotation day-change bookkeeping in localStorage lei.shown holds corpus ids only" },
        { "date": "2026-08-28", "text": "Primary pill is ink on ember as the guide draws it; cream on ember fails contrast" }
      ] },
    { "name": "P2 Voice system and corpus", "status": "done", "start": "2026-08-28", "end": "2026-08-28", "plan": "rebuild",
      "decisions": [
        { "date": "2026-08-28", "text": "Floor runs all three languages' rules on every input and answers in the UI language with country-listed helplines" },
        { "date": "2026-08-28", "text": "Exclamation semantics live in the lint engine per surface (tip: max one, never in the last sentence; chat: none; ui: max one); desire claims allowed only after a conditional marker in the same sentence" },
        { "date": "2026-08-28", "text": "Corpus-size gate hard from Phase 2: 74 moves and 34 bed lines per language" }
      ] },
    { "name": "P3 Backend pipeline and evals", "status": "active", "start": "2026-08-28", "end": null, "plan": "rebuild", "decisions": [] },
    { "name": "P4 Gateway, AI in the UI, consents", "status": "planned", "start": null, "end": null, "plan": "rebuild", "decisions": [] },
    { "name": "P5 Sync, recovery, account, export, deletion", "status": "planned", "start": null, "end": null, "plan": "rebuild", "decisions": [] },
    { "name": "P6 Compliance pack", "status": "planned", "start": null, "end": null, "plan": "rebuild", "decisions": [] },
    { "name": "P7 Production", "status": "planned", "start": null, "end": null, "plan": "rebuild", "decisions": [] },
    { "name": "P8 Soft launch", "status": "planned", "start": null, "end": null, "plan": "rebuild", "decisions": [] }
  ],
  "blockers": [
    { "text": "Art. 9 basis for her data (his consent is not hers) needs legal review before real users; E2EE + controller/processor memo is the position to test", "severity": "high", "owner": "oav", "since": "2026-08-17" },
    { "text": "Trademark clearance and domain for lei. unfiled (EUIPO/USPTO classes 9 and 42)", "severity": "medium", "owner": "oav", "since": "2026-08-28" },
    { "text": "No cloud resources exist (Fly app, Pages, Worker, Resend); creating them is OAV's call at Phase 7", "severity": "low", "owner": "oav", "since": "2026-08-28" }
  ],
  "nextSteps": [
    { "title": "Verify Phase 3 landed (model.py, pipeline, evals), commit, read the live eval per language", "est": 1, "owner": "oav", "phase": "P3 Backend pipeline and evals", "plan": "rebuild" },
    { "title": "Phase 4: Worker gateway (JWT via JWKS, Quota DO), api.ts, AI wired into Today and Know Her, two consent screens, local end-to-end with supabase start", "est": 4, "owner": "oav", "phase": "P4 Gateway, AI in the UI, consents", "plan": "rebuild" },
    { "title": "Install the Phase 1 app on a real phone: lock, brightness at night, home icon", "est": 1, "owner": "oav", "phase": "P1 Core, shell, vault, lock", "plan": "rebuild" },
    { "title": "Phase 5: rekey + recovery screen, CAS sync, 0002_vault_only.sql, Resend SMTP + DPA, email OTP + Google upgrade, export, delete_own_account", "est": 4, "owner": "oav", "phase": "P5 Sync, recovery, account, export, deletion", "plan": "rebuild" },
    { "title": "Phase 6: compliance pack (dpia v2, art14 memo, for-her page, AI Act memo, privacy, terms, art30, breach), then legal review", "est": 3, "owner": "oav", "phase": "P6 Compliance pack", "plan": "rebuild" },
    { "title": "Native-reader pass on EN and IT copy and goldens", "est": 1, "owner": "oav", "phase": "P6 Compliance pack", "plan": "rebuild" }
  ],
  "sessions": [
    { "date": "2026-08-28", "model": "fable-5", "credits": 0, "person": "oav", "hours": 5 }
  ]
}
```
