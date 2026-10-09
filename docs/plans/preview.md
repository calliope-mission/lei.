---
status: active
step: preview
next: OAV opens https://preview.lei-3vv.pages.dev on a phone off Wi-Fi: set a date, one tip, one chat turn
---
# Preview: Pages frontend, backend on this PC

A public URL for me and close testers. Not production: no real partner's data.

## Shape
- Web: `wrangler pages deploy` of a local build, branch `preview`, from `develop`. `deploy.yml` (main only) is untouched.
- Gateway (`wrangler dev`), backend and local Supabase run on this PC.
- Two Cloudflare quick tunnels (`*.trycloudflare.com`, no account, no domain) expose the gateway (:8787) and Supabase (:55321).
- Quick-tunnel URLs change on every start, so `scripts/preview.mjs` rebuilds and redeploys the web each time. The Pages URL stays the same.
- The gateway still verifies JWTs against `127.0.0.1:55321`: the local GoTrue issuer is its `external_url`, not the host the browser used.
- CSP: the script adds the two tunnel hosts to `connect-src` in `dist/_headers` only. `public/_headers` does not change.
- The gateway's `ALLOWED_ORIGIN` is set with `--var` to the Pages preview origin.

## To do
- [x] Install `cloudflared` (binary in `~/bin`, winget absent).
- [x] `scripts/preview.mjs`.
- [x] OAV: `npx wrangler login`.
- [x] Pages project `lei` (production branch `main`): `lei-3vv.pages.dev`. Preview: `https://preview.lei-3vv.pages.dev`.
- [x] First deploy. `scripts/smoke.py` through both tunnels: all checks pass. CORS: Pages origin 204, other origins 403. Page loads with no console errors.
- [ ] First run, open the URL on a phone off Wi-Fi: anonymous session, one tip, one chat turn.

## Decisions
- 2026-10-09: OAV owns `leiapp.app` on Cloudflare; it is for the production branch. A named tunnel on a subdomain of it would give the preview fixed URLs (no rebuild per start); not done yet.
- 2026-10-08: quick tunnels over a named tunnel: a named one needs a domain on Cloudflare, and the domain is still a compliance item.
