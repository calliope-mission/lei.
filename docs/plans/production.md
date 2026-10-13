---
status: active
step: production
next: leiapp.app runs from this PC; next the Fly app, gateway Worker and cloud Supabase
---
# Production (Phase 7)

Every item below costs money or a signature, so OAV starts it.

## Web-only demo release (OAV, 2026-10-13)
- OAV moved the release ahead of the roadmap order: the web app alone, as a demo.
- `main` = a merge commit (`7dada57`) whose tree is exactly `develop`; the old `her.` history is its first parent, tagged `her-final`. No force-push.
- Pages project `lei` is direct-upload, not Git-connected, and `main` is its production branch: deployed by hand with `wrangler pages deploy apps/web/dist --project-name=lei --branch=main`, live at https://lei-3vv.pages.dev.
- Build it with `VITE_GATEWAY_URL= VITE_SUPABASE_URL= VITE_SUPABASE_ANON_KEY= npm run build:web`: `apps/web/.env` holds the local URLs and leaks them into a plain build.
- Without those settings, suggestions, Know Her and sync answer "not available"; the cycle screens work on the device.
- `deploy.yml` is manual only (`workflow_dispatch`) until the secrets exist; a push to `main` made it a red run. Put `push: [main]` back with the secrets.
- Until Fly and cloud Supabase (OAV, 2026-10-13): leiapp.app talks to this PC like the preview: `PREVIEW_BRANCH=main PREVIEW_ORIGIN=https://leiapp.app node scripts/preview.mjs`. The gateway allows one origin, so the preview URL has no API meanwhile. No `--trace` on the public domain, except while OAV reviews by hand (OAV, 2026-10-13; `docs/plans/evals.md`).

`fly auth whoami` works on this machine. `docs/runbooks.md` holds secrets, rotation and rollback.

## To do
- [ ] Create: Fly app in `ams` (vs `fra`: assumed `ams`), Pages project, Worker, Resend EU account. Domain: `leiapp.app` (OAV's, on Cloudflare). Pages project `lei` exists (`lei-3vv.pages.dev`). The CSP `connect-src` must then name the gateway's own host (see `_headers`).
- [ ] Cloud Supabase: `supabase db dump` first, then `supabase db push` for `0002`.
- [ ] Paste the two OTP templates from `supabase/templates/` into the cloud project's Auth settings.
- [ ] Turn on manual linking and add the Google provider with a real OAuth client (runbooks § 4).
- [ ] Wire deploy secrets; `deploy.yml` fires on `main` only. First real CI run on GitHub.
- [ ] Spend caps: daily caps (anon 30 for the demo, was 8; account 30; global 1,500) and the Anthropic Console cap. The anonymous cap is decided with `docs/plans/marketing.md`.
- [ ] Decide where privacy and terms are published, then wire their two Settings links.
- [ ] Security: GitHub Dependabot reports 30 alerts on `main` (0 critical, 10 high, 14 moderate, 6 low) after the 2026-10-13 updates and the vitest 5 move (was 43). Triage before real users.
- [ ] A second phone with a Google-linked account needs `signInWithOAuth` (`ponytail:` marker in `account.ts`).
- [x] The `her.` quarry on `main`: kept in history under the release merge, tagged `her-final` (OAV, 2026-10-13).
