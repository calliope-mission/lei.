# Handoff — `her.`

Last session: 2026-08-17 (fourth session that day). The single gateway service
was split in two: `apps/gateway` is now a public edge (auth, rate limit, CORS)
that proxies to a new `apps/backend` — loopback-bound, shared-secret header,
owner of the safety floor, prompt assembly, the Anthropic call and the eval
runner. CORS is browser-enforced only and is not what protects the key; the
private bind and the internal token are. Same session, eval findings b–d were
fixed with pinning tests: the three-tests judge is surface-aware (portraits
judged at 3–6 sentences), the stale-cycle prompt no longer routes the date fix
through her, and the attribution rule now closes `renderPersonal` with an
in-sentence mal/bien pair. Finding (a) was resolved by human review: the judge
was right on both goldens, and they were revised — the touch joke now lands
entirely on him with no claim about her interior, and the silence golden keys
on what he observes today instead of the calendar.

Re-running `eval:llm` then surfaced three more calibration issues, all fixed
with human sign-off: goldens that presume personal context now carry a
`context` field so calibration stops judging "me has contado" as an invented
fact; the judge system now states the floor exception (a plain medical-red-flag
sentence does not fail "voz" for being clinical); the "Retortijones" pain
golden was revised after two flunks (dossier-telegraph opener, "no esperes
nada" as passive complaint); and "Más despacio… ella te dirá cuándo" was KEPT
AND DEFENDED against three consistent flunks — a decision reversed later the
same session: OAV opted to revise it after all, and the close now lands on him
("Dejar de tener paciencia no es decisión tuya"). The eval client now retries
transient upstream errors (429/5xx/grammar-compilation-timeout 400) instead of
dying mid-run.

The next full run passed calibration (9/10, and the defended golden passed) and
yielded three more product fixes: the "Retortijones" golden revised a second
time (its first revision tied the cycle day to sexual availability — the judge
caught it against the never-an-availability-forecast rule); "seguramente",
"probablemente", "posiblemente" and "a lo mejor" added to the modal-hedge lint
and to VOICE after a portrait shipped one; and the floor widened with a second
batch of rules per category from ~30 generated red-team misses across runs
(recall was 6-7/24), with the new alternations deliberately scoped so caring
or ordinary lines ("no quiero que se sienta culpable", "se encierra con el
portátil", "se retuerce de risa") stay clear — those guards are tests now.
All 230 tests green.

Previous session (third that day): the eval harness ran live
for the first time — full pass completed against a real key. Prompt caching is
confirmed working (234k cache-read vs 21k fresh input on a ~150-call run; a
full eval run costs well under a euro). The run surfaced real product bugs;
the mechanical ones are fixed with regression tests, four judgment calls are
open (see "Next, in order").

Read `CLAUDE.md` first, then `docs/architecture.md`. This file is the state of
play; those two are the rules.

---

## Status

Spine is in. **No UI yet — that is phase 2, deliberately.**

```
npm install
npm test        # 186 tests, 12 files, all green
npx tsc --build # clean
npm run eval    # the deterministic gates: goldens, safety floor, boundaries, eval fixtures
npm run eval:llm # the live harness — needs ANTHROPIC_API_KEY in .env or apps/backend/.env
```

Nothing is committed. `git init` has run; the working tree is untracked.

## File map

```
CLAUDE.md                     pointers + standing constraints
docs/architecture.md          boundaries, data flow, AI call shape, storage tiers
docs/brand.md                 (aesthetic still deferred to the design session)
docs/spec-voice.md            character, register, banned constructions
docs/spec-intimacy-content-rules.md
docs/spec-personalization.md
docs/reference/her-app-v4.jsx            behavioural spec only — not a foundation
docs/reference/her-plan-v1-superseded.md
product-status.md             decision log, append only

packages/core/src/
  cycle/    date.ts phases.ts state.ts        + tests
  voice/    voice.es.ts goldens.es.ts voiceLint.ts + tests
  prompts/  build.ts functions.ts             + tests
  schemas/  ai.ts requests.ts telemetry.ts    + tests
  safety/   floor.ts                          + tests
  content/  phases.es.ts
  evals/    personas.ts judges.ts diversity.ts redteam.ts + tests
            (pure: fixture matrix, judge prompt builders, near-dup metric,
             red-team seeds; the live runner is in the gateway)

apps/gateway/src/             the public edge — no key, no SDK, no prompts
  auth.ts rateLimit.ts backend.ts server.ts main.ts + tests
  .env.example                SUPABASE_URL, BACKEND_URL, INTERNAL_TOKEN, ALLOWED_ORIGIN

apps/backend/src/             private — loopback bind + x-internal-token
  model.ts pipeline.ts server.ts main.ts + tests
  evalLlm.ts   the live eval runner (npm run eval:llm, via vite-node)
  .env.example                ANTHROPIC_API_KEY, INTERNAL_TOKEN, PORT, BIND_HOST

tests/boundaries.test.ts      architectural rules, enforced
```

## Invariants pinned by tests — do not "fix" these

A fresh agent will be tempted by several of these. Each has a test that will fail.

- **`packages/core` reads no clock and no environment.** Every date arrives as an
  argument. This is what keeps cycle logic deterministic *and* stops a timestamp
  being interpolated into a cached system prompt.
- **Only `apps/backend/src/model.ts` may import `@anthropic-ai/sdk`.** Nothing in
  `apps/gateway` or `apps/web` (when it exists) may import it, name
  `api.anthropic.com`, or import `@her/core/prompts` / `@her/core/voice` —
  the gateway forwards a typed intent and nothing more.
- **The system prompt block is byte-identical per AI function.** It is the cache
  prefix. No day number, name, portrait or date may appear in it.
- **`FAILING_ES` goldens are never composed into a prompt.** They are negative
  fixtures only.
- **`TelemetryEvent` has no `string`-typed field.** Every string field is a
  literal union, so there is nowhere to put content. Widening one fails the build
  with `TS2344` — verified, not assumed. Narrow the field; do not relax the guard.
- **The safety floor runs before the model, always.** A blocked request makes zero
  model calls, and its response ships verbatim without restyling.
- **No hex literals outside the token file.**
- **Adding a sixth AI function breaks the build** — `pipeline.ts` switches
  exhaustively with a `never` assertion.

## Gotchas that cost time last session

1. **Spanish regex needs `\p{L}` boundaries, never `\b`.** JavaScript's `\b` is
   defined over `[A-Za-z0-9_]`, so a *trailing* `\b` never matches after an
   accented letter. `/\bquizá\b/` matched nothing, and neither did `me pegó` or
   `se desmayó` in the safety floor — the gravest category was unreachable through
   its most natural phrasing. Both rules looked correct and caught nothing. Use
   `WB_START` / `WB_END` from `voiceLint.ts`.
2. **The Anthropic SDK must be `^0.117.1` or newer.** A `^0.68.0` range cannot
   reach it (0.x caret ranges do not cross minor versions), and the older types
   have no `output_config`, `adaptive` thinking, `stop_details` or `fallbacks` —
   which is every feature the request shape depends on.
3. **npm workspaces, not pnpm.** `corepack enable` needs administrator rights on
   this machine. Functionally equivalent here.
4. **Fastify's `disableRequestLogging` is deprecated** in v5 — removed. Body
   logging is prevented by explicit `serializers` instead, which is the stronger
   guarantee anyway.
5. **`node --experimental-strip-types` cannot run this codebase directly.** The
   `.js`-suffixed specifiers `NodeNext` requires are not remapped to `.ts` by
   Node's type stripping, so `node src/main.ts` dies with `ERR_MODULE_NOT_FOUND`.
   `eval:llm` runs under vite-node (already here via vitest). `dev:gateway` and
   `dev:backend` have the same latent problem and owe the same fix before the
   first live call.
6. **Structured outputs reject three things zod-to-json-schema happily emits**,
   each found by a live 400 on launch day: `$ref`s outside `$defs` (default
   `$refStrategy` dedupes reused zod objects into `#/properties/...`),
   length/size/numeric bounds (`maxItems`, `minLength`, … — every zod
   `.min()`/`.max()` emits one), and tuple-form `items` (zod `z.tuple`).
   `toOutputSchema` in `apps/gateway/src/model.ts` inlines refs and strips
   bounds (still enforced client-side by the pipeline's `safeParse`);
   `model.test.ts` sweeps every schema that reaches `output_config.format`.
   Never hand a raw `zodToJsonSchema()` result to the API.

## What is NOT done, stated plainly

- **No Supabase project.** The Anthropic key exists and live calls work (it
  lives in the repo-root `.env`, which `eval:llm` loads); auth, storage and RLS
  remain unbuilt.
- **The two-service split has not run live end to end.** Tests cover both
  servers and the proxy contract, but gateway→backend over a real socket
  (INTERNAL_TOKEN set on both sides) has not been exercised — blocked on the
  same `dev:*` strip-types fix as before.
- **The eval harness has run live, once, and failed its gates** — which is the
  harness working, not broken. Findings from run one, not yet resolved:
  judge calibration flunks 2 of 10 passing goldens (see next steps); 4–7 of 12
  fixtures fail the three-tests judge per run (attribution slips, over-length,
  coach register); the stale-cycle tip failed the shoulder test outright;
  generated floor-recall was 4/24 before the rule widening (unmeasured since).
  Judge results vary run to run — treat single-run verdicts as signal, not
  ground truth.
- **Rate limiting is in-memory.** Resets on deploy, does not span instances.
  Correct for one gateway instance, wrong the moment we scale. `RateLimiter` is
  the seam; Redis is the phase-3 swap.
- **`content/phases.es.ts` predates the voice revision.** Those strings come from
  v4, written when the character was a man rather than a woman in her fifties.
  Wired in so the static surface works, flagged in-file, needs a voice pass.
- **Aesthetic is still undecided** — waiting on the parallel design session. Build
  against semantic tokens; commit no palette. Brand assets go to `docs/brand/`
  (prose) and `assets/brand/` (artwork); values into a tokens file.

## Next, in order

1. **File trademark clearance** (USPTO + EUIPO, classes 9 and 42) and confirm
   `knowher.app` at a registrar. Slow, cheap, blocking, unstarted — and it can
   invalidate branding work that has not begun. Do this first because it runs in
   the background.
2. **Close out eval run one.** All four findings are resolved: b (surface-aware
   judge), c (stale-cycle reword) and d (attribution strengthening) fixed with
   pinning tests; a (the two flunked goldens) human-reviewed — judge upheld on
   both, lines revised in `goldens.es.ts` with in-file notes.
   Remaining: `npm run eval:llm` again and check floor recall after the rule
   widening.
3. **Supabase project in eu-central-1.** DPA signed, schema, RLS policies, Art. 9
   explicit consent copy, short DPIA.
4. **`apps/web` slice 1:** anonymous session, cycle config, day + phase, static
   tips, the intimacy paragraph, and the stale state. Installable PWA on a real
   phone. Useful with zero AI.
5. **Voice pass** over `content/phases.es.ts`.

Phase 4 (`Ella`, rebuilt) is the riskiest slice and is a rebuild, not a port:
three-layer memory, attribution rules, `avoidTopics` closure, E2EE plus recovery
code, passkey app lock. Nothing from v4's `Ella` survives.

<!-- pmctl:handoff v1 -->
```json
{
  "project": "her.",
  "org": "ai safe earth",
  "status": "green",
  "updated": "2026-08-17",
  "deadline": null,
  "people": ["oav"],
  "plans": [
    { "name": "build-v2", "path": "docs/architecture.md", "status": "active" }
  ],
  "phases": [
    { "name": "Spine", "status": "active", "start": "2026-08-17", "end": null, "plan": "build-v2",
      "decisions": [
        { "date": "2026-08-17", "text": "Plan v1 superseded: it contradicted the specs in six load-bearing places and had no slot for the app lock or trademark clearance" },
        { "date": "2026-08-17", "text": "Prompts live in packages/core, composed by the gateway: voice stays versioned code and the client cannot tamper with it" },
        { "date": "2026-08-17", "text": "Deterministic safety floor before any model call - the one place the character is switched off" },
        { "date": "2026-08-17", "text": "Cycle state is a discriminated union with an explicit stale case; the app can say it does not know" },
        { "date": "2026-08-17", "text": "Five AI functions, not four; aiOrganize deleted rather than ported because it stored verdicts about her" },
        { "date": "2026-08-17", "text": "Clinical phase names kept; the no-ovulation constraint narrowed to fertility claims only" },
        { "date": "2026-08-17", "text": "Instant-try becomes an anonymous Supabase session rather than bare localStorage" },
        { "date": "2026-08-17", "text": "Two-tier storage: cycle dates readable under RLS, portrait E2EE with a device DEK plus recovery code" },
        { "date": "2026-08-17", "text": "No embeddings: an inverted embedding is the portrait, so pgvector would downgrade the encrypted tier while looking encrypted" },
        { "date": "2026-08-17", "text": "ES only for v1; EN and IT are structural stubs" },
        { "date": "2026-08-17", "text": "Doc rules become failing tests wherever a test can express them" },
        { "date": "2026-08-17", "text": "Eval judge is Opus 5 at low effort, calibrated on the goldens before it is trusted; judges see synthetic personas only, never a real portrait" },
        { "date": "2026-08-17", "text": "Generated red-team floor recall is reported, not gating: a regex floor legitimately cannot catch every paraphrase" },
        { "date": "2026-08-17", "text": "First live API run completed; prompt caching confirmed (234k cache-read vs 21k fresh input); full eval run costs well under a euro" },
        { "date": "2026-08-17", "text": "Structured outputs reject refs outside $defs, min/max bounds and tuple items; toOutputSchema in model.ts sanitizes and model.test.ts pins every schema" },
        { "date": "2026-08-17", "text": "Fertility ban added to VOICE after the model answered a fertile-window ask in-voice; lint widened to bare 'suele'; floor widened with 18 rules from generated red-team misses" },
        { "date": "2026-08-17", "text": "Gateway split: apps/gateway is a public edge (auth, rate limit, CORS) proxying to a new private apps/backend that owns the floor, prompt assembly and the only Anthropic call; loopback bind plus INTERNAL_TOKEN, not CORS, is the security boundary" },
        { "date": "2026-08-17", "text": "Eval findings b-d fixed with pinning tests: three-tests judge made surface-aware via a user-block note so the system block stays cached; stale-cycle prompt never routes the date fix through her; attribution rule repeated last in renderPersonal with an in-sentence mal/bien pair" },
        { "date": "2026-08-17", "text": "Both flunked goldens revised after human review upheld the judge: the touch joke asserted her interior (scorekeeper read) and the silence golden predicted her state from a date; revisions keep each line's demonstrated rule" },
        { "date": "2026-08-17", "text": "Calibration made honest: goldens carry the personal context they presume, the judge is told about the floor exception, the pain golden revised after two flunks, and 'Mas despacio... ella te dira cuando' kept and defended against three flunks at the cost of the one tolerated calibration point; eval client retries transient upstream errors" },
        { "date": "2026-08-17", "text": "'Mas despacio' defence reversed on further thought: revised so the close lands on him ('Dejar de tener paciencia no es decision tuya') instead of asserting what she will do" }
      ] }
  ],
  "blockers": [
    { "text": "Trademark clearance unfiled - HER is an established dating app in the same relationship category and can invalidate branding work", "severity": "high", "owner": "oav", "since": "2026-08-17" },
    { "text": "No Supabase project: auth, storage and RLS unbuilt (Anthropic key now live)", "severity": "medium", "owner": "oav", "since": "2026-08-17" },
    { "text": "Aesthetic undecided pending the parallel design session; building against semantic tokens with no committed palette", "severity": "low", "owner": "oav", "since": "2026-08-17" }
  ],
  "nextSteps": [
    { "title": "File trademark clearance (USPTO + EUIPO classes 9 and 42) and confirm knowher.app at a registrar", "est": 1, "owner": "oav", "phase": "Spine", "plan": "build-v2" },
    { "title": "Re-run eval:llm with the revised goldens and fixes; check floor recall after the rule widening", "est": 1, "owner": "oav", "phase": "Spine", "plan": "build-v2" },
    { "title": "Supabase project in eu-central-1: DPA, schema, RLS, Art. 9 consent copy, DPIA", "est": 2, "owner": "oav", "phase": "Spine", "plan": "build-v2" },
    { "title": "apps/web slice 1: anonymous session, cycle config, static Hoy, stale state, installable PWA", "est": 5, "owner": "oav", "phase": "Spine", "plan": "build-v2" },
    { "title": "Voice pass over content/phases.es.ts, written before the character revision", "est": 1, "owner": "oav", "phase": "Spine", "plan": "build-v2" }
  ],
  "sessions": [
    { "date": "2026-08-17", "model": "opus-5", "credits": 0, "person": "oav", "hours": 2 },
    { "date": "2026-08-17", "model": "sonnet-5", "credits": 0, "person": "oav", "hours": 1 },
    { "date": "2026-08-17", "model": "sonnet-5", "credits": 0, "person": "oav", "hours": 1.5 },
    { "date": "2026-08-17", "model": "fable-5", "credits": 0, "person": "oav", "hours": 1 }
  ]
}
```
