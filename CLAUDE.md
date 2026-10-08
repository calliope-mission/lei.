# CLAUDE.md — `lei.`

An intimate companion app for men in committed relationships. It reads his
partner's menstrual cycle and turns it into warm, specific, funny suggestions
for showing up well. He is the user. She is the beneficiary — and the reason
anyone else will ever install it. Formerly `her.`; renamed 2026-08-28.

## The rule that outranks everything

**She will read this over his shoulder.** Every screen, every string, every
asset is written knowing that. If a surface could be described as *tracking
her*, it is wrong regardless of how well it works or how good it looks.

Notes *for him* — never a log *of her*.

## Voice

Voice is not styling in this product. It is the product. The narrator *is*
lei: a woman in her fifties with a bartender's posture, who speaks from her own
experience and never for women.

- Source of truth at runtime: `apps/backend/src/lei/voice/{es,en,it}.py`.
  Every AI system prompt composes its language's `VOICE`. Never write tone
  language into an individual prompt.
- The reasoning behind it: `docs/spec-voice.md`.
- Intimacy and sex constraints: `docs/spec-intimacy.md`.
- What may be learned and stored about her: `docs/spec-personalization.md`.
  Personalised context is always attributed to him, never asserted as fact.
- Three languages, each written natively, never translated. A key that exists
  in one `packages/content/<lang>` exists in all three.
- Never write a user-facing string without reading its language's `voice` first.
- Everything authored or generated passes `apps/backend/src/lei/lint`.

These rules are stated once, in those files. Do not restate them here — a
duplicated rule is a rule that will diverge.

## Brand

`docs/brand.md`, derived from `assets/Lei - Brand Guide.dc.html`, which wins
on any visual question — the cycle dial on Today included. Ink ground, ember
and gold, Instrument Serif italic for what she is feeling. Design tokens are
the only source of colour and type values; `apps/web/src/styles/tokens.css` is
the only file that may hold a hex literal. Anywhere else it is a bug.

## Standing constraints

- Not a period tracker for women. The user is her partner.
- Not a medical tool. The fertility ban is absolute: no fertility window, no
  conception advice, no pregnancy prediction, no "best day to try", no
  chance-of-conceiving figure — in the corpus, the UI, the goldens or a model
  output. The four phase names may be shown as labels.
- Not gamified. No streaks, badges, counters, progress of her. The ring is a
  dial and a loader; it never measures her.
- The frame is always *understand her better*, never *get her to do X*.
- Instant-try survives to production: an anonymous Supabase session on first
  open, no signup screen, value before he has an account.
- The app must be able to say it does not know. When the anchor is too old to
  extrapolate from, it says so plainly instead of rendering a confident day.
- Her data is end-to-end encrypted: one client-encrypted blob, the server holds
  ciphertext and never a key, the backend sees plaintext for one request and
  never stores or logs it.

## AI functions

Four: `tip`, `chat`, `extract`, `portrait`. The pattern is fixed: cached voice
system block → volatile user block → structured JSON output → one job per
call. Anything regeneratable receives its own prior outputs and is told to
change angle, sense or scale. Routing lives in `docs/architecture.md`; a fifth
breaks the build.

## Safety floor

Some input must never reach the character. `apps/backend/src/lei/floor` screens
his raw text — all three language rule sets, on every input — before any model
call, and answers self-harm, violence, coercion and medical red flags with fixed
plain strings in the UI language. It is the one place the voice is switched
off, and it is not optional.

## Docs map

| File | Owns |
|---|---|
| `CLAUDE.md` | Pointers and standing constraints. Nothing else. |
| `docs/brand.md` | Name, palette, type, the ring, tokens, assets. |
| `docs/spec-voice.md` | Character, register, floor, per-language rules, chat rules. |
| `docs/spec-intimacy.md` | What may be said about sex. Rules 1–7. |
| `docs/spec-personalization.md` | What the app may learn, store, sync and say back. |
| `docs/architecture.md` | Boundaries, data flow, the AI call shape, E2EE, hosting. |
| `docs/threat-model.md` | Threats and the control that answers each. |
| `docs/runbooks.md` | Secrets by home, rotation, rollback per target, the first deploy. |
| `docs/compliance/` | GDPR and AI Act pack (Phase 6). `docs/legal/` archives the DPAs. |
| `product-status.md` | Decision log. Append, never rewrite. |

Rules in those files are enforced by `tests/boundaries.test.ts` and the pytest
gates wherever a test can express them. A rule with a test is a rule; a rule
with only prose is a preference. When you add a constraint, add the test that
fails without it.

## The rebuild

This is branch `develop` (named `rebuild` until 2026-10-08), an orphan started
2026-08-28 from an empty tree. Work is pushed to `develop`, the default branch on
GitHub (`OscarArroyoVega/lei`, private); releases go to `main`, the production
branch, and only a push to `main` deploys. Until the first release, `main` still
holds the old `her.` code and is the quarry, checked out read-only at
`../LEI-main` as a worktree: port the assets `product-status.md` names by hand,
never merge, never import from it. Nothing on `main` is authoritative here. What
happens to the quarry at the first release is still to be decided.

## Handoff file (read by the project tracker)

Read `handoff.md` once, at the start of a session, before the first plan or code change. Do not
re-read it later in the same session — the conversation is the fresher source. Re-read only after
a `/clear`, a `/compact`, or if I say the repo moved outside this session. If it conflicts with
the repo, trust the repo and say so.
