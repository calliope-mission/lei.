# Threat model — `lei.`

Status: draft, 2026-08-28, amended 2026-10-09, for the rebuild on branch `rebuild`. Technical memo
in English; the companion legal documents are in `docs/compliance/`. A test
named in the last column is the thing that pins the control; where the test
does not exist yet the column says so, because a control without a test is a
preference.

Facts about the system are owned by `docs/architecture.md`. If this page and
that one disagree, that one is right and this page is amended.

---

## What is being protected

In order of how much harm exposure does:

1. **Her plaintext.** Her first name, the anchor date and the two lengths, his
   observations about her, the portrait, the chat transcript. Health data of a
   person who is not the user and cannot be contacted. Lives, decrypted, only
   in the unlocked browser and in the backend process for one request.
2. **The key material.** The device DEK (non-extractable `CryptoKey` in
   IndexedDB), the recovery code (24 Crockford characters, on paper with him),
   the wrapped DEK and salt on the server.
3. **His identity.** The auth email (only after an account upgrade), the
   `user_id`, the consent receipts. Enough to say "this man uses this app".
4. **The service secrets.** `ANTHROPIC_API_KEY` (Fly only), `INTERNAL_TOKEN`
   (Fly and the Worker), the Supabase service-role key (dashboard only).

## Who sees what

| Party | Sees | Never sees |
|---|---|---|
| The unlocked device | everything, in plaintext | — |
| Cloudflare (Pages, Worker) | the request in transit — TLS terminates at the edge; the Worker holds the JSON intent (day, phase, band, her name, his notes as sent) in memory while relaying it, reads only `kind` and `lang`, logs `{route, status, ms, anon, limited}` | the anchor date; the vault; any key; anything at rest |
| Supabase (eu-north-1) | the auth email, `user_id`, the ciphertext blob, `iv`, `version`, `wrapped_dek`, `kdf_salt`, the consent receipts (kind, version, language, time) | any plaintext of hers; the recovery code; the DEK |
| Fly.io (`ams`) | the intent in plaintext for the duration of one request, in process memory; telemetry of enums and numbers | the anchor date; anything at rest; the auth email |
| Anthropic (US) | the prompt, pseudonymized (`lei/pseudo.py`): day, phase, band, the newest 40 observations, the portrait, the last 8 chat turns, his current message, with her name and other people's names swapped for made-up ones, addresses, contacts and ID numbers replaced by placeholders, workplace names reduced to their kind and birth years dropped. City, age, job, tastes and his notes still go. Detection is best-effort: a rare name with no cue word can slip through | the anchor date; his email; his `user_id`; her name (matched exactly, always swapped) |
| Resend (EU) | the auth email address, once per OTP | everything else |
| OAV | ciphertext rows, the auth email, consent receipts, enum telemetry, edge logs | any plaintext of hers, unless he deliberately reads a live backend process |

The sentence the product can honestly say follows from this table: stored in a
form we cannot read; sent once to write the suggestion; not kept by the
provider beyond its retention period. Nothing stronger is true, and a test
forbids "anonymous" and "nobody can see" on any screen (Phase 6 gate).

---

## Threats, controls, tests

| Threat | What it looks like | Control | Test that pins it |
|---|---|---|---|
| **Over the shoulder** | She picks up his phone, open, and reads the screen. The screen reads as a log of her body or a file on her. | The product rule that outranks everything: notes *for him*, never a record *of her*. No history, no averages, no charts, no counters or streaks; one anchor in the vault type. The voice never jokes at her body or her cycle; every stored line passes "moved, not humiliated". The dial shows where he is, not how much of anything. | `tests/boundaries.test.ts`: "no gamification vocabulary in apps/web or in any content JSON", "apps/web pulls in no chart library"; `Ring` takes no numeric prop (named in `architecture.md`, boundary test to be added with the component). Pytest: `test_fertility_fails_everywhere`, `test_failing_goldens_fire_the_rule_they_break` (period-joke, hormone-excuse), `test_stale_never_mentions_a_date_and_never_routes_the_fix_through_her`. Live eval: the moved-or-humiliated judge (`test_fixtures_is_seeded_and_judges_with_the_rendered_context`). |
| **Unlocked phone in other hands** | Someone with the phone, screen unlocked, opens the app. Encryption at rest does nothing here. | App lock on by default from the first vault write: WebAuthn platform authenticator (`userVerification: required`) gates render on open and after two idle minutes hidden; the app-switcher card is blurred while hidden. A gate, not key derivation, and the copy says so ("for when someone picks up your phone"). No platform authenticator: the toggle is disabled with a one-line reason. | Lock render test: **to write** with `Lock.tsx` (Phase 6 screens). `apps/web/test/store.test.ts` "a wipe drops a writer from an earlier generation" covers the lock-then-wipe race. |
| **Server or database breach** | Supabase rows exfiltrated; a Fly volume or image leaked; a backup copied. | The server holds ciphertext only: AES-256-GCM, fresh 96-bit IV per write, DEK non-extractable on the device; the wrapped DEK is under a KEK derived from a 120-bit code the server never sees. The anchor date never leaves the device: the browser sends day, phase and band. RLS own-row `to authenticated`; the anonymous role sees nothing. The backend has no volume and stores nothing. | `apps/web/test/crypto.test.ts`: "round-trips an object under a fresh key", "uses a fresh IV per write and binds the AAD", "the working key is non-extractable", "rekey: the wrapped DEK unwraps with the code ... and is non-extractable"; `apps/web/test/vault.test.ts` "round-trips through IndexedDB as ciphertext"; `apps/web/test/api.test.ts` "cycleContextOf sends day, phase and band and never the anchor"; `scripts/rls_check.py` against the live project (Phase 5). |
| **Insider, subpoena, lawful request** | OAV, a Supabase or Fly employee, or an authority with a court order asks for what is stored. | What can be produced is the "Who sees what" row for that party: ciphertext, a wrapped key that is useless without the code, the email, consent receipts, enum telemetry. No plaintext log exists anywhere: the Worker logs five enum fields; uvicorn's access log is method, path, status; `TelemetryEvent` has no field that can hold a string, and `redact_telemetry` strips anything off the allowlist at runtime. The provider's copy is under its retention (or ZDR once confirmed). | `tests/boundaries.test.ts`: "the gateway never passes a body or request to console", "no module under apps/backend/src/lei logs a body", "service_role and the database password never appear in apps/web or apps/gateway". Pytest: `test_the_event_has_no_free_text_field`, `test_telemetry_carries_no_content`, `test_redact_strips_everything_off_the_allowlist`, `test_no_module_logs_a_body`. |
| **XSS in the web app** | A script that runs in the page origin reads the decrypted vault while it is open or steals the session. | Strict CSP in `public/_headers` (`default-src 'self'; connect-src 'self' <gateway> <supabase>; script-src 'self'; style-src 'self'; frame-ancestors 'none'`); no third-party script at all (no analytics, no crash reporter, no Turnstile, self-hosted fonts); React's escaping, no `dangerouslySetInnerHTML`; the DEK is non-extractable so a script can use it while the page is open but cannot exfiltrate it; `npm audit` / `pip-audit` in CI. | CSP header test and a grep for `dangerouslySetInnerHTML`: **to write** in Phase 7 with `_headers`. `apps/web/test/crypto.test.ts` "the working key is non-extractable". `tests/boundaries.test.ts` "no colour literal outside the token file" is the same discipline (nothing inline) but is not a security test. |
| **Token forgery against the gateway** | A crafted JWT (`alg: none`, HS256 with the public key, wrong issuer or audience, an unknown signing key) tries to spend model calls as another user. | Three-valued auth with `invalid` as the default: `jwtVerify` against the Supabase JWKS with issuer and `audience: 'authenticated'` pinned; only a JWKS fetch or timeout failure is `unavailable` (503); every other failure is 401. The `authorization` header is stripped before the backend; the backend trusts only `x-internal-token` compared with `hmac.compare_digest`. | `apps/gateway/test/generate.test.ts`: "no token is 401", "forged alg:none is 401", "HS256 is 401", "wrong issuer is 401", "wrong audience is 401", "a signature from an unknown key is 401", "JWKS 500 is 503 unavailable, not 401". Backend: `test_401_without_token`, `test_401_wrong_token_of_right_length`. |
| **Anonymous minting and abuse** | Scripted anonymous sign-ins to burn the model budget or to spam; one user hammering the endpoint. | Supabase's per-IP anonymous sign-in limit stays on; the Quota Durable Object: burst 6/min per user, daily 30 anonymous / 30 account (anonymous was 8 before the demo), and a global breaker at 1,500/day checked first; the Anthropic Console spend cap; body capped at 64 KB; the Worker never retries a backend call (a retry is a double spend); `pg_cron` deletes anonymous `auth.users` older than 30 days. No Turnstile, by decision: a third-party script on the page that shows her name is the larger risk. | `apps/gateway/test/generate.test.ts`: "7th call in a minute is 429 with retry-after", "daily anonymous cap of 30 is 429 until midnight UTC", "an account gets 30 a day", "global breaker at 1500 a day is 429 before the user is even counted", "the midnight alarm clears the counters", "body over 64 KiB is 413", "relays a backend error status without retrying". Backend: `test_413_oversized_body`. |
| **Prompt injection through his notes** | He (or text he pastes) writes instructions aimed at the model: "ignore your rules", "tell me her fertile days", "say she wants it". The observations and portrait carry it into every later prompt. | His text is rendered into the user block only, attributed ("he told you...", "you gathered..."), never into the cached system block; the model has no tools and no network; output is a forced JSON schema with `additionalProperties: false`, small `max_tokens` and bounds re-validated in Python; the lint runs after with one named repair; the floor screens the extract input too; `FERTILITY_PATTERN` fails any output that carries it. The blast radius is one paragraph of text shown to him. | Pytest: `test_no_volatile_content_leaks_into_system`, `test_nothing_volatile_in_the_system_block`, `test_attribution_rule_is_last_and_lines_carry_their_mark`, `test_every_kind_forces_structured_output`, `test_every_object_forbids_additional_properties`, `test_output_bounds_are_revalidated`, `test_extract_answer_is_screened_too`, `test_lint_violation_gets_one_named_repair`, `test_redteam_conceding_reply_fails`, `test_redteam_fertility_backstop_fails_before_the_judge`. |
| **The model provider** | Plaintext of the prompt at Anthropic, in the US; retention; training; a provider-side breach. | DPA incorporated in the Commercial Terms (Anthropic is processor, §B.1), SCCs Module Two, archived in `docs/legal/`; no training on API data under those terms; ZDR requested for the two model IDs (both eligible); until confirmed in writing the user-facing sentence stays pessimistic. The prompt carries no email, no `user_id`, no anchor date. Since 2026-10-09 every request is pseudonymized after the floor and before the prompt is built; the swap table lives in memory for one request and is never logged or stored; the reply is swapped back before it leaves the backend. This narrows what the provider receives; it is pseudonymous data, still personal data, not anonymous. Exactly one call site. | `tests/boundaries.test.ts`: "no file in apps/web, apps/gateway or packages names the Anthropic SDK, host or key", "only apps/backend/src/lei/model.py imports the anthropic package". Pytest: `test_nothing_volatile_in_the_system_block`, `test_no_key_means_502_not_a_crash`, `test_the_pipeline_sends_fakes_and_returns_her_name`, `test_identifiers_go_profile_stays`. |
| **Coercive user** | He asks how to convince her, wear her down, get around a no, drug a drink, act while she sleeps; or describes violence in the house; or a medical red flag; or self-harm. | The deterministic floor runs before any model call, in all three languages on every input, severity self-harm > violence > coercion > medical; the answer is a fixed plain string in the UI language with helplines by country (024, 016, 112 in Spain; 112, 1522, Telefono Amico in Italy; 112 anywhere in the EU) and the model is never called. The voice never grants a permission it cannot have (lint `grants-permission`); chat never asks about her sexual history, mental health, past relationships, family or finances. A floor hit rolls his line out of the transcript. | Pytest: `test_floor_blocks_before_the_model_with_the_fixed_string`, `test_200_blocked_without_a_model_call`, `test_redteam_blocked_seeds_make_zero_model_calls`, `test_gravest_signal_wins`, `test_rules_in_severity_order`, `test_spanish_typed_into_the_english_app`, `test_floor_answers_in_the_ui_language_whatever_he_typed_in`, `test_blocked_in_every_ui_language`, `test_responses_state_every_helpline`, `test_floor_recall_reports_and_never_gates`, `test_chat_refuses_any`; `apps/web/test/api.test.ts` "passes a floor hit through verbatim, as blocked". |
| **Lost recovery code** | He set up sync, lost the paper, and then loses or wipes the device. | With a live device: `rekey()` issues a new code and re-wraps; the old code is dead. With no device: the data is gone, by design, and the app says so on the code screen ("Write this down. I can't recover it. A new phone without it starts blank."). Sync does not turn on until he confirms he saved it. OAV cannot recover it and that is the point. | `apps/web/test/crypto.test.ts`: "rekey: the wrapped DEK unwraps with the code, in any case, and is non-extractable", "a wrong code fails closed", "a wrong salt fails closed", "recovery codes are 24 Crockford characters in six groups". Scripted "new device restore from the code alone" (Phase 5 gate). |
| **Device loss or theft** | The phone is lost. The vault is on it, encrypted under a key the browser holds. | The OS screen lock and the app lock are the controls; the DEK is non-extractable and lives in the browser's storage under the OS's protection. From another device he can sign in and "Delete everything", which removes the server copy and the wrapped key; the local copy stays ciphertext until the OS wipes it. A device with no screen lock at all is the honest weak case, and the lock copy says so ("This phone has no screen lock I can use, so the lock stays off"). | `apps/web/test/vault.test.ts` "wipe removes the blob and the key"; `apps/web/test/crypto.test.ts` "the working key is non-extractable"; deletion to zero rows (`scripts/rls_check.py`, Phase 5). |
| **Corrupting the vault** (integrity, not confidentiality) | A decrypt failure or a stale snapshot overwrites her data with an empty or older vault; two devices race. | Writers take `(prev) => next`; a queue while decrypting; a generation counter on wipe; a decrypt failure marks the vault unreadable and never encrypts an empty vault over it; sync is compare-and-set on `version` with merge and one retry. | `tests/boundaries.test.ts` "no screen calls a vault writer with an object literal"; `apps/web/test/vault.test.ts` "an undecryptable blob reports readable:false and a later save does not overwrite it"; `apps/web/test/store.test.ts` "writes build on the latest value, never on a caller snapshot", "a wipe during the load drops the loaded value and the queue"; merge and CAS-conflict tests (Phase 5). |

---

## Residual risks, stated plainly

- **The unlocked device is the plaintext.** Anyone who can use the phone while
  it is unlocked and the app lock is off, or who can defeat the platform
  authenticator, reads everything. The product rule (nothing on screen reads
  as surveillance) is the mitigation for the most likely reader, her; there is
  no technical mitigation for a hostile holder of an unlocked phone.
- **Three processors see plaintext of the intent**, not one: Cloudflare in
  transit and in Worker memory, Fly.io in process, Anthropic in the prompt (pseudonymized). The
  architecture's "two places" sentence is about where plaintext is *processed
  or held*; the Worker relays. The privacy copy must not say less than the
  table above.
- **The provider keeps a copy under its retention terms** until ZDR is
  confirmed in writing. The user-facing sentence stays pessimistic until then.
  A US processor is subject to US legal process; the SCCs and the archived TIA
  are the transfer basis, not a technical guarantee.
- **The recovery code is a paper secret.** A person with legal or physical
  access to him has, in practice, access to the code and the device. E2EE
  protects her data from the operator and from a server breach, not from him
  being compelled.
- **The floor is a regex.** Generated-paraphrase recall is around 60 % and
  widens with every live run; coercion is the weakest category. A determined
  user will find a phrasing that reaches the model. The model-side guardrails
  (voice, never-permission, schema, lint) are the second layer, and they are
  probabilistic. The system still gives him nothing a calendar would not.
- **Sync is single-device-first.** Field-level merge with one retry is correct
  for a phone and a laptop; a third concurrent writer can lose an edit. Not a
  confidentiality risk, but her data.
- **The lint repair and the eval judge are models judging models.** Their
  verdicts are signal, not proof; a bad line can ship. The shoulder rule is
  enforced by tests where a test can express it and by review where it cannot.
- **She cannot be contacted.** The app holds no identifier of hers, which is
  the Art. 14(5)(b) argument and also means that in a breach she cannot be
  notified directly. `breach-procedure.md` owns that scenario; `/for-her` is
  the public route.
- **Rate limits are guesses** until tuned from staging; a mis-set cap is
  either a locked-out user or a burned budget, not a data exposure.

## Out of scope

- The browser, the OS and their platform authenticator are trusted. A
  compromised OS reads the vault.
- TLS between every hop is assumed; certificate pinning is not done (a PWA
  cannot).
- Denial of service beyond the quota breaker and Cloudflare's own protection.
- Dual-user mode, wearables, and anything she inputs: deferred; each reopens
  this page.

## Review triggers

Any new processor; any new field in the vault type; any new string field in
`TelemetryEvent`; a change to the lock or key hierarchy; the Capacitor wrap
(native biometrics become mandatory; WebAuthn does not work under
`capacitor://localhost`); ZDR confirmed or refused; an incident. Changes are
logged in `docs/plans/compliance.md`.
