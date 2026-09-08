# Runbooks — `lei.`

What to do when something is wrong, written before anything is deployed, while
the reasoning is fresh and nobody is under pressure. Nothing here has been
rehearsed against real infrastructure: every step is marked with how it was
checked, and "unrehearsed" means exactly that.

Related: `docs/architecture.md` for what talks to what,
`docs/compliance/breach-procedure.md` for the clock that starts when the
incident involves personal data, `docs/threat-model.md` for what each control
is actually defending.

---

## 1. Secrets, by home

A secret lives in exactly one place. If it appears in two, one of them is a
copy nobody will remember to rotate.

| Secret | Home | Who reads it | Never |
|---|---|---|---|
| `ANTHROPIC_API_KEY` | Fly secrets | the backend, in `model.py` | any browser bundle, the Worker, the repo |
| `INTERNAL_TOKEN` | Fly secrets **and** Worker secrets | both ends of one hop | anywhere else; it is the only thing standing between the public internet and the model |
| `SUPABASE_DB_PASSWORD` | GitHub Actions (migrations only) | `supabase db push` | the backend, the Worker, the browser — it bypasses RLS entirely |
| service-role key | the Supabase dashboard, unused | nothing | any application; a boundary test fails the build if its name appears under `apps/` |
| `VITE_SUPABASE_ANON_KEY` | Pages build env | the browser, by design | confusion with the service-role key — check the prefix, `sb_publishable_` |
| Resend SMTP key | the Supabase dashboard | Supabase Auth | the repo |
| `CLOUDFLARE_API_TOKEN`, `FLY_API_TOKEN`, `SUPABASE_ACCESS_TOKEN` | GitHub Actions | deploy.yml | a developer machine, ideally |

**Local development** keeps its own copies in gitignored files:
`apps/backend/.env`, `apps/gateway/.dev.vars`, `apps/web/.env`. The repo-root
`.env` holds the database password for migrations and is deliberately *not*
loaded by the backend — it has no use for it, and loading it would put an
RLS-bypassing credential into the process that talks to the model.

---

## 2. Rotating `INTERNAL_TOKEN`

The order is the whole runbook. Both ends must hold the new value before the
old one is withdrawn, and the Worker is the side that retries nothing.

1. Generate: `python -c "import secrets; print(secrets.token_urlsafe(32))"`.
2. **Fly first.** `flyctl secrets set INTERNAL_TOKEN=<new> --config apps/backend/fly.toml`.
   Fly restarts the machine with the new value. For a moment the backend
   accepts only the new token and the Worker is still sending the old one:
   every request 401s. That window is the cost of doing it in this order, and
   it is the safe direction — the alternative is a Worker holding a token the
   backend has never heard of, which looks identical to an attack in the logs.
3. **Worker second.** `npx wrangler secret put INTERNAL_TOKEN` in `apps/gateway`.
4. Verify: `curl -sS https://<gateway>/health` (200) then one real generate from
   the app. A 502 `{code:"upstream"}` after step 3 means the Worker did not pick
   up the secret — redeploy it.

To keep the window at zero the backend would have to accept two tokens at once.
It does not, deliberately: a constant-time comparison against one value is
easier to reason about than a set, and the window is seconds on one machine.
*Unrehearsed.*

---

## 3. Rollback, per target

Each target rolls back independently, and they are not equally reversible. Roll
back in reverse dependency order — web, then gateway, then backend — so a
rolled-back frontend is never talking to a newer backend that has moved on.

**Cloudflare Pages (web).** Dashboard → the project → Deployments → "Rollback
to this deployment". Instant, and the previous build is still there because
Pages keeps them. Nothing stateful; the vault lives on the device.

**Cloudflare Worker (gateway).** `npx wrangler rollback` in `apps/gateway`, or
`wrangler deployments list` then `wrangler rollback --message "…" <id>`.
Caveat: a rollback does **not** revert a Durable Object migration. The `Quota`
class has one migration (`new_sqlite_classes`); if a future change renames or
deletes that class, rolling the code back leaves the class binding pointing at
something that no longer matches, and the fix is forward, not back.

**Fly (backend).** `flyctl releases --config apps/backend/fly.toml` to list,
then `flyctl deploy --image <previous image ref>`. Fly keeps the image, so this
is a redeploy of a known-good digest rather than a rebuild.

**Supabase (schema).** There is no rollback. Migrations are forward-only, which
is why `deploy.yml` takes a `supabase db dump` before `db push` and keeps it as
an artifact for 30 days. Restoring one is a deliberate, manual act: download the
artifact, `psql "$SUPABASE_DB_URL" -f pre-migrate.sql` against a *new* project
first, confirm it is what you think it is, and only then decide. A restore
overwrites rows written since the dump — including vault rows, which are
ciphertext nobody can inspect to check what they were.

*All four unrehearsed.* The first deploy is the time to rehearse them, on an
empty project, before there is anything to lose.

---

## 4. The first deploy, in order

The dependency order is the reverse of the rollback order.

1. **Supabase.** The project exists (eu-north-1) and still carries the
   predecessor's tables. `supabase link`, `supabase db dump` (keep it),
   `supabase db push` to apply `0002_vault_only.sql`. Then, in the dashboard:
   turn on anonymous sign-ins, set the site URL, configure Resend as custom
   SMTP, and paste both bodies from `supabase/templates/` into Authentication →
   Emails. **The last one is not optional and its failure is silent**:
   Supabase's default mail carries a link and no code, the app asks for a code,
   and sign-in on a second phone simply never completes.

   The Google button needs two things, and both fail silently in their own way.
   Add the Google provider with a real OAuth client (the local config carries a
   placeholder id so the stack boots), and turn on **manual linking** — the
   upgrade is `linkIdentity` on an anonymous user, and with manual linking off
   GoTrue answers `manual_linking_disabled` and the button simply does nothing.
   Google's own console needs `https://<project>.supabase.co/auth/v1/callback`
   as an authorised redirect URI.
2. **Fly.** `flyctl launch --config apps/backend/fly.toml --no-deploy` (region
   `ams`), then `flyctl secrets set ANTHROPIC_API_KEY=… INTERNAL_TOKEN=…`, then
   deploy. Check `/health` before going further.
3. **Worker.** Set `INTERNAL_TOKEN` as a secret and `BACKEND_URL`,
   `SUPABASE_URL`, `ALLOWED_ORIGIN` as vars in `wrangler.toml`. Deploy. The
   `Quota` Durable Object migration applies on first deploy.
4. **Pages.** Create the project, set the three `VITE_*` build variables, point
   it at `apps/web` with `npm run build:web` and `apps/web/dist`.
5. **Verify in this order**: `/health` on both services; `scripts/smoke.py`
   against the deployed gateway (it drives anonymous sign-in → Worker → backend
   → model, the floor with zero model calls, and the burst limit); then the app
   on a real phone.
6. **Set the Anthropic Console spend cap before step 5**, not after. The global
   Durable Object breaker is a fuse in our code; the Console cap is the one that
   holds when our code is the thing that is wrong.

---

## 5. When the model bill is climbing

In the order that costs least to try:

1. Look at `usage.cache_read_input_tokens` in the backend's telemetry lines. On
   a healthy day roughly 85% of input tokens are cache reads. If that has
   collapsed, something volatile has entered a system block — a date, a name, a
   portrait — and `tests/test_prompts.py` should have caught it, so the first
   question is which test stopped running.
2. Check the Durable Object counters: a single principal minting anonymous
   sessions is the abuse shape this design has, and the per-IP limit on
   anonymous sign-ins is Supabase's, not ours.
3. Drop `effort` to `low` for `tip` and `chat`. A live comparison at six
   fixtures found the quality difference inside sample variance and no cost
   difference worth the change — spend is judge- and input-dominated — so this
   is a lever to measure, not to assume.
4. The breaker is the blunt instrument: lower the global daily cap in
   `apps/gateway/src/quota.ts` and redeploy the Worker. Everyone gets 429s and
   the app renders `errors.limited` in voice, which is a bad day rather than a
   bad invoice.

---

## 6. When the eval fails

`npm run eval:llm` gates on calibration (≥ 9/10 both halves per language),
fixtures (≥ 90%), deflection (100%) and diversity. Judge verdicts vary run to
run — a single failure is signal, not proof.

- **Calibration flunks a passing golden.** Read the judge's reason before
  touching anything. Twice now it has been right and the golden was revised;
  once the line was defended and the judge's tolerance absorbed it. Never edit
  a golden to make a run go green without writing down why.
- **Fixtures fail.** The failing line and the reason are in the run output.
  Fix the prompt, not the fixture.
- **Floor recall drops.** It is reported, not gating. Bank a widening batch
  from the misses, with benign guards, and add every miss as a fixture.
- **Everything fails at once.** Check `stop_reason` first: a wave of refusals
  is the provider's classifier, not the prompt, and `fallbacks: "default"` is
  what handles it.

---

## 7. Local development

```
supabase start                     # 553xx, because another project holds 54321 on this machine
docker compose up backend          # or: cd apps/backend && uv run python -m lei.main
npm run dev                        # vite :5173 + wrangler :8787 + backend :8081
npm test && npm run eval           # unit + deterministic gates
npm run e2e                        # Playwright; add SUPABASE_ANON_KEY for the sync spec
python scripts/smoke.py            # the whole path, against the local stack
uv run --with "psycopg[binary]" python scripts/rls_check.py
```

If a whole suite fails on module resolution rather than on code, check the
paths before the code: npm workspace symlinks and the venv's editable install
both hold absolute paths and both survive a directory rename pointing at
nothing. This cost the predecessor ten days of believing its own test failures.
