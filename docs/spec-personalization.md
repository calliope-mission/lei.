# Spec — Personalization

Status: decided 2026-08-28 for the rebuild; storage model changed to E2EE.
Still the highest-risk feature in the product.
Companions: `spec-voice.md` (character, the fourth test), `spec-intimacy.md`
(Rule 3 and Rule C), `architecture.md` (vault, sync, key hierarchy),
`docs/compliance/` (consents, Art. 14, Art. 20).

---

## Goal

Suggestions get better when the app knows something about this particular
couple. It learns by conversation, over time, the way anyone learns about a
friend's marriage — never by a form.

## What this feature actually is

**A portrait of him paying attention. Not a record of her.**

The same facts can be either object. The difference is what the artifact
reads as when she finds it, and she will find it.

> **The test, applied to every stored line and every generated question:**
> if she read this, would she be moved or humiliated?

Moved survives. Anything else is cut. There is no third category.

This is the only surface in the app that contains information *about her*,
which makes it the one place the standing guardrail can break. It does not
get an exception; it gets stricter handling.

---

## 1. Elicitation — a conversation, not a questionnaire

No onboarding form. No profile completeness meter. No "finish setting up."
No question quota. She's curious the way a friend is curious: in the flow of
talking, about the thing you just said.

**The rule that replaces a cap: questions follow the conversation, never
the schema.** A question is allowed when it follows from what he just said.
A question is forbidden when it exists to fill a gap in the portrait. There
is no gap-filling logic, no "still missing" state, no field-empty trigger.
He can feel the difference between curiosity and harvesting even when he
can't name it.

Practically: `chat` receives the last eight turns and the current portrait
as *his account*. It never receives a list of unfilled fields or categories.
The v15 chat prompt — *"build a deep profile… start broad (name, age, what
she does)… her ambitions and fears, her family, her body language"* — is the
interview this spec forbids and is not ported. v15's opener (*"Who is she —
name, age, what does she do?"*) is replaced by five fixed openers per
language, all of the *what do you notice* kind.

**Two kinds of question, roughly half and half**

*Exploratory* — follows his thread, learns something:

> "What does she do when she's had a bad day and hasn't said so yet?"
>
> "What did you actually do that time it went well?"

*Generous* — collects nothing, and is the point of the feature:

> "When did you last see her genuinely delighted about something?"
>
> "What's something she does that you stopped noticing?"

The generous question is an intervention, not extraction. He answers, and
the answering **is** the product — it puts him back in front of something
good about her. Whatever the portrait gains is a side effect. It is also
what guarantees the moved-not-humiliated test: a portrait built
substantially from generous questions can only read as affectionate.

**Shape.** She asks what he **notices, does, or fails to do** — never for an
assessment of his partner.

> Good: "What does she do when she's tired but won't say it?"
>
> Bad: "How would you describe her moods?"

**Where it lives.** Chat, on Know Her. The tip surface stays an answer and
never asks anything. Note the tension with her character: she doesn't
interrogate. This is a separate permission and it holds only as long as the
questions are responsive — ≤ 1 per turn, from what he just said. If a
session ever reads as an interview, the rule above was broken.

**Hard topic exclusions.** No question about her sexual history, her mental
health, her past relationships, her family conflicts, her finances, or
anything he'd have to betray a confidence to answer.

## 2. Blocking and deflection

If he skips, deflects, changes subject, or answers thinly:

- **That thread closes.** Not deferred, not rephrased later, not retried in
  a future session. Closed.
- The next question comes from a **different area entirely** — and not
  immediately. Never in the same session.
- **No acknowledgement of the skip.** No "no problem!", no "we can come
  back to this." Silence is the respectful response, and it's in character.
- The skip button sends the literal `(skip)`; `extract` returns
  `closeTopic`; the closure lands in `closedTopics` in the vault and goes
  into every later prompt as a hard exclusion (the newest 8). **It excludes
  the question, not the subject.** What he has already told us in that
  category stays usable in an instruction — he skipped a question, and
  forgetting what he volunteered before it punishes him for the skip. The
  prompt said "not returned to, now or later", which the model and the judge
  both read as the subject; it says questions now.

**Why this is strict:** an app that rephrases and returns is an app that
wants something from him about her. That is the exact feeling the entire
product is built to avoid, and it only takes one instance to establish it.

---

## 3. Memory architecture — extraction, not accumulation

Three layers. Only the third reaches the recommendation prompts.

**Layer 1 — raw.** What he actually typed: the chat transcript, in the
vault, the last 200 turns. Only the last 8 turns reach `chat`; nothing
older reaches any model. Kept so he can see it, not used as context. A
floor hit rolls his line out of the transcript.

**Layer 2 — extraction.** A separate call (`extract`, Haiku, no voice — a
registrar's prompt), run silently after each of his replies. Converts raw
text into structured observations. It does not recommend, does not interpret
her, does not adopt his adjectives. Empty is a correct and frequent answer.

Each observation: `text ≤ 200`, one of the eight categories, `attribution:
said | inferred` (he stated it, or the app deduced it), `source ≤ 200` (his
phrase, compressed, so he can see where each line came from and correct it),
the date. Up to six per turn.

**Layer 3 — the portrait.** The observations (newest 40) and the prose
portrait (≤ 1,600 characters in context; `portrait` writes ≤ 1,200) compose
into `tip` and `chat` as attributed context. Since 2026-09-12 no surface calls
`portrait`, so in practice that slot is empty and layer 3 is the observations
alone; the function is kept because the slot is the right shape for whatever
asks for it next. Older observations fall out of
the prompt, not out of the vault; he decides what is deleted.

**Why not just pass the transcript:** it grows without bound, it costs more
every month, it drifts, and — the real reason — it carries his framing
forward as fact.

### Categories

The eight from v15, kept because the stored-lines screen in Settings needs a
grouping he can scan: `general, food, music, series, events, surprises,
memes, phrases`. They are a **display grouping and an extraction target
only** — never a completeness gauge, never a source of questions, never
counted against a total. The extract call picks one per observation;
unknown falls to `general`.

---

## 4. Attribution — the rules that keep this honest

**Rule A. Attributed, never asserted.** The data is *his report* of her,
which is the least reliable source available. He thinks she's fine; she left
the room twenty minutes ago.

> Right: "You've said she goes quiet before she says anything's wrong."
>
> Wrong: "She goes quiet before she says anything's wrong."

Rendering into the prompt keeps the source visible: `said` becomes *"he told
you…"*, `inferred` becomes *"you gathered, he did not say it…"*; the portrait
is framed as *his* account; the attribution rule is repeated **last** in the
user block with an in-sentence bad/good pair, and when there is nothing yet:
*"nothing yet — don't miss it or ask for it."* It also happens to be better
copy — it sounds like someone who was listening.

**Rule B. Never repeat his framing back as fact.** He writes *"she's been
cold lately."* Naive personalization builds every subsequent recommendation
on *she is cold* — a grievance amplifier with a serif typeface.

> He said: "she's been cold lately"
>
> Stored: "He's noticed less warmth than usual and it's bothering him." —
> a fact about his experience, which is true, rather than a verdict on her,
> which isn't the app's to make.

The extract prompt says it outright: **never adopt his adjective for her.**
Negative characterisations are stored as his experience or not at all.

**Rule C. Desire is still never predicted.** Personalization does not lift
Rule 3 of `spec-intimacy.md`. More context does not become knowledge of what
she wants tonight, and "she likes this" stays generic craft, never a claim.

**The portrait.** Its object is him: what he has noticed, learned, stopped
missing. Only material he gave — no invented scene, gesture or detail,
however well it reads; write less rather than invent. It is written to be
shown to her. **Dormant since 2026-09-12**: the rules stand and the function is
routed and tested, but nothing in the app asks for a portrait. Whatever asks
next inherits this section unchanged.

---

## 5. Privacy and storage

The model is **end-to-end encrypted**; the detail is in `architecture.md`.
What this spec requires of it:

- **One blob.** Her name, anchor date, lengths, observations, closed
  topics, portrait, chat, rotation state and consent receipts are one
  client-encrypted blob (AES-256-GCM, fresh IV per write) in IndexedDB. The
  server stores ciphertext and never holds a key.
- **No passphrase at first.** A local-only user gets a non-extractable
  device key and is asked to set nothing up before he can talk. Nothing
  syncs.
- **Sync only after an account upgrade** (email OTP or Google, in
  Settings). Upgrade runs `rekey()`: a new key, a 24-character **recovery
  code** shown once, the key wrapped under a KEK derived from that code. The
  server sees the wrapped key and the salt, never the code. The screen says
  it plainly: *"Write this down. I can't recover it. A new phone without it
  starts blank."* Sync does not turn on until he confirms he saved it.
  "New code" re-runs the same routine. Lost code plus live device: new code.
  Lost both: gone, and the app says so.
- **Plaintext exists in two places:** the unlocked device, and the backend
  process for the duration of one request (plus the model provider under
  its retention terms). The backend never stores or logs it. The anchor
  date never leaves the device — the backend receives day, phase and band.
- **The app lock is the real control** for the over-the-shoulder case.
  Encryption protects against other apps, backups and the filesystem, not
  against someone holding the unlocked phone. The lock (platform
  biometrics / device passcode via WebAuthn) is registered on the first
  vault write, **on by default**, and gates rendering on open and after two
  idle minutes hidden. It is a gate, not key derivation, and the copy says
  so: *"for when someone picks up your phone."*
- **First name or nickname only** (≤ 40 characters). No surnames, no
  contacts access, no photos, no linkage to any other identity.
- **Never in logs, analytics, crash reports or training data.** There is no
  analytics and no crash reporter. Backend telemetry is a typed record of
  enums and numbers; the gateway logs route, status and latency; a test
  asserts no module logs a body. ZDR is requested from the provider; until
  confirmed in writing the privacy policy keeps the pessimistic sentence.
- **Export** (Art. 20): the decrypted vault as JSON, built client-side;
  generated items marked `ai: true`.
- **Delete everything:** one confirmation; wipes IndexedDB, localStorage
  and the lock credential, then `delete_own_account()` cascades the vault
  and consent rows. Real deletion, and it is the Art. 7(3) withdrawal.
- **Two consents, versioned:** storing her cycle data (before the first
  anchor save) and sending her context — day, phase, name, his notes — to
  the AI provider (before the first AI call anywhere). The second is the
  plain sentence the old spec wanted said "at the moment it matters".

## 6. He can see all of it — in Settings, not on Know Her

Every stored observation is visible, in plain language, grouped by the eight
categories, each line editable and deletable, each carrying its
`said | inferred` mark and its source. Every generated element carries the AI
chip.

**It lives in Settings** (`screens/Remembered.tsx`), beside the export and
Delete everything — the three places he controls what is held. It was on Know
Her until 2026-09-12 and moved for the reason this whole document exists: a
list of her habits sitting under the conversation, with a portrait of her above
it and a running count of both, is a file being kept, and it reads that way
over her shoulder however warm the lines are. Know Her is now the conversation
and nothing else.

Two things that were part of this screen are gone rather than moved. The
*"added to her profile (n)"* count, because a running total of things learned
about her is a counter of her, which `CLAUDE.md` forbids outright. And the
rendered portrait, because no surface asks for one any more — `portrait`
remains a backend function, routed and tested, with nothing calling it.

This still does three jobs: it's the real privacy guarantee, it fixes wrong
extractions, and — if the *moved, not humiliated* test has been held — it is
the screen he might one day show her.

---

## 7. AI functions

Four in the product; three touch this feature.

- `chat` — the conversation on Know Her. Asks ≤ 1 question per turn from
  what he just said. Receives the last 8 turns, the portrait and
  observations as his account, closed topics. Never receives categories or
  gaps.
- `extract` — raw exchange in, observations out. Registrar's prompt, no
  voice. Applies Rule B and the fourth test. Returns `closeTopic` on a skip.
- `portrait` — prose portrait of him paying attention, only from material he
  gave.

`tip` consumes the portrait as attributed context and never asks anything.

### Caps

| What | Stored (vault) | To the prompt |
|---|---|---|
| Chat turns | last 200 | last 8 |
| Observations | all he keeps | newest 40 |
| Closed topics | all | newest 8 |
| Portrait | one, ≤ 1,200 written | ≤ 1,600 |
| Observations per extraction | — | ≤ 6 |
| Her name | ≤ 40 | ≤ 40 |

---

## What must not break

- The guardrail. Notes for him, never a log of her.
- Instant-try: the app is fully useful with an empty portrait.
  Personalization is enrichment, never a prerequisite.
- The four-function pattern and regeneration diversity.
- Rule 3 of `spec-intimacy.md`.
- No plaintext at rest anywhere but the unlocked device.

## Out of scope

- Any question about her sexual history, mental health, past relationships,
  family, or finances.
- Anything she inputs. Dual-user mode remains deferred.
- Scoring, rating, or trend-tracking of her moods. No graphs, ever.
- Profile completeness UI of any kind.

---

## Validated vs reasoned

Tested: the vault round-trip, wrong-code failure, wipe-outranks-in-flight
write and queued replay; wrap/unwrap and that the unwrapped key is
non-extractable; merge and CAS-conflict cases; the consent gates; the AI chip
on every generated component; no body in any log; the schema bounds (name,
portrait, observations, closed topics, history); the prompt invariants (no
name or portrait leaks into the cached system block; the attribution rule
present and last); the extract schema (`said | inferred`, source, category
enum, `closeTopic`); RLS own-row only; deletion to zero rows. Judged by the
live eval: attribution and moved-or-humiliated over seeded personas.

Reasoned only: the generous/exploratory balance and whether generous
questions alone would build a slower but better portrait; whether the lock
being on by default reads as protective or as suspicious on first run (the
correct default either way; the copy is what's untested); whether he ever
shows her the portrait; whether 40 observations is enough context or too
much. No real couple has used it.
