# CLAUDE.md — `her.`

An intimate companion app for men in committed relationships. It reads his
partner's menstrual cycle and turns it into warm, specific suggestions for
showing up well. He is the user. She is the beneficiary — and the reason
anyone else will ever install it.

## The rule that outranks everything

**She will read this over his shoulder.** Every screen, every string, every
asset is written knowing that. If a surface could be described as *tracking
her*, it is wrong regardless of how well it works or how good it looks.

Notes *for him* — never a log *of her*.

## Voice

Voice is not styling in this product. It is the product.

- Source of truth at runtime: `src/ai/voice.ts`. Every AI system prompt
  composes it. Never write tone language into an individual prompt.
- The reasoning behind it: `docs/spec-voice.md`.
- Intimacy and sex constraints: `docs/spec-intimacy-content-rules.md`.
- What may be learned and stored about her: `docs/spec-personalization.md`.
  Personalized context is always attributed to him, never asserted as fact.
- Never write a user-facing string without reading `voice.ts` first.
- Run `lintVoice()` on anything generated.

These rules are stated once, in those files. Do not restate them here — a
duplicated rule is a rule that will diverge.

## Brand

`docs/brand.md`. Cream paper, black ink, letterpress serif, no second colour.
Design tokens are the only source of colour and type values; a hex literal in
a component is a bug.

## Standing constraints

- Not a period tracker for women. The user is her partner.
- Not a medical tool. No fertility windows, no pregnancy prediction, no
  conception advice. The four phase names may be shown as labels — amended
  2026-08-17, logged in `product-status.md` — but never paired with a fertility
  claim, a chance-of-conceiving figure, or a "best day to try".
- Not gamified. No streaks, badges, counters, progress rings.
- The frame is always *understand her better*, never *get her to do X*.
- Instant-try survives to production: an anonymous session on first open, no
  signup screen, value reachable before he has an account. Amended 2026-08-17
  from "localStorage-first" — the store is a Supabase anonymous session, because
  a real `user_id` is what makes rate limits and row-level security possible
  without asking him for anything.
- The app must be able to say it does not know. When the cycle anchor is too old
  to extrapolate from, it says so plainly instead of rendering a confident day.

## AI functions

Five. The pattern is fixed: warm system prompt → specific user prompt →
JSON-only output → one job per call. Anything regeneratable receives its own
prior outputs and is told to change angle, sense or scale. The list and the
model routing live in `docs/architecture.md`; adding a sixth breaks the build.

## Safety floor

Some input must never reach the character. `packages/core/src/safety` screens his
raw text before any model call and answers medical red flags, self-harm, coercion
and violence with fixed plain strings. It is the one place the voice is switched
off, and it is not optional.

## Docs map

| File | Owns |
|---|---|
| `CLAUDE.md` | Pointers and standing constraints. Nothing else. |
| `docs/brand.md` | Name, tagline, materiality, tokens, assets. |
| `docs/spec-voice.md` | Character, register, banned constructions, chat rules. |
| `docs/spec-intimacy-content-rules.md` | What may be said about sex. |
| `docs/spec-personalization.md` | What the app may learn, store and say back. |
| `docs/architecture.md` | Boundaries, data flow, the AI call shape, storage tiers. |
| `product-status.md` | Decision log. Append, never rewrite. |

Rules in those files are enforced by `tests/boundaries.test.ts` wherever a test
can express them. A rule with a test is a rule; a rule with only prose is a
preference. When you add a constraint, add the test that fails without it.

## Handoff file (read by the project tracker)

One handoff per repository: `handoff.md` at the root. Never start a second one. When work happens inside a plan folder (`docs/refactor/`), keep writing to the root handoff and list the folder under "plans" so the paths stay findable.

Update it at the end of every working session: write it however you like for humans, then append this machine block as the last thing in the file, replacing the previous one.

<!-- pmctl:handoff v1 -->
```json
{
  "project": "HER.",
  "org": "oav",
  "status": "amber",
  "updated": "2026-08-15",
  "deadline": "2026-09-30",
  "people": ["ana", "dro"],
  "plans": [
    { "name": "refactor", "path": "docs/refactor/", "status": "active" },
    { "name": "billing", "path": "docs/billing/", "status": "done" }
  ],
  "phases": [
    { "name": "Build", "status": "active", "start": "2026-06-11", "end": null, "plan": "refactor",
      "decisions": [{ "date": "2026-07-02", "text": "Postgres over Mongo, reporting needs joins" }] }
  ],
  "blockers": [{ "text": "Waiting on the provider API key", "severity": "high", "owner": "dro", "since": "2026-08-01" }],
  "nextSteps": [{ "title": "Wire auth to the new schema", "est": 3, "owner": "ana", "phase": "Build", "plan": "refactor" }],
  "sessions": [{ "date": "2026-08-12", "model": "opus-5", "credits": 40, "person": "dro", "hours": 2.5 }]
}
```

Rules: "plans" only points at folders; the work itself stays in phases, blockers, nextSteps and sessions, each tagged with "plan" when it belongs to one. ISO dates, null when unknown. status green|amber|red. phase status done|active|planned. severity critical|high|medium|low. est in working days. One sessions entry per working session. Append decisions and sessions, never rewrite past ones. Commit the handoff on whatever branch you are working in. No emoji.
