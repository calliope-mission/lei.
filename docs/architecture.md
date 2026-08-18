# Architecture — `her.`

Status: decided for v1. Owns boundaries, data flow and the AI call shape.
Nothing here restates a rule that lives in another doc.

Every rule on this page has a test. `tests/boundaries.test.ts` is the enforcing
copy; this is the explanation. If the two ever disagree, the test is right.

---

## Shape

```
apps/web            Vite + React + TS, installable PWA
  supabase-js       anon session → Google → passkey (the app lock)
  WebCrypto         DEK: AES-256-GCM, non-extractable, IndexedDB
                    tier-2 encrypted before any network call
  talks ONLY to the gateway

apps/gateway        Node + Fastify, EU region — the public edge
  verifies Supabase JWT via JWKS          auth.ts
  per-principal bucket + global breaker   rateLimit.ts
  CORS for the browser (UX, not security)
  proxies the typed intent inward         backend.ts

apps/backend        Python + FastAPI — private, never internet-reachable
  loopback/private bind + shared-secret header from the gateway
  voice, goldens, lint                    voice.py, goldens.py, voice_lint.py
  the deterministic input-side floor      safety_floor.py
  prompt assembly (the five functions)    prompts.py
  safety floor → prompt → call → lint     pipeline.py
  the only place that calls Anthropic     model.py
  pydantic contracts + telemetry guard    schemas.py
  the provider key lives here and nowhere else

packages/core       pure TS — no DOM, no network, no clock, no env
  cycle/            day, phase, anchoring, staleness (client-side, offline)
  schemas/          zod request/response types for the web client
  content/          static Spanish copy (full phase copy; nombre/linea
                    mirrored in backend content.py, parity pinned by pytest)

Supabase (eu-north-1)
  cycles          tier 1 — dates, plaintext, RLS
  vault_blobs     tier 2 — ciphertext, RLS, opaque to us
  usage_counters  quota
  no pgvector, ever
```

## Why `packages/core` exists

`spec-voice.md` says voice ships in the bundle, not in a server-side prompt
store. `her-plan.md` said prompts live on the server. Both concerns are real: the
voice must be versioned code, and the client must not be able to tamper with it.

The resolution survives the backend's move to Python (2026-08-18): prompts are
ordinary source files, reviewed and versioned like anything else — no hidden
prompt database — but they now live *in the private backend*
(`apps/backend/src/her_backend`), because the backend is what composes them and
splitting voice from composer across languages is how rules diverge. `core`
keeps what the browser genuinely needs offline: cycle logic, static copy, and
the client-side request/response types. The client sends a typed intent, never
a prompt string, and the gateway forwards it without touching it. The zod
schemas are shared, so the boundary is described once, and the eval suite runs
headless in CI with no UI and no browser.

**`core` reads no clock and no environment.** Every date arrives as an argument.
That is what makes the cycle logic deterministic under test, and it is also what
stops a timestamp being interpolated into a cached system prompt by accident.

## The five AI functions

The four-function *pattern* survives — warm system prompt, specific user prompt,
JSON-only output, one job per call. The count does not. There are five:

| Function | Model | Effort | Job |
|---|---|---|---|
| `generateAITip` | `claude-opus-5` | medium | One suggestion for today |
| `chatStep` | `claude-opus-5` | medium | Her turn in the conversation |
| `askPersonalization` | `claude-opus-5` | medium | One question, from what he just said |
| `extractObservations` | `claude-haiku-4-5` | n/a | Raw exchange → structured observations |
| `generatePortrait` | `claude-opus-5` | medium | The portrait, as prose |

v4's `aiOrganize` is **deleted, not ported**. It turned free text into a
third-person fact about her, so "ha estado fría últimamente" was stored as a
verdict on her — the grievance-amplifier failure mode
`spec-personalization.md` §4 exists to prevent. Quick notes now route through
`extractObservations`, which is instructed never to adopt his adjective.

Adding a sixth function fails loudly: `prompts.py` dispatches exhaustively and
`tests/test_prompts.py` pins the count at five.

## Request shape

- **Adaptive thinking.** `thinking: {type: 'adaptive'}`. `budget_tokens` is
  rejected on the 5 series, as are `temperature`, `top_p` and `top_k`. Depth is
  controlled by `effort` alone.
- **Adaptive thinking, `effort` and `fallbacks` are Claude 5 only**, and each is
  a hard 400 elsewhere. `extractObservations` routes to Haiku 4.5, so
  `model.py::request_extras` gates all three on the model and
  `tests/test_model_request.py` pins which parameters reach which model.
  Extraction is mechanical work, so losing depth control on it costs nothing —
  the alternative was paying Sonnet prices for a job Haiku already does. Found
  the day `apps/web` first called extraction against a real key: it is the one
  function of the five that the eval harness never exercised, so the request body
  had never been built for that model outside a test double.
- **Forced JSON** via `output_config.format`, with the schema derived from the
  same zod object that validates the response — not "return SOLO JSON" plus
  backtick-stripping, which is what v4 did.
- **Prompt caching** on the system block. It is byte-identical per function, so
  it is a cache read on every call after the first;
  `prompts/functions.test.ts` asserts that identity and asserts no day number,
  name, portrait or date leaks into it. Opus 5's minimum cacheable prefix is 512
  tokens and the block is far larger.
- **Voice re-injection** for the repair retry uses a mid-conversation
  `{role: 'system'}` message appended *after* the turn. Supported on Opus 5 with
  no beta header, and it satisfies `spec-voice.md` §Chat without invalidating the
  cached prefix — the spec's requirement and the cost optimisation are the same
  move.
- **Refusals.** Opus 5 runs safety classifiers and this app's content is
  deliberately intimacy-adjacent, so benign requests will occasionally be
  declined — HTTP 200 with `stop_reason: 'refusal'`. `fallbacks: 'default'`
  handles it server-side, routed by refusal category rather than a pinned model.
  Code that reads `content[0]` unconditionally renders a blank card at exactly
  the moment the product is being judged.

## The pipeline, in order

```
validate → safety floor → build prompt → call → parse → lint → retry once → ship
```

The ordering is the design. Two properties matter:

**The floor runs before the model.** `safety/floor.ts` screens his raw input and
short-circuits with a fixed string for medical red flags, self-harm, coercion and
violence. This is the one place in the product where the character is switched
off — a message describing coercion cannot be met with dry wit, and a medical red
flag must not depend on the model choosing to drop the style. Nothing in the three
specs switches her off; every escalation path in them is answered *in character*.
The floor is the missing counterpart, and its bias is recall over precision.

**The lint runs after, with exactly one repair retry.** `lintVoice` names the
rules that fired and the retry quotes them. A second retry costs more latency
than it buys, so the better of the two results ships.

## Guardrails, four layers

1. System prompt — voice, intimacy rules, attribution rules
2. Forced output schema
3. `lintVoice` post-check → one named repair retry → ship
4. Deterministic input-side floor, before any model call

## Two-tier storage and what it honestly protects

| Tier | Contents | Protection |
|---|---|---|
| 1 | cycle dates, settings, quota | plaintext, RLS. It is a date |
| 2 | portrait, notes, chat | AES-256-GCM client-side; server holds ciphertext |

The DEK is a random non-extractable `CryptoKey` in IndexedDB. A copy wrapped
under a KEK derived from a one-time recovery code goes to the server, so a new
device can recover. The server never holds a key.

**The constraint that shapes the promise:** the portrait must reach the model in
plaintext. No encryption scheme lets Claude write a personalised tip from
ciphertext. So the only sentence we may ship is:

> Stored only in a form we can't read. Sent, once, to write your suggestion.
> Never kept.

Plus the provider's ≤30-day retention on default terms, stated plainly until ZDR
is granted. "Nobody ever sees it" would be false and must not appear on any
screen.

## No embeddings

The portrait is capped at a few hundred tokens by `spec-personalization.md` §3, so
it fits whole in every prompt. There is no retrieval problem to solve.

This is also a correctness rule, not just a simplification: **an embedding is not
anonymised text.** `vec2text` (Morris et al., 2023) recovers ~92% of 32-token
inputs exactly from the vector alone. Storing a portrait embedding server-side is
equivalent to storing the portrait, which would silently downgrade tier 2 to
server-readable while still looking encrypted on this diagram. If long chat
history ever needs recall, the shape is: embed via the backend, encrypt, index in
IndexedDB, cosine search on-device, server never holds a vector.

## Telemetry that cannot carry content

`TelemetryEvent` has no field of type `string` — every string-valued field is a
literal union, so there is nowhere in the shape to put a sentence he typed. A
type-level assertion fails the build if anyone widens one, and this is verified:
widening `phase` to `string` produces `TS2344`. `redactTelemetry` strips anything
off the allowlist at runtime, because only one of those two survives an `as any`.

## Known stage-one limitations

Written down rather than discovered later.

- **Rate limiting is in-memory.** It resets on deploy and does not span
  instances. Correct for a single-instance gateway, wrong the moment we scale.
  The `RateLimiter` interface is the seam; Redis is the phase-3 swap.
- **Phase copy predates the voice revision.** `content/phases.es.ts` carries
  strings from the v4 prototype, written before the character changed from a man
  to a woman. Flagged in-file, on the phase-2 list for a voice pass.
- **The judge pass exists but has never run live.** `npm run eval` runs the
  deterministic gates (lint, floor, schema, boundaries, fixture matrix, floor
  seeds). `npm run eval:llm` is the live harness — judge calibration on the
  goldens, three-tests + attribution judge over a seeded sample of the synthetic
  persona matrix, the diversity gate, and the red-team suite with generated
  floor-recall probes. It needs `ANTHROPIC_API_KEY` (`apps/backend/.env` or the
  repo-root `.env`).
  Judges run on synthetic personas only, never a real portrait. Judge model:
  Opus 5 at low effort. Judge builders live in
  `apps/backend/src/her_backend/evals.py` (pure); the runner in
  `her_backend/eval_llm.py`.
- **npm workspaces, not pnpm.** `corepack enable` needs administrator rights on
  this machine. Functionally equivalent here; `npm test` rather than `pnpm test`.
