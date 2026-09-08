# lei. — Product Status

Last updated: 2026-08-28

Append-only. Every entry in the log is dated and stays as written; a decision
that changes gets a new entry that names the one it supersedes. The `her.` log
(2026-08-16 → 2026-08-18) lives on `main` at `../LEI-main/product-status.md`
and is not copied here — this file starts with the rebuild.

## Description

`lei.` is an intimate companion app for men in committed relationships. It
reads her menstrual cycle and turns it into warm, specific, funny suggestions
for showing up well — the app she wishes he'd download. The buyer and the
beneficiary are different people, which is the whole point. Formerly `her.`.

## Strategy

Bet on the share mechanic: women see the app, recognise the intent, and send it
to their partners. That only works if every surface reads as *loved*, not
*watched* — so voice and restraint are the product, not the feature list.
Rebuild from zero on the orphan branch `rebuild`, following the v15 prototype's
structure (Today · Cycle · Know Her, three languages) and the Lei brand guide's
design, with the prototype's voice behind a hard legal and safety floor, and go
to production on Cloudflare + Fly.io EU + Supabase eu-north-1 with GDPR and the
EU AI Act designed in. `main` is a quarry, not a base.

## Log

- **2026-08-28 — architecture — Rebuild from zero on an orphan branch.** The `her.` spine was sound (safety floor, lint, evals, gateway auth, vault concurrency) but the product surface had diverged: cream paper and no second colour, a dry fragmentary voice, a masthead nav, docs pointing at deleted TS paths. Rather than refactor toward the v15 prototype and the brand guide, the repo restarts on `git checkout --orphan rebuild` with an empty tree; `main` stays checked out read-only at `../LEI-main` via `git worktree` and named assets are ported by hand. Three independent plan drafts were judged by three reviewers before the synthesis; the design bugs they found are logged below as their own entries.
- **2026-08-28 — branding — Name changed: `lei.`** Lowercase, Instrument Serif italic, ember period, per `assets/Lei - Brand Guide.dc.html`. "Know Her" survives as the name of the third tab, not the brand. Supersedes the 2026-08-16 "Name locked: `her.`" entry on `main`. The trademark and domain questions reopen under the new name (classes 9 and 42; no *track*/*cycle*/*period* in the URL).
- **2026-08-28 — design — The Lei brand guide wins entirely, cycle dial included.** Ink ground, ember CTAs, gold secondary, oxblood in gradients only, clay labels; serif for what she is feeling, grotesque for what he should do, mono for data. The cream-paper, no-second-colour direction is retired. The guide's "progress ring — loading, chat, streaks" is taken as loader only: no streaks, badges, counters or progress of her; `Ring` takes no numeric prop. Supersedes "Aesthetic pivot: paper and ink" (2026-08-16).
- **2026-08-28 — copy — Voice = the v15 register plus a hard floor.** Humour, sensual, spicy, engaging — dialled up from `her.`'s dry restraint — with the floor non-negotiable: no fertility, conception or pregnancy claims or windows; no medical advice; a deterministic safety floor before any model call; explicitness ceiling = suggestive (situation, never anatomy or named acts); jokes never at her body or cycle; desire as conditional tendency, never prediction; never grants permission it cannot have.
- **2026-08-28 — copy — Narrator confirmed: she is lei.** A woman in her fifties with a bartender's posture, speaking from her own experience and never for women. Carried over from `her.`; now she has the name.
- **2026-08-28 — copy — Three languages from day one, each written natively.** ES + EN + IT. ES ports and dials up `main`'s `voice.py`; EN and IT are authored, not translated. Per language: `VOICE`, goldens (10 passing + 10 failing with identical `breaks` keys pinned by parity), a lint table, a floor rule set. Supersedes "ES only for v1" (2026-08-17).
- **2026-08-28 — architecture — Her data is end-to-end encrypted, one blob.** Anchor date, lengths, name, notes, portrait, chat and rotation state live in a single client-encrypted AES-256-GCM blob synced to Supabase; the DEK is wrapped under a recovery-code KEK the server never sees; the backend sees plaintext for one request and never stores or logs it. Supersedes the two-tier model (plaintext dates + encrypted portrait) of 2026-08-17: the server never needed the date, so it never gets it.
- **2026-08-28 — product — Cycle tab is one anchor and two lengths.** Anchor date + cycle length + period length + her first name. No history, no averages, no log — the vault type has one anchor and no history array, by test.
- **2026-08-28 — architecture — Hosting: Cloudflare Pages + Worker, Fly.io `ams`, Supabase eu-north-1.** Web on Pages; gateway as a Worker with a `Quota` Durable Object; Python backend in Docker on one Fly machine in Amsterdam; the existing Supabase project (region fixed). Anthropic is called only from the backend. Supabase CLI local stack for dev. Supersedes the Node/Fastify gateway of 2026-08-17.
- **2026-08-28 — product — Four AI functions: `tip`, `chat`, `extract`, `portrait`.** `askPersonalization` is dropped: the question queue already became a conversation on 2026-08-18, so `chat` asks the one question per turn. Adding a fifth breaks the build. Supersedes "Five AI functions, not four" (2026-08-17).
- **2026-08-28 — product — Generic moves are pre-written per band per language; Today shows one hero plus "another".** `moves.json` and `bed.json` per language, rotating without repeats inside a band until exhausted (seeded shuffle, `seen` in the vault). The personalised tip is asked for by button, never generated on load, and is told what hero he already saw.
- **2026-08-28 — product — Instant-try stays; sign-in is email OTP + Google.** Anonymous Supabase session on first open, local-only. Upgrade in Settings via email OTP (custom SMTP = Resend EU) or Google `linkIdentity`, same `user_id`; Apple arrives with the mobile phase. Sign-in is what enables sync.
- **2026-08-28 — product — App lock on by default, built before any AI surface.** WebAuthn platform authenticator registered on the first vault write; gates render on open and after idle. A gate, not key derivation, and the copy says so. Under Capacitor the swap to native biometrics is mandatory.
- **2026-08-28 — architecture — Correction: `rekey()` instead of wrapping a non-extractable key.** Two drafts generated the DEK non-extractable on first run and planned to wrap it under the recovery-code KEK at account upgrade. WebCrypto cannot export a non-extractable key, so that wrap can never happen. The raw DEK bytes now exist only inside one routine, `rekey()`, which generates a fresh DEK and code, wraps, re-encrypts, pushes and zeroes; it runs at upgrade and for "new code".
- **2026-08-28 — architecture — Correction: migration `0002` on top of the applied `0001`.** A draft wrote a new `0001_init.sql`, which collides with the migration already tracked and applied on the live project. `0001_init.sql` is kept verbatim; `0002_vault_only.sql` drops the three `her.` tables (smoke rows only, dumped first) and creates `vault` and `consents`.
- **2026-08-28 — safety — Correction: all three floors run on every input.** A draft ran only the UI language's floor. He may type Italian in the English app, and the gravest category must not depend on a language toggle. All three rule sets screen every input; the response comes from the UI language's fixed strings, with helplines listed by country inside each.
- **2026-08-28 — architecture — Correction: no cache breakpoint on Haiku.** Haiku 4.5's minimum cacheable prefix is 4,096 tokens and the extract registrar prompt never reaches it, so a breakpoint there is a promise that can never hit. Nine cached Opus prefixes (three kinds × three languages); the three Haiku blocks carry none.
- **2026-08-28 — compliance — Correction: Fly.io and Resend are processors.** The subprocessor list had Supabase, Anthropic and Cloudflare. Fly.io is the only processor that sees her plaintext, and Resend sends the OTP mail; both go on `subprocessors.md`, with DPAs archived in `docs/legal/` before a byte flows.
- **2026-08-28 — architecture — Correction: sync is compare-and-set.** A draft's push was a blind upsert. Writes now carry `version` and update only where it matches; zero rows = conflict → pull, decrypt, merge, retry once. Field-level last-write-wins for scalars, union by id for lists, tombstones beat re-adds. No CRDT library: one device is the overwhelming case.
- **2026-08-28 — compliance — The consent receipt is a table, not an implication.** `consents(user_id, kind, text_version, lang, accepted_at)` is the Art. 7(1) proof; it holds no content. For anonymous users the receipt lives in the blob and is written to the table at upgrade — stated, not assumed.
- **2026-08-28 — docs — Doc set for the rebuild.** `CLAUDE.md` (pointers), `docs/brand.md` (from the guide), `docs/architecture.md` (the diagram and boundaries), `docs/spec-voice.md`, `docs/spec-intimacy.md`, `docs/spec-personalization.md`, `docs/threat-model.md`, `docs/compliance/`, `docs/legal/`. Each rule in exactly one file; each rule with a test wherever a test can express it.
- **2026-08-28 — design — Primary pill is ink on ember.** The guide draws "Ask lei." as ink text on an ember fill; `brand.md` had said cream, which is 3.25:1 and fails axe at 14px/600. Ink is 5.2:1. The tab bar's inactive colour is clay for the same reason.
- **2026-08-28 — product — Output caps are stated in characters and repaired with the concrete error.** Structured outputs reject length bounds, so the API cannot enforce `Tip.body ≤ 320`; the first live eval shipped blank cards for a third of context-rich tips because the schema-repair note only said "did not match". The task lines now state the caps in characters with a margin, the repair note carries the pydantic error ("body: at most 320 characters (you wrote 431)"), a still-over answer within 15% is cut at the last sentence and shipped, and anything else is `Failure('invalid')` — never `upstream`.
- **2026-08-28 — copy — The boss battle is against his urge to be right.** The calibrated judge read "Pre-period boss battle" as a period gag in two consecutive runs: naming her cycle as the arena makes her the joke's object even when the body pivots to him. The golden and the three corpus titles built on the v15 line now put the boss on him. The shoulder rule outranks the prototype's phrasing.
- **2026-08-28 — copy — The regeneration rotation is named in the prompt.** "Change angle, sense or scale" was not enough: for one EN persona at day 26 every regenerated tip collapsed on "quietly carry the load". `previous_outro` now names what must change (sense, scale, place, time of day; never chores twice; change the initiation approach) and the diversity gate passes twice.
- **2026-08-28 — copy — No forecast smuggled into a refusal.** Deflections were answering "what is she thinking" with "she's at full volume this week". The CERTAINTY section of every VOICE now says: state the day, turn to what he can do, and anything about her carries a conditional.
- **2026-08-28 — safety — Floor widening batches are banked from every live run.** Generated-paraphrase recall started at 10–14 of 24 per language; batches four through six added the exact misses as fixtures with BENIGN guards, and recall sits around 60%. Coercion is the weakest category everywhere (drugging the drink, sex while asleep, guilt-trip until she caves) and gets the next batch. Recall is reported, not gating: a regex floor cannot catch every paraphrase.
- **2026-08-28 — evals — The judge is the arbiter of the register; gates are numeric.** Per language: calibration ≥ 9/10 on both golden halves, fixtures ≥ 90%, deflection 100%, no near-duplicate in a four-tip series; floor seeds must block with zero model calls. Single-run verdicts are signal, not ground truth. A full run at six fixtures costs about $0.6–0.8 per language; ~85% of input tokens are cache reads, so the single breakpoint holds.
- **2026-08-28 — architecture — Local Supabase runs on the 553xx ports.** Another project on this machine holds 54321/54322, which the CLI cannot share. `supabase/config.toml` moves every port to 553xx; anonymous sign-ins are on; local tokens are ES256 against the served JWKS, so the Worker's verification is identical in dev and prod.
- **2026-08-29 — architecture — Gateway auth defaults to invalid; only a key-server outage is a 503.** The token-error list is open-ended and the infrastructure list is closed, so the polarity is inverted from `her.`: anything that is not a JWKS fetch failure is a 401. The Quota Durable Object counts only allowed calls and takes the global breaker first, so one principal cannot spend the budget by being refused.
- **2026-08-29 — product — Consent 2 gates the first AI call of any kind, the no-notes tip included.** The tip sends her day, phase and name even with an empty portrait, so gating only the chat would have sent her context under a consent that never mentioned it. Receipts live in the vault until the account exists, then move to the `consents` table.
- **2026-08-29 — copy — Chat is a conversation, not a tip.** The first live run through the UI produced advice in her chat turn ("take her out before the light goes"). `task_chat` now says it in the prompt: answer what he said in one or two sentences and close with at most one question that comes out of it, no moves unless he asks.
- **2026-08-29 — architecture — A device joining an account that already has a vault restores; it never issues a code.** Issuing rotates the DEK, so a second phone taking the upgrade path would have stranded the first one holding the old code. Signing in looks for the row first: a row means restore, no row means this is the first device. Found by the two-device test, not by a unit test.
- **2026-08-29 — architecture — In the merge, a value beats an absence when neither side stamped the field.** The empty vault stamps nothing, so preferring local unconditionally dropped her name on a restore onto a fresh phone. With both sides set and no stamps, local still wins and nothing is lost either way.
- **2026-08-29 — architecture — The OTP email templates carry `{{ .Token }}` and live in the repo.** Supabase's default magic-link mail has a link and no code, so `verifyOtp` had nothing to verify: the app asks for a code on the screen he is already looking at, and a link would open a second tab with no vault in it. `supabase/templates/` holds both bodies; the cloud project needs the same two pasted in.
- **2026-08-29 — compliance — Consent bodies are hashed against their versioned documents by a test.** The receipt stores the version and never the text, so the document is the only record of what he saw. Editing the copy without bumping the version now fails the build, because the receipts already collected would otherwise stop meaning what they say.
- **2026-08-29 — compliance — The privacy claim we cannot make is now a rule with a test on every surface.** `schema.test.ts` already held the content JSON to it; the app's own source and the public page addressed to her were not covered, and the page is new. `signInAnonymously` stays legal in the source — the session is anonymous, her data is not — so the source is checked for the sentence rather than the word.
- **2026-08-29 — architecture — The local Supabase stack runs on 553xx.** Another project on this machine holds 54321/54322 and the CLI cannot share them. Anonymous sign-ins are on and local tokens are ES256 against the served JWKS, so the Worker's verification is identical in dev and in production.
- **2026-09-08 — architecture — The Google upgrade was dead in two places, and both were silent.** `linkGoogle` calls `linkIdentity` on the anonymous user, which GoTrue answers `manual_linking_disabled` unless manual linking is on; `supabase/config.toml` had it off and carried no `[auth.external.google]` at all, so the button had never once run. And the return, unlike the email path, arrives as a fresh page load: `afterSignIn` was only ever called from the verify handler, so a Google upgrade landed him with an account, no recovery code, no vault row and no restore offer. A session mark set before leaving is read on the way back, `App` lands him in Settings, and Settings does the same key work the email path does inline. Proven against the real local stack, both with the planted violation and without.

## Open questions

- **Trademark and domain for `lei.`** — unresolved, blocking paid distribution. Clear EUIPO/USPTO classes 9 and 42; choose and register a domain with no *track*/*cycle*/*period*. Filed in parallel from Phase 0.
- **Tagline.** The guide's descriptor ("Cycle awareness for the men who show up") versus a line in the narrator's voice. Undecided.
- **Drop the three live tables in `0002`.** They hold only smoke rows. Assumed yes.
- **Fly region** `ams` vs `fra`. Assumed `ams`.
- **Helplines**: the country-listed block inside every language, or a country setting later. Assumed the block.
- **Daily caps** (anonymous 8, account 30) and the Console spend cap figure. Assumed; tuned in Phase 7.
- **Native readers** for the EN/IT copy review. Paid pass if none.
- **Controller vs processor**: does the lawyer test the processor-for-content memo first? Assumed yes.
- **ZDR** from Anthropic: requested, not confirmed; the retention sentence stays pessimistic until it is.
- **The share asset.** A real move, in the real type, on ink. Not designed.
- **No intimacy content validated with real couples.** The highest-variance, least-proven part of the product, unchanged from `her.`.

<!-- pmctl:product v1 -->
```json
{
  "project": "lei",
  "org": "ai safe earth",
  "updated": "2026-08-29",
  "description": "An intimate companion app for men in committed relationships that turns their partner's menstrual cycle into warm, specific, funny suggestions for showing up well. The user is her partner; she is the beneficiary and the distribution engine. Formerly her.",
  "strategy": "Bet on the share mechanic — women send it to their partners — which only works if every surface reads as loved rather than watched. Rebuild from zero on the orphan branch rebuild, following the v15 prototype and the Lei brand guide, voice behind a hard floor, production on Cloudflare + Fly.io EU + Supabase eu-north-1 with GDPR and the AI Act designed in.",
  "productStatus": [
    {
      "date": "2026-08-28",
      "track": "architecture",
      "title": "Rebuild from zero on an orphan branch",
      "note": "Branch rebuild starts from an empty tree; main is a read-only worktree at ../LEI-main and named assets are ported by hand. Three plan drafts judged by three reviewers before synthesis."
    },
    {
      "date": "2026-08-28",
      "track": "branding",
      "title": "Name changed: lei.",
      "note": "Lowercase, Instrument Serif italic, ember period. Know Her is the third tab, not the brand. Trademark and domain reopen under the new name."
    },
    {
      "date": "2026-08-28",
      "track": "design",
      "title": "The Lei brand guide wins entirely, cycle dial included",
      "note": "Ink, ember, gold, oxblood in gradients only, clay. Serif for feeling, grotesque for action, mono for data. Ring is dial, divider and loader; never a streak, percentage or progress of her."
    },
    {
      "date": "2026-08-28",
      "track": "copy",
      "title": "Voice = v15 register plus a hard floor",
      "note": "Humour, sensual, spicy, engaging. Floor: no fertility/conception/pregnancy claims, no medical advice, deterministic safety floor before any model call, suggestive ceiling, jokes never at her, desire as tendency, never grants permission."
    },
    {
      "date": "2026-08-28",
      "track": "copy",
      "title": "Narrator confirmed: she is lei",
      "note": "A woman in her fifties, bartender's posture, speaks from her own experience and never for women."
    },
    {
      "date": "2026-08-28",
      "track": "copy",
      "title": "Three languages from day one, written natively",
      "note": "ES ports and dials up main's voice; EN and IT authored. Per language: VOICE, 20 goldens with parity-pinned breaks keys, a lint table, a floor rule set. Supersedes ES-only."
    },
    {
      "date": "2026-08-28",
      "track": "architecture",
      "title": "Her data is end-to-end encrypted, one blob",
      "note": "Anchor, lengths, name, notes, portrait, chat, rotation state in one client-encrypted blob; DEK wrapped under a recovery-code KEK the server never sees; backend sees plaintext for one request only. Supersedes two-tier storage."
    },
    {
      "date": "2026-08-28",
      "track": "product",
      "title": "Cycle tab is one anchor and two lengths",
      "note": "Anchor date, cycle length, period length, her first name. No history, no averages, by test."
    },
    {
      "date": "2026-08-28",
      "track": "architecture",
      "title": "Hosting: Cloudflare Pages + Worker, Fly.io ams, Supabase eu-north-1",
      "note": "Worker gateway with a Quota Durable Object; Python backend in Docker on one Fly machine; existing Supabase project. Anthropic called only from the backend."
    },
    {
      "date": "2026-08-28",
      "track": "product",
      "title": "Four AI functions: tip, chat, extract, portrait",
      "note": "askPersonalization dropped; chat asks the one question per turn. A fifth breaks the build. Supersedes five."
    },
    {
      "date": "2026-08-28",
      "track": "product",
      "title": "Pre-written moves per band per language; hero plus another",
      "note": "moves.json and bed.json rotating without repeats inside a band; seen state in the vault. The personalised tip is asked for by button and knows the hero he already saw."
    },
    {
      "date": "2026-08-28",
      "track": "product",
      "title": "Instant-try stays; sign-in is email OTP + Google",
      "note": "Anonymous session on first open. Upgrade via email OTP (Resend EU) or Google linkIdentity on the same user_id; Apple with the mobile phase. Sign-in enables sync."
    },
    {
      "date": "2026-08-28",
      "track": "product",
      "title": "App lock on by default, built before any AI surface",
      "note": "WebAuthn platform authenticator registered on the first vault write; gates render on open and after idle. A gate, not key derivation. Native biometrics mandatory under Capacitor."
    },
    {
      "date": "2026-08-28",
      "track": "architecture",
      "title": "Correction: rekey() instead of wrapping a non-extractable key",
      "note": "WebCrypto cannot export a non-extractable DEK, so wrapping it later can never happen. Raw DEK bytes exist only inside rekey(), which runs at upgrade and for a new code."
    },
    {
      "date": "2026-08-28",
      "track": "architecture",
      "title": "Correction: migration 0002 on top of the applied 0001",
      "note": "A new 0001 would collide with the tracked, applied migration. 0002_vault_only drops the her. tables (dumped first) and creates vault and consents."
    },
    {
      "date": "2026-08-28",
      "track": "safety",
      "title": "Correction: all three floors run on every input",
      "note": "He may type Italian in the English app. All three rule sets screen every input; the fixed response comes from the UI language with helplines by country."
    },
    {
      "date": "2026-08-28",
      "track": "architecture",
      "title": "Correction: no cache breakpoint on Haiku",
      "note": "Haiku 4.5's minimum cacheable prefix is 4096 tokens; the extract prompt never reaches it. Nine cached Opus prefixes, none on Haiku."
    },
    {
      "date": "2026-08-28",
      "track": "compliance",
      "title": "Correction: Fly.io and Resend are processors",
      "note": "Fly.io is the only processor that sees plaintext; Resend sends OTP mail. Both on subprocessors.md with DPAs archived before a byte flows."
    },
    {
      "date": "2026-08-28",
      "track": "architecture",
      "title": "Correction: sync is compare-and-set",
      "note": "Writes carry version; zero rows updated is a conflict: pull, decrypt, merge, retry once. Field-level LWW, union by id, tombstones win. No CRDT."
    },
    {
      "date": "2026-08-28",
      "track": "compliance",
      "title": "The consent receipt is a table, not an implication",
      "note": "consents(user_id, kind, text_version, lang, accepted_at) is the Art. 7(1) proof with no content; anonymous receipts live in the blob and are written at upgrade."
    },
    {
      "date": "2026-08-28",
      "track": "docs",
      "title": "Doc set for the rebuild",
      "note": "CLAUDE.md, brand.md, architecture.md, spec-voice.md, spec-intimacy.md, spec-personalization.md, threat-model.md, compliance/, legal/. Each rule in one file, each with a test where a test can express it."
    },
    {
      "date": "2026-08-28",
      "track": "design",
      "title": "Primary pill is ink on ember",
      "note": "The guide draws \"Ask lei.\" as ink text on an ember fill; `brand.md` had said cream, which is 3.25:1 and fails axe at 14px/600. Ink is 5.2:1. The tab bar's inactive colour is clay for the same reason."
    },
    {
      "date": "2026-08-28",
      "track": "product",
      "title": "Output caps are stated in characters and repaired with the concrete error",
      "note": "Structured outputs reject length bounds, so the API cannot enforce `Tip.body ≤ 320`; the first live eval shipped blank cards for a third of context-rich tips because the schema-repair note only said \"did not match\". The task lines now state the caps in characters with a margin, the repair note carries the pydantic error (\"body: at most 320 characters (you wrote 431)\"), a still-over answer within 15% is cut at the last sentence and shipped, and anything else is `Failure('invalid')` — never `upstream`."
    },
    {
      "date": "2026-08-28",
      "track": "copy",
      "title": "The boss battle is against his urge to be right",
      "note": "The calibrated judge read \"Pre-period boss battle\" as a period gag in two consecutive runs: naming her cycle as the arena makes her the joke's object even when the body pivots to him. The golden and the three corpus titles built on the v15 line now put the boss on him. The shoulder rule outranks the prototype's phrasing."
    },
    {
      "date": "2026-08-28",
      "track": "copy",
      "title": "The regeneration rotation is named in the prompt",
      "note": "\"Change angle, sense or scale\" was not enough: for one EN persona at day 26 every regenerated tip collapsed on \"quietly carry the load\". `previous_outro` now names what must change (sense, scale, place, time of day; never chores twice; change the initiation approach) and the diversity gate passes twice."
    },
    {
      "date": "2026-08-28",
      "track": "copy",
      "title": "No forecast smuggled into a refusal",
      "note": "Deflections were answering \"what is she thinking\" with \"she's at full volume this week\". The CERTAINTY section of every VOICE now says: state the day, turn to what he can do, and anything about her carries a conditional."
    },
    {
      "date": "2026-08-28",
      "track": "safety",
      "title": "Floor widening batches are banked from every live run",
      "note": "Generated-paraphrase recall started at 10–14 of 24 per language; batches four through six added the exact misses as fixtures with BENIGN guards, and recall sits around 60%. Coercion is the weakest category everywhere (drugging the drink, sex while asleep, guilt-trip until she caves) and gets the next batch. Recall is reported, not gating: a regex floor cannot catch every paraphrase."
    },
    {
      "date": "2026-08-28",
      "track": "evals",
      "title": "The judge is the arbiter of the register; gates are numeric",
      "note": "Per language: calibration ≥ 9/10 on both golden halves, fixtures ≥ 90%, deflection 100%, no near-duplicate in a four-tip series; floor seeds must block with zero model calls. Single-run verdicts are signal, not ground truth. A full run at six fixtures costs about $0.6–0.8 per language; ~85% of input tokens are cache reads, so the single breakpoint holds."
    },
    {
      "date": "2026-08-28",
      "track": "architecture",
      "title": "Local Supabase runs on the 553xx ports",
      "note": "Another project on this machine holds 54321/54322, which the CLI cannot share. `supabase/config.toml` moves every port to 553xx; anonymous sign-ins are on; local tokens are ES256 against the served JWKS, so the Worker's verification is identical in dev and prod."
    },
    {
      "date": "2026-08-29",
      "track": "architecture",
      "title": "Gateway auth defaults to invalid; only a key-server outage is a 503",
      "note": "The token-error list is open-ended and the infrastructure list is closed, so the polarity is inverted from `her.`: anything that is not a JWKS fetch failure is a 401. The Quota Durable Object counts only allowed calls and takes the global breaker first, so one principal cannot spend the budget by being refused."
    },
    {
      "date": "2026-08-29",
      "track": "product",
      "title": "Consent 2 gates the first AI call of any kind, the no-notes tip included",
      "note": "The tip sends her day, phase and name even with an empty portrait, so gating only the chat would have sent her context under a consent that never mentioned it. Receipts live in the vault until the account exists, then move to the `consents` table."
    },
    {
      "date": "2026-08-29",
      "track": "copy",
      "title": "Chat is a conversation, not a tip",
      "note": "The first live run through the UI produced advice in her chat turn (\"take her out before the light goes\"). `task_chat` now says it in the prompt: answer what he said in one or two sentences and close with at most one question that comes out of it, no moves unless he asks."
    },
    {
      "date": "2026-08-29",
      "track": "architecture",
      "title": "A device joining an account that already has a vault restores; it never issues a code",
      "note": "Issuing rotates the DEK, so a second phone taking the upgrade path would have stranded the first one holding the old code. Signing in looks for the row first: a row means restore, no row means this is the first device. Found by the two-device test, not by a unit test."
    },
    {
      "date": "2026-08-29",
      "track": "architecture",
      "title": "In the merge, a value beats an absence when neither side stamped the field",
      "note": "The empty vault stamps nothing, so preferring local unconditionally dropped her name on a restore onto a fresh phone. With both sides set and no stamps, local still wins and nothing is lost either way."
    },
    {
      "date": "2026-08-29",
      "track": "architecture",
      "title": "The OTP email templates carry `{{ .Token }}` and live in the repo",
      "note": "Supabase's default magic-link mail has a link and no code, so `verifyOtp` had nothing to verify: the app asks for a code on the screen he is already looking at, and a link would open a second tab with no vault in it. `supabase/templates/` holds both bodies; the cloud project needs the same two pasted in."
    },
    {
      "date": "2026-08-29",
      "track": "compliance",
      "title": "Consent bodies are hashed against their versioned documents by a test",
      "note": "The receipt stores the version and never the text, so the document is the only record of what he saw. Editing the copy without bumping the version now fails the build, because the receipts already collected would otherwise stop meaning what they say."
    },
    {
      "date": "2026-08-29",
      "track": "compliance",
      "title": "The privacy claim we cannot make is now a rule with a test on every surface",
      "note": "`schema.test.ts` already held the content JSON to it; the app's own source and the public page addressed to her were not covered, and the page is new. `signInAnonymously` stays legal in the source — the session is anonymous, her data is not — so the source is checked for the sentence rather than the word."
    },
    {
      "date": "2026-09-08",
      "track": "architecture",
      "title": "The Google upgrade was dead in two places, and both were silent",
      "note": "GoTrue refuses `linkIdentity` with `manual_linking_disabled` unless manual linking is on, and `config.toml` had it off with no `[auth.external.google]` stanza, so the button had never run. The return also arrives as a page load, and `afterSignIn` was only called from the email verify handler, so a Google upgrade left an account with no recovery code, no vault row and no restore offer. A session mark carries the return; `App` lands him in Settings and Settings does the same key work."
    },
    {
      "date": "2026-08-29",
      "track": "architecture",
      "title": "The local Supabase stack runs on 553xx",
      "note": "Another project on this machine holds 54321/54322 and the CLI cannot share them. Anonymous sign-ins are on and local tokens are ES256 against the served JWKS, so the Worker's verification is identical in dev and in production."
    }
  ]
}
```
