# CLAUDE.md

## Project
- What it is: `lei.`, a companion app for men in committed relationships. It reads his partner's cycle and suggests warm, specific, funny ways to show up well. He is the user; she is the reason anyone installs it. Formerly `her.`.
- Stack: React + Vite PWA (`apps/web`), Cloudflare Worker gateway (`apps/gateway`), Python backend `lei` with uv (`apps/backend`), Supabase (Postgres, auth), Anthropic API. TS packages `@lei/core`, `@lei/content`.
- Main folders: `packages/content/{es,en,it}` corpus JSON; `apps/backend/src/lei/{voice,lint,floor,prompts,evals}`; `tests/boundaries.test.ts` holds the architecture rules; `docs/` holds the specs.
- Branches: work goes to `develop`; `main` is production, the only branch that deploys, and only receives release merges from `develop`. Its older history is the `her.` rewrite and does not matter.

## Standing rules (each one is owned by a doc and pinned by a test where possible)
- **She will read this over his shoulder.** If a surface could be described as tracking her, it is wrong. Notes for him, never a log of her.
- Voice is the product. Runtime source: `apps/backend/src/lei/voice/{es,en,it}.py`; reasoning in `docs/spec-voice.md`. Read the language's voice before writing any user string. Three languages written natively, same keys in all three. Everything passes `apps/backend/src/lei/lint`.
- Sex: `docs/spec-intimacy.md`. What may be learned about her: `docs/spec-personalization.md` (always attributed to him, never fact).
- Brand: `docs/brand.md`; `assets/Lei - Brand Guide.dc.html` wins. Hex only in `apps/web/src/styles/tokens.css`.
- Not a period tracker, not medical. **Fertility ban is absolute**: no window, conception advice, pregnancy prediction or chance figure, anywhere.
- Not gamified: no streaks, badges, counters, progress of her. The ring is a dial and a loader.
- Her data is end-to-end encrypted in one blob; the server never holds a key; the backend never stores or logs plaintext.
- The safety floor (`apps/backend/src/lei/floor`) screens every input in all three languages before any model call. Not optional.
- Four AI functions only: `tip`, `chat`, `extract`, `portrait` (a fifth breaks the build). Only `lei/model.py` imports `anthropic`.
- Instant-try: anonymous session on first open, no signup screen. When the anchor date is too old, say "I don't know".
- Design: `docs/architecture.md`, `docs/threat-model.md`, `docs/runbooks.md`, `docs/compliance/`.

## Commands
- `make` lists every command (services up and down, health, gates, review, release). The `Makefile` runs in Git's bash from PowerShell too.
- Install: `npm install && (cd apps/backend && uv sync --group dev)`
- Run: `npm run dev` (web :5173, gateway :8787, backend :8081; needs `apps/backend/.env`)
- Test: `npm test`, `npm run eval` (boundaries + pytest gates), `npm run e2e`, `npm run csp`, `npm run offline`
- Lint/format: `npm run typecheck`, `npm run lint:py`
- Live eval (costs money, OAV runs it by hand, never on a schedule): `npm run eval:live -- --stage fixtures --kind chat --fixtures 24 [--trace]`

## Rules
- Verify before saying a task is done: run the tests, or check the result in the browser for UI changes.
- Keep changes small and focused on the task.
- Ask before deleting files, adding dependencies, or changing the roadmap order.

## Two ways to work
Pick one at the start of every task. If unsure, ask me in one line.
My shortcuts: `quick:` at the start of my message means quick fix. `plan:` means planned work.

### Quick fix (no plan)
Use it when ALL of these are true:
- It fits in one session.
- It is small and clear: a UI change, a bug fix, debugging, a small improvement.
- No new dependency, no database or schema change, no change to a public API.

How:
- Fix it now. Do not create or update a plan.
- Debugging: reproduce first, find the cause, then fix. No guess fixes.
- Verify it works.
- If you learned something lasting (a gotcha, a rule), add one line to "Decisions".
- If it changes the state of an active plan, update only that plan's `next` line.
- If it grows (more than one session, many files, or any "no" item above), stop and ask me to turn it into a plan.

### Planned work (uses a plan)
Everything else: multi-step or multi-session work, new features, refactors, data or architecture changes.

## Roadmap and plans
- `docs/ROADMAP.md` is the roadmap. I own the step order. Never change it without asking.
- Plans live in `docs/plans/`. One file per feature or refactor.
- Every plan starts with this frontmatter:
  ```yaml
  ---
  status: todo | active | blocked | done
  step: <roadmap step slug>
  next: <one line>
  ---
  ```
- Before working: read the plan. If there is none, create one and ask me which roadmap step it belongs to.
- After each finished step: tick it, update `status` and `next`, write down any decision taken.
- When a plan is finished: set `status: done` and move it to `docs/plans/done/`.
- `/roadmap` refreshes the status section of `docs/ROADMAP.md`.

## Tracking files
- The only tracking files are: this file, `docs/ROADMAP.md`, and `docs/plans/`.
- Quick fixes are recorded only in git history, so commit messages must say what changed and why.
- Do not create handoff, status, summary, audit, or report files. Put that information in a plan or in "Decisions".

## Decisions
- Do not re-apply these rejected audit findings: `assets/support.js` is the brand guide runtime; `vault.ts` `hex()` is not `codec.ts` `toHex()`; `docker-compose.yml` runs the shipped image; the floor `__init__.py` wrappers stay; axe runs in all three languages.
- `0001_init.sql` is applied in the cloud: never edit it. New schema goes in a new migration.
- Vault writers take `(prev) => next`. The app lock is a gate, not a key: nothing under `src/vault` imports it.
- Consent bodies are hashed against their versioned docs: bump the version when you edit the copy.
- Local Supabase runs on 553xx ports. If it fails on logflare: `supabase start -x logflare,vector`.
- The backend reads only `apps/backend/.env`, never the root `.env` (DB password).
- vitest majors follow `@cloudflare/vitest-plugin` (renamed from `vitest-pool-workers`; `.github/dependabot.yml` skips vitest majors). Gateway tests: `fetchMock` is our `test/fetch-mock.ts`, `reset()` after each test, `fsModuleCache: false`. The Worker `compatibility_date` is pinned to 2026-03-10.
- Run Playwright scripts from inside `apps/web`. Build e2e dates on the local calendar, not `toISOString()`.
- Python on Windows: `write_text(..., newline='
')`. Bash `| tee` hides exit codes: redirect instead.
- Never `docker system prune --volumes`: other projects' data lives in named volumes on this machine.

## How to write final responses
- Plain English. Short sentences. Bullet points.
- Clear structure: what changed, what is next, what I must decide.
- Put in [brackets] what I should know or need to learn.
- This applies to final responses only, not to code, commits, or plan files.
