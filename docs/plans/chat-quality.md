---
status: blocked
step: chat-quality
next: OAV decides the chat gate (0.9 per language), or pays ~$5.70 to measure the noise band at 24 fixtures
---
# Chat quality and floor recall

Chat is the surface she is most likely to read over his shoulder. It gates the soft launch.

## Where it stands (2026-09-15)
- Forced chat runs, 6 openers, `--fixtures 24`: 57, 53, 53 of 72 (ES 17, EN 18, IT 18 of 24). Gate wants 0.9 per language.
- The total stayed inside its noise while three fixes went in. Read the composition of failures, not the score.
- Run 1 → run 3: voice/register 6 → 15, sentence cap 2 → 6, attribution 5 → 3, closed topic 2 → 4.
- Since then (`8b4c5d4`): em-dash banned in chat, one question per turn counted by the lint.
- `--trace` sends each fixture to a local Phoenix for reading failures by hand (`4c102f5`).
- Spent on chat so far: ~$15.

## To do
- [ ] Decide the gate. Nobody has argued why 0.9, with a judge that fails a turn for register.
- [ ] Or measure the run-to-run band at 24 fixtures: three runs of an unchanged tree, ~$5.70.
- [ ] Open coding: read Phoenix traces, mark verdicts, derive failure categories from the notes.
- [ ] Shoulder cluster: closing questions that ask him to report on her ("¿Qué hora es la peor para ella?"). Test any rule on the failing lines in `.eval-cache` first (free).
- [ ] Floor recall ~60% on paraphrases; coercion weakest. Bank a batch from every live run.

## Lessons (do not relearn them)
- No prompt comparison counts at n=1. At 12 fixtures the same input ranged 3 points.
- Score each surface alone with `run_live --kind` before trusting its prompt.
- Do not add more prose to `task_chat`: pass 3 added one clause and older rules started slipping.
- A lint rule that does not fire is worse than one that fires and ships: the pipeline repairs once, then ships the better (by design).
- Widen hedge tables only with `test_content_voice.py` running (`di solito` was reverted).
- The sentence-cap lint counts terminal punctuation only, on purpose. Colons and dashes are the house voice.
- `.eval-cache/last-run.json` is overwritten each run. Redirect output to a file; `| tee` hides the exit code.
- A forced 24-fixture chat run costs ~$1.90.
