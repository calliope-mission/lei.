---
status: todo
step: evals
next: OAV reads this plan; then build phase 1 (preview content tracing, behind a flag production refuses)
---
# Evals layer: traces, feedback, regression

Control what the two agents write and how they behave, with real use from OAV and close testers feeding the offline evals.

## The two agents
- **Generator**: `tip` and `chat`. Pipeline: floor → swap → prompt → model → lint → repair → swap back.
- **Know Her**: the conversation that asks him about her, then `extract` turns his answers into observations and `portrait` writes the prose. Its output feeds the generator's context, so a bad extraction shows up later as a bad tip.
- There is no tool calling in the design (four functions, JSON out). The "tool calls" to trace are the pipeline steps: floor verdict, swap, model call, lint rules, repair, extract result.

## Decisions
- 2026-10-10 (OAV): a new roadmap step `evals`, after `chat-quality`, before `production`.
- 2026-10-10 (OAV): **temporary full logging** for OAV and close testers: prompts, outputs, his thumbs-down text, all saved. It must be switched off before real users (OAV's answer was cut off after "Then we must t"; read as "turn it off". Confirm).
- How that stays honest with today's rules ("the backend never stores or logs plaintext", consent v2 "we do not store it"):
  - Only in preview: a flag (`LEI_TRACE_CONTENT=1`) the backend honours only when it is not the production build. A boundary test fails if the production config or Docker image can set it.
  - The preview backend runs on OAV's PC, so traces go to a local Phoenix there. Nothing new leaves the machine; no new subprocessor.
  - Testers are told in writing before they use it (a preview-only notice). This is not consent v2; real users never see this mode.
  - Content traces are deleted at the end of the tester phase. The date goes in this plan.
- After the tester phase: production feedback is enums only (thumbs + reason chip, no text, no output).

## Phases
1. **Preview content tracing.** OpenInference spans to local Phoenix: one trace per request; child spans for floor, swap, the model call (input, output, tokens, model, prompt version), lint, repair, swap back. Know Her turns share a `session.id` so a conversation reads as one thread (multi-turn). Same span shape as the offline `--trace`, so one reading habit serves both.
   - Traces hold what the model saw (pseudonymized) and the final reply as he saw it.
   - `tests/test_tracing.py` changes from "the product never traces" to "the product traces only under the preview flag".
2. **Thumbs up / down.** On every tip, chat turn and Know Her turn. Down opens "what was wrong?": reason chips (too long, wrong tone, not her, felt like tracking, wrong fact, other) plus optional text. Sent through the gateway to the backend and attached to that trace as a Phoenix annotation.
   - Copy in three languages, through the voice and lint, like every string.
3. **Evals from use.** Each thumbs-down becomes a dataset row (pseudonymized) and a regression case for the offline evals. Judges run as Phoenix evaluators on traces. A multi-turn eval for Know Her: a simulated him, N turns, judged on the questions asked (shoulder rule) and on what `extract` stored.
4. **Switch to production mode.** Before the first real user: the content flag off, thumbs to enum-only telemetry, preview traces deleted, the compliance docs say what feedback carries.

## To do
- [ ] OAV: confirm the cut-off answer ("turn it off before real users").
- [ ] Phase 1. Needs `openinference-instrumentation` or hand-made spans with the existing `trace` group: ask before adding a dependency.
- [ ] Phase 2.
- [ ] Phase 3.
- [ ] Phase 4 (gates `soft-launch`).
