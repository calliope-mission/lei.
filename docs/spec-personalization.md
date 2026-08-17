# Spec — Personalization

For: Claude Code
Status: designed, not validated. Highest-risk feature in the product.
Date: 2026-08-16
Companions: `spec-voice.md` (character, register), `spec-intimacy-content-rules.md` (sex content), `brand.md` (guardrail)

---

## Goal

Recommendations get better when the app knows something about this particular
couple. It learns by conversation, over time, the way anyone learns about a
friend's marriage — never by a form.

## What this feature actually is

**A portrait of him paying attention. Not a record of her.**

The same facts can be either object. The difference is what the artifact reads
as when she finds it, and she will find it.

> **The test, applied to every stored line and every generated question:**
> if she read this, would she be moved or humiliated?

Moved survives. Anything else is cut. There is no third category.

This is the only surface in the app that contains information *about her*,
which makes it the one place the standing guardrail can break. It does not get
an exception; it gets stricter handling.

---

## 1. Elicitation — a conversation, not a questionnaire

No onboarding form. No profile completeness meter. No "finish setting up."
No question quota. She's curious the way a friend is curious: in the flow of
talking, about the thing you just said.

**The rule that replaces a cap: questions follow the conversation, never the
schema.**

A question is allowed when it follows from what he just said. A question is
forbidden when it exists to fill a gap in the portrait. There is no
gap-filling logic, no "still missing" state, no field-empty trigger. He can
feel the difference between curiosity and harvesting even when he can't name
it, and harvesting is the thing that makes the app feel like it wants
something from him about her.

Practically: `askPersonalization` receives the current exchange and generates
from it. It never receives a list of unfilled fields.

**Two kinds of question, roughly half and half**

*Exploratory* — follows his thread, learns something:

> "What does she do when she's had a bad day and hasn't said so yet?"
>
> "What did you actually do that time it went well?"

*Generous* — collects nothing, and is the point of the feature:

> "When did you last see her genuinely delighted about something?"
>
> "What's something she does that you stopped noticing?"

The generous question is an intervention, not extraction. He answers, and the
answering **is** the product — it puts him back in front of something good
about her. Whatever the portrait gains is a side effect.

This is also what guarantees the moved-not-humiliated test: a portrait built
substantially from generous questions can only read as affectionate.

**Shape**

She asks what he **notices, does, or fails to do** — never for an assessment
of his partner.

> Good: "What does she do when she's tired but won't say it?"
>
> Bad: "How would you describe her moods?"

Behaviour is more useful context than adjectives anyway.

**Where it lives.** Chat. The tip surface stays an answer and never asks
anything — see `spec-voice.md`. Note the tension with her character there:
she doesn't interrogate. This is a separate permission and it holds only as
long as the questions are responsive. If a session ever reads as an interview,
the rule above was broken.

**Hard topic exclusions.** No question about her sexual history, her mental
health, her past relationships, her family conflicts, her finances, or
anything he'd have to betray a confidence to answer.

## 2. Blocking and deflection

If he skips, deflects, changes subject, or answers thinly:

- **That thread closes.** Not deferred, not rephrased later, not retried in a
  future session. Closed.
- The next question comes from a **different area entirely** — and not
  immediately. Never in the same session.
- No acknowledgement of the skip. No "no problem!", no "we can come back to
  this." Silence is the respectful response, and it's also in character.
- Store the closure so the generator can see it. `avoidTopics` goes into the
  question-generation prompt as a hard exclusion.

**Why this is strict:** an app that rephrases and returns is an app that
wants something from him about her. That is the exact feeling the entire
product is built to avoid, and it only takes one instance to establish it.

---

## 3. Memory architecture — extraction, not accumulation

Three layers. Only the third reaches the recommendation prompts.

**Layer 1 — raw.** What he actually typed. Local only. Never sent to the model
after the turn it belongs to. Kept so he can see it and delete it, not used as
context.

**Layer 2 — extraction.** A separate AI call, one job, run after a personalization
exchange. Converts raw text into structured observations. It does not
recommend, does not interpret her, does not adopt his adjectives.

Each observation stores: the observation, the source (what he said, in
compressed form), the date, and whether he stated it directly or the app inferred it.

**Layer 3 — the portrait.** Compact — target a few hundred tokens, hard cap
enforced. This is what composes into `generateAITip` and `chatStep`. When it
exceeds the cap, oldest and least-referenced observations age out rather than
the context growing.

**Why not just pass the transcript:** it grows without bound, it costs more
every month, it drifts, and — the real reason — it carries his framing forward
as fact. See the next section.

---

## 4. Attribution — the two rules that keep this honest

**Rule A. Attributed, never asserted.**

The app now has data, but the data is *his report* of her, which is the least
reliable source available. He thinks she's fine; she left the room twenty
minutes ago.

> Right: "You've said she goes quiet before she says anything's wrong."
>
> Wrong: "She goes quiet before she says anything's wrong."

Attribution keeps the source visible, keeps him the author of the claim, and
stops the app from asserting knowledge it borrowed. It also happens to be
better copy — it sounds like someone who was listening.

**Rule B. Never repeat his framing back as fact.**

He writes *"she's been cold lately."* Naive personalization builds every
subsequent recommendation on *she is cold* — and the app spends the next year
agreeing with his worst read of his partner. A grievance amplifier with a
serif typeface.

Extraction converts complaint into observation, or drops it:

> He said: "she's been cold lately"
>
> Stored: "He's noticed less warmth than usual and it's bothering him." —
> a fact about his experience, which is true, rather than a verdict on her,
> which isn't the app's to make.

The extraction prompt must be explicit: **never adopt his adjective for her.**
Negative characterisations of her are stored as his experience or not at all.

**Rule C. Desire is still never predicted.** Personalization does not lift
Rule 3 of the intimacy spec. More context does not become knowledge of what
she wants tonight.

---

## 5. Privacy and storage

**No passphrase.** Encryption is automatic and invisible: a key generated on
first run, held by the platform, never seen or managed by him. He is not asked
to set anything up before he can talk.

- **Local-first.** The portrait lives on device. If sync ever ships, it ships
  encrypted client-side and the server never holds a key.
- **Encrypted at rest** — AES-GCM via WebCrypto, non-extractable key in
  IndexedDB; platform keystore if the app is ever wrapped natively.
- **Be honest internally about what this protects.** A device-held key with no
  user secret protects the data from other apps, from cloud backups, and from
  anyone reading the filesystem. It does **not** protect against someone
  holding the unlocked phone and opening the app, because anything running in
  the app's own context can use the key.
- **Therefore the app lock is the real control** for the over-the-shoulder
  case. Biometric or device passcode on open, **on by default**, not buried in
  settings. This is the single most important privacy feature in the product
  and it should be treated as such in the build order.
- **First name or nickname only.** No surnames, no contacts access, no photos,
  no linkage to any other identity.
- **Never in analytics, logs, crash reports, or training data.** Assert this in
  code: any payload that could carry portrait content is constructed
  explicitly, never by serialising app state.
- **Delete everything** — one tap, one confirmation, actually deletes.
- **No export, no share endpoint, no cloud backup.**

**Say it in plain language at the moment it matters**, not in a settings page.
One sentence, the first time she asks him something personal: this stays on
your phone, it's encrypted, nobody sees it, delete it whenever.

## 6. He can see all of it

Every stored observation is visible, in plain language, individually
deletable. Not a JSON dump — the portrait rendered as prose, on cream paper,
in the app's own voice.

This does three jobs: it's the real privacy guarantee, it fixes wrong
extractions, and — if the *moved, not humiliated* test has been held — it is
the most shareable screen in the app, because it's the one he might one day
show her.

---

## 7. AI functions

Follows the existing pattern — warm system prompt, specific user prompt,
JSON-only, one job per call.

- `askPersonalization` — generates one question. Receives: portrait summary,
  closed topics, questions already asked, current session context.
- `extractObservations` — raw exchange in, structured observations out.
  Does not recommend. Does not interpret. Applies Rule B.
- `generatePortrait` — exists already; repoint it at the "portrait of him
  paying attention" object rather than a description of her.

Portrait composes into `generateAITip` and `chatStep` as attributed context.

---

## What must not break

- The guardrail. Notes for him, never a log of her.
- localStorage-first instant-try: the app must be fully useful with an empty
  portrait. Personalization is enrichment, never a prerequisite.
- The four-function pattern and regeneration diversity.
- Rule 3 of the intimacy spec.

## Out of scope

- Any question about her sexual history, mental health, past relationships,
  family, or finances.
- Anything she inputs. Dual-user mode remains deferred to v2.
- Scoring, rating, or trend-tracking of her moods. No graphs, ever.
- Profile completeness UI of any kind.
- Cloud sync in v1.

## Open

- Whether the generous/exploratory balance is right, and whether generous
  questions alone would build a usable portrait more slowly but better.
- Whether the app lock being on by default reads as protective or as
  suspicious on first run. It is the correct default either way; the framing
  copy is what's untested.
- Whether he ever shows her the portrait. Designed for, not evidenced.
- Everything here is reasoned. No real couple has used it.
