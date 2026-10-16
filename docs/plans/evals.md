---
status: active
step: evals
next: OAV's manual review: export traces to CSV, annotate in Excel, import back into Phoenix
---
# Evals layer: traces, feedback, regression

Control what the two agents write and how they behave, with real use from OAV and close testers feeding the offline evals.

## The two agents
- **Generator**: `tip` and `chat`. Pipeline: floor → swap → prompt → model → lint → repair → swap back.
- **Know Her**: the conversation that asks him about her, then `extract` turns his answers into observations and `portrait` writes the prose. Its output feeds the generator's context, so a bad extraction shows up later as a bad tip.
- There is no tool calling in the design (four functions, JSON out). The "tool calls" to trace are the pipeline steps: floor verdict, swap, model call, lint rules, repair, extract result.

## Decisions
- 2026-10-10 (OAV): a new roadmap step `evals`, after `chat-quality`, before `production`.
- 2026-10-10 (OAV): **temporary full logging** for OAV and close testers: prompts, outputs, his thumbs-down text, all saved.
- 2026-10-10 (OAV): after the tester phase, feedback must respect the product's intimacy claims: enums by default, and full traces only from people who sign up to help improve lei. (opt-in; a consent of its own).
- 2026-10-10 (OAV): one new tracing library allowed, monitored with Arize. Phase 1 needed none: Phoenix (Arize's open-source tracer) and hand-made OpenInference spans were already in the `trace` group. Phoenix on this PC, not Arize AX (OAV, 2026-10-10): nothing leaves the machine.
- How that stays honest with today's rules ("the backend never stores or logs plaintext", consent v2 "we do not store it"):
  - Only in preview: a flag (`LEI_TRACE_CONTENT=1`) the backend honours only when it is not the production build. A boundary test fails if the production config or Docker image can set it.
  - The preview backend runs on OAV's PC, so traces go to a local Phoenix there. Nothing new leaves the machine; no new subprocessor.
  - Testers: consent v2 ("we do not store it") is not true for them in `--trace` mode. OAV accepts this for the tester phase only; it is a high-priority item in `compliance.md`. Real users never see this mode.
  - Content traces are deleted at the end of the tester phase. The date goes in this plan.
- 2026-10-13 (OAV): manual review of both agents (Today's tips, Know Her) on leiapp.app. Phoenix self-hosted on this PC, Excel to annotate:
  - leiapp.app runs with `--trace` while OAV tests (this reverses "no `--trace` on the public domain" for that period). Anyone else with the link is traced too; off again before testers or real users.
  - CSV, not .xlsx: no new library. Excel's list separator is read from Windows, so a double-click opens it in columns.
  - His verdicts go back into Phoenix as a HUMAN annotation `review`, next to `thumbs`, and feed phase 3.
- After the tester phase: production feedback is enums by default (thumbs + reason chip, no text, no output); full traces only for users who opt in to help improve lei.

## Phases
1. **Preview content tracing.** OpenInference spans to local Phoenix: one trace per request; child spans for floor, swap, the model call (input, output, tokens, model, prompt version), lint, repair, swap back. Know Her turns share a `session.id` so a conversation reads as one thread (multi-turn). Same span shape as the offline `--trace`, so one reading habit serves both.
   - Traces hold what the model saw (pseudonymized) and the final reply as he saw it.
   - `tests/test_tracing.py` changes from "the product never traces" to "the product traces only under the preview flag".
2. **Thumbs up / down.** On every tip, chat turn and Know Her turn. Down opens "what was wrong?": reason chips (too long, wrong tone, not her, felt like tracking, wrong fact, other) plus optional text. Sent through the gateway to the backend and attached to that trace as a Phoenix annotation.
   - Copy in three languages, through the voice and lint, like every string.
3. **Evals from use.** Each thumbs-down becomes a dataset row (pseudonymized) and a regression case for the offline evals. Judges run as Phoenix evaluators on traces. A multi-turn eval for Know Her: a simulated him, N turns, judged on the questions asked (shoulder rule) and on what `extract` stored.
4. **Switch to production mode.** Before the first real user: the content flag off, thumbs to enum telemetry by default, the opt-in (its own consent) for full traces, preview traces deleted, the compliance docs say what feedback carries.

## To do
- [x] OAV: after testers, enums by default plus an opt-in for full traces.
- [x] Phase 1 (2026-10-10). `lei/trace.py`: off unless `LEI_TRACE_CONTENT=1` and the `trace` group is installed; a flag without the group stops startup. Root CHAIN span per request; `floor`, `swap` (the pseudonymized request; never the table), one LLM span per model call (`TracingClient`, moved from `lei.evals`), `lint`. `node scripts/preview.mjs --trace` starts Phoenix at http://localhost:6006. Tests: production cannot trace (Dockerfile `--no-dev`, no `default-groups`, no flag in fly.toml), off by default, one root with the steps under it. Smoke against a live Phoenix: 5 spans, her real name only in the root output.
  - Not yet: `session.id` for Know Her threads. It needs the web to send a session id (a wire change), so it goes with phase 2.
- [x] OAV: Phoenix on this PC.
- [x] Testers' notice: OAV accepts that consent v2 is not true for testers in `--trace` mode during this phase; tracked as a high-priority item in `compliance.md`.
- After phase 2: the chat lint rules (`chat-quality.md`).
- [x] Phase 2a (2026-10-10): the tip's thumbs reach its trace. Each reply carries `trace` (the root span id, preview only; optional in both schemas, absent otherwise). `POST /v1/feedback` on the gateway (404 unless `TRACE_FEEDBACK=1`, set only by `preview.mjs --trace`) relays to the backend (404 unless tracing), which adds a HUMAN annotation `thumbs` (label up/down, his words as the explanation) in Phoenix. The line under the box says his words reach us in this test version (`today.rateShared`, es/en/it). The production `/v1/rate` is unchanged: the thumb only. Smoke: reply → thumbs-down → annotation read back from Phoenix.
- [ ] Phase 2b: thumbs on chat and Know Her turns; `session.id` for threads (a wire change).
  - Built (`4356366`). Phone test (OAV, 2026-10-10): the box was squeezed by the note line in the same flex row. Now one `Thumbs` component for the tip and Know Her: the pressed thumb stays pressed; pressing it again takes it back (`rating: none`, which overwrites the Phoenix annotation, same name on the same span); the other one switches; closing the box keeps his text. On the tip a taken-back thumb leaves the vault (tombstoned for sync).
  - Know Her thumbs without `--trace` (OAV, 2026-10-13): leiapp.app runs without tracing, so her lines had no thumbs. Now every line has them, stored in the vault like a tip's (`surface: 'chat'`), kept out of the `/v1/rate` tip count, and still sent to the trace when there is one.
- [ ] Manual review round trip (OAV, 2026-10-13): `python -m lei.evals.review export` writes the traces (tip, chat, extract) with his thumbs to a CSV in `~/lei-reviews/`, outside the repo; he fills `verdict` (good/ok/bad), `problem`, `note` in Excel; `review import <file>` attaches them in Phoenix. Re-export keeps earlier verdicts.
  - Built (2026-10-13, `lei/evals/review.py`, `tests/test_review.py`). Live: 18 stored traces exported; an Excel-style `;` cp1252 file imported into `lei-smoke` and read back.
  - Found: `localhost:6006` is the `laiive-phoenix` Docker container of another project; `lei-preview` traces have been landing there, and `preview.mjs --trace`'s own Phoenix cannot bind its ports. Works, but lei's traces live in another project's container.
  - OAV (2026-10-13): one shared Phoenix is fine; lei keeps using `laiive-phoenix`. `problem` is a fixed list, several per cell: too long, wrong tone, gives advice, not her, feels like tracking, wrong fact, grammar, other. Import refuses anything else.
- [ ] Reason chips (too long, wrong tone, not her, felt like tracking, wrong fact): copy through the voice first.
- [ ] Phase 3.
- [ ] Phase 4 (gates `soft-launch`).
