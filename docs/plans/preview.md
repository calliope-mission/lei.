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
- The named tunnel `lei-preview` exposes the gateway (:8787) as `preview-api.leiapp.app` and Supabase (:55321) as `preview-auth.leiapp.app`. Fixed hosts; the script still rebuilds and redeploys so code changes reach the preview.
- The gateway still verifies JWTs against `127.0.0.1:55321`: the local GoTrue issuer is its `external_url`, not the host the browser used.
- CSP: the script adds the two tunnel hosts to `connect-src` in `dist/_headers` only. `public/_headers` does not change.
- The gateway's `ALLOWED_ORIGIN` is set with `--var` to the Pages preview origin.

## To do
- [x] Install `cloudflared` (binary in `~/bin`, winget absent).
- [x] `scripts/preview.mjs`.
- [x] OAV: `npx wrangler login`.
- [x] Pages project `lei` (production branch `main`): `lei-3vv.pages.dev`. Preview: `https://preview.lei-3vv.pages.dev`.
- [x] First deploy. `scripts/smoke.py` through both tunnels: all checks pass. CORS: Pages origin 204, other origins 403. Page loads with no console errors.
- [x] Script switched to the named tunnel (`scripts/preview-tunnel.yml`): gateway `preview-api.leiapp.app`, Supabase `preview-auth.leiapp.app`.
- [x] OAV: `cloudflared tunnel login`, authorized `leiapp.app`. Cert and tunnel credentials live in `~/.cloudflared`, never in the repo.
- [x] Tunnel `lei-preview` created, both hosts routed. Smoke passes on the fixed hosts; CORS 204/403 as before.
- [ ] First run, open the URL on a phone off Wi-Fi: anonymous session, one tip, one chat turn.

## Decisions
- 2026-10-09: OAV owns `leiapp.app` on Cloudflare; it is for the production branch. A named tunnel on a subdomain of it would give the preview fixed URLs (no rebuild per start); not done yet.
- 2026-10-08: quick tunnels over a named tunnel: a named one needs a domain on Cloudflare, and the domain is still a compliance item.
- 2026-10-09: switched from quick tunnels to the named tunnel on `leiapp.app` (fixed URLs).
- 2026-10-09: the `leiapp.app` zone's Browser Integrity Check returns 1010 to Python's default user agent. Browsers pass. Run `smoke.py` against the preview with a browser-like User-Agent (install a urllib opener); do not weaken the zone setting.
