# scripts/

Stdlib Python, run from the repo root.

| Script | What it does | Needs |
|---|---|---|
| `smoke.py` | Anonymous session -> gateway -> backend -> model, end to end: 401 without a token, one tip per language, a floor hit with zero model calls, an extract, the burst 429, `/health` on both services. Exit 1 on any unexpected status. Writes nothing. | `supabase start`, `wrangler dev` in `apps/gateway`, backend on :8081 |
| `rls_check.py` | The vault-only schema as Postgres evaluates it: as `authenticated` with JWT claims set and as `anon`. Own-row only, the compare-and-set update, consent receipts, `delete_own_account()` cascading, anon holding no privilege at all, and the `pg_cron` anonymous sweep run verbatim (skipped where pg_cron is absent). One transaction, rolled back; the DSN from `HER_DSN`/`LEI_DSN`, default the local stack. Exit 1 on any failure. | `supabase start`; `uv run --with "psycopg[binary]"` |
| `icons.py` | Rasterises the mark from `tokens.css` into `apps/web/public/icons`. | `uv run --with pillow` |

## smoke.py

```
python scripts/smoke.py
```

Defaults are the local stack; override with `SUPABASE_URL`, `SUPABASE_ANON_KEY`
(else read from `apps/web/.env`), `GATEWAY_URL`, `BACKEND_URL`.

Each run signs in a fresh anonymous user, so the per-user quota starts empty;
the global daily counter (1,500) is shared and persists in the Worker's local
Durable Object storage. The floor step prints an instruction to read the backend
log: the blocked request's telemetry line must show `"outcome":"blocked"` with
zero tokens. The burst step hammers with the same floor line, so it spends quota
but never the model.
