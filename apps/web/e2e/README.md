# e2e

Two Playwright specs, run on mobile Chromium at 390×844.

`smoke.spec.ts`, in all three languages: the disclosure, the tabs and language
pill, the five cycle states (confident, late, stale, invalid, unset, with
Consent 1 accepted on the first anchor save) and an axe scan of each tab with
no serious or critical violation — colour contrast included.

`ai.spec.ts`: the AI surface with the gateway and the anonymous sign-in
answered by `page.route` — Consent 2 before the first Ask lei. and the first
chat send, the result card and chat turns with the AI chip, a blocked answer
rendered plain, `limited`/`unavailable` with retry, the portrait, Consent 1.
Needs no backend, model or Supabase.

Every test in both fails if any request or websocket leaves 127.0.0.1.

```sh
npm install                       # from the repo root
npx playwright install chromium   # once per machine
npm run e2e --workspace @lei/web  # or, from apps/web: npx playwright test
```

Playwright starts `vite` itself on `127.0.0.1:5173` with `VITE_SUPABASE_*`
and `VITE_GATEWAY_URL` pinned to loopback (`ai.spec.ts` needs a gateway URL in
the bundle; it answers the routes itself). If a dev server is already on that
port it is reused as-is, so start it with `.env` intact — the local stack is
loopback too. Add `--ui` for the inspector, `--list` to see the suite without
running it. Failure traces land in `e2e/.results/`, the HTML report in
`e2e/.report/` — both gitignored.

Typecheck the suite with `npx tsc -p apps/web/e2e` from the repo root. The
contract the spec is written against sits at the top of `smoke.spec.ts`.
