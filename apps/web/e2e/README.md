# e2e

Playwright smoke for the three screens, run on mobile Chromium at 390×844 in
all three languages. Assertions cover the disclosure, the tabs and language
pill, the five cycle states (confident, late, stale, invalid, unset) and an
axe scan of each tab with no serious or critical violation — colour contrast
included. Every test also fails if any request or websocket leaves 127.0.0.1.

```sh
npm install                       # from the repo root
npx playwright install chromium   # once per machine
npm run e2e --workspace @lei/web  # or, from apps/web: npx playwright test
```

Playwright starts `vite` itself on `127.0.0.1:5173` with `VITE_SUPABASE_*`
unset. If a dev server is already on that port it is reused as-is, so start it
with those variables empty or the network assertion will fail on the session
kick-off. Add `--ui` for the inspector, `--list` to see the suite without
running it. Failure traces land in `e2e/.results/`, the HTML report in
`e2e/.report/` — both gitignored.

Typecheck the suite with `npx tsc -p apps/web/e2e` from the repo root. The
contract the spec is written against sits at the top of `smoke.spec.ts`.
