---
status: todo
step: production
next: OAV creates the Fly app (ams), Cloudflare Pages project and Worker, and a Resend account
---
# Production (Phase 7)

Nothing is deployed. Every item below costs money or a signature, so OAV starts it.
`fly auth whoami` works on this machine. `docs/runbooks.md` holds secrets, rotation and rollback.

## To do
- [ ] Create: Fly app in `ams` (vs `fra`: assumed `ams`), Pages project, Worker, Resend EU account. Domain: `leiapp.app` (OAV's, on Cloudflare). Pages project `lei` exists (`lei-3vv.pages.dev`). The CSP `connect-src` must then name the gateway's own host (see `_headers`).
- [ ] Cloud Supabase: `supabase db dump` first, then `supabase db push` for `0002`.
- [ ] Paste the two OTP templates from `supabase/templates/` into the cloud project's Auth settings.
- [ ] Turn on manual linking and add the Google provider with a real OAuth client (runbooks § 4).
- [ ] Wire deploy secrets; `deploy.yml` fires on `main` only. First real CI run on GitHub.
- [ ] Spend caps: daily caps (anon 8, account 30, global 1,500) and the Anthropic Console cap.
- [ ] Decide where privacy and terms are published, then wire their two Settings links.
- [ ] A second phone with a Google-linked account needs `signInWithOAuth` (`ponytail:` marker in `account.ts`).
- [ ] Decide what happens to the `her.` quarry on `main` at the first release.
