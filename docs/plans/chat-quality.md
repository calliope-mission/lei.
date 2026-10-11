---
status: active
step: chat-quality
next: lint the three recurring patterns (bare-state opener, decoding her words, chronology question); test on cached lines first (free)
---
# Chat quality and floor recall

Chat is the surface she is most likely to read over his shoulder. It gates the soft launch.

## Where it stands (2026-09-15)
- Forced chat runs, 6 openers, `--fixtures 24`: 57, 53, 53 of 72 (ES 17, EN 18, IT 18 of 24).
- The total stayed inside its noise while three fixes went in. Read the composition of failures, not the score.
- Run 1 → run 3: voice/register 6 → 15, sentence cap 2 → 6, attribution 5 → 3, closed topic 2 → 4.
- Since then (`8b4c5d4`): em-dash banned in chat, one question per turn counted by the lint.
- `--trace` sends each fixture to a local Phoenix for reading failures by hand (`4c102f5`).
- 2026-10-09, after the pseudonymizer: 62 of 72 (ES 21, EN 21, IT 20). One run, so not proof of a gain. 10 fails, a fail can carry several tags: voice 6, shoulder 5, attribution 4, repeat 1. 5 of the 10 end on a question asking him to report on her ("What does wrecked look like on her?").
- Spent on chat so far: ~$19.

## To do
- [x] Gate decided (OAV, 2026-10-09), split: zero shoulder, attribution or fertility fails; at least 20 of 24 per language overall. In `run_live.py` (`HARD_JUDGE`, `HARD_LINT`, `FIXTURES_MIN`). An unjudged line counts as hard. Today's run fails it on the hard part (7 of 10 fails are shoulder or attribution).
- [ ] Measure the run-to-run band at 24 fixtures (~$5.70) only if a score near 20/24 needs reading.
- [ ] Open coding: read Phoenix traces, mark verdicts, derive failure categories from the notes.
- [x] Shoulder cluster, rule decided (OAV, 2026-10-10): asking about her is fine when it helps him notice or know her; a record (times, patterns, cross-checks, how bad she is) fails. Added to the chat judge in es/en/it (`judges.py` `surface_chat`) and `spec-voice.md`. The chat prompt already says the same ("lands on him or on what he noticed, never a report on her habits"), so no prompt prose added.
- [x] Re-run (2026-10-10, new judge rule): 54 of 72 (ES 17, EN 19, IT 18); hard fails 13 (ES 7, EN 2, IT 4). Within noise of 62, so the rule did not "fix" the score; it moved what fails. Noticing questions now pass ("What does she do with the first ten minutes when she walks in?" failed only on attribution). Three patterns carry most hard fails, and all three were in the 2026-10-09 run too:
  - Bare-state opener about her: "Semana de llegar vacía / reventada, entonces", "Se torna distrutta". Attribution or shoulder.
  - Decoding her words as fact: "Un 'ya veremos' no es un no, es…", "'We'll see' isn't a no, it's…". Attribution.
  - Chronology or cause questions: "¿Desde cuándo lo notas, y qué pasó justo antes?", "¿un día más o toda la semana?", "più stanca o più di corsa?". Shoulder (a record).
- [x] Know Her tone (OAV, 2026-10-10, from the phone test): her turns read like a final answer. Now a chat at his level to get to know her and the couple: no advice, no conclusions, a short reaction and usually one question; two sentences normal, under 200 characters usual (380 still the cap). `task_chat` rewritten (not added to) in es/en/it; the chat few-shot intro says the goldens are tips, keep the tone, not the shape. Her turns shrink from serif 25 to 17 on screen. Run (2026-10-10, ~$1.90): 54 of 72 (ES 17, EN 22, IT 15), hard fails 17 (ES 7, EN 1, IT 9; was 13). Turns are now short and advice-free. Same three patterns, plus a new one the new wording invites: "how she is / what she does when she walks in that drained" questions, which the judge reads as a record of her state (shoulder). IT carries most of it. OAV (2026-10-11): keep the wording as it is for now; OAV explores the wording first, then we decide.
- [ ] Lint those three (es/en/it), tested on the cached failing lines first; then one paid run.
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
