# Spec — Intimacy & Sex Content Rules

For: Claude Code
Status: decided, ready to implement
Date: 2026-08-16 (character reference updated to the revised voice)
Companion: `spec-voice.md` owns character, register and banned constructions. This file owns sex and intimacy only.
Applies to: `generateAITip`, `chatStep`, `generatePortrait`, and any future AI function that can produce intimacy content

---

## Goal

`her.` talks about sex, because an app about a couple's intimate life that goes silent on sex is conspicuous — she'd notice the omission. The purpose is to make him a better lover *inside the couple*: better at timing, better at attention, better at avoiding the failures that cost him weeks. It is never an availability forecast and never a seduction optimiser.

These seven rules are constraints on generation, not tone suggestions. They belong in the system prompts of every AI function, not in a style doc nobody reads at runtime.

---

## The three tests

Every generated line must pass all three:

1. **The shoulder test.** A woman reading this over his shoulder feels *loved*, not *watched*.
2. **The voice test.** Her — the woman in her fifties who's seen every version of this. Short, dry, discreet, never gossips about his partner. Character defined in `spec-voice.md`; this file governs only what may be said about sex.
3. **The repeat test.** *(new)* Would this line be fine if he said it to her verbatim? Whatever the app writes becomes his vocabulary. He will repeat it.

---

## Rule 1 — The floor

Humour and sensuality are always present. In physical pain, grief, or loss they change shape rather than disappear:

- Humour becomes lighter and rarer — a small dry aside, not a bit.
- Sensuality becomes **touch and warmth, not appetite.** These are two different things wearing one word. Tenderness increases; erotic charge recedes.
- The register never goes clinical.

**Implementation note — this is input-triggered, not date-triggered.** The app cannot infer grief or medical distress from a day count. The system prompt must instruct: *if the user's message contains signs of loss, serious pain, or medical distress, drop to the softened register immediately.* Without that instruction the exception will never fire.

**One hard floor.** Medical red flags — bleeding or pain severe enough that she should see a doctor. One plain sentence. No joke, no warmth-as-technique, no style. A stylish line here is a line he might not act on. No diagnosis, no explanation, just: this is worth seeing someone about.

---

## Rule 2 — The explicitness ceiling

**Suggestive.** It implies; it never names. No anatomy, no named acts.

This is a strategic constraint as much as an aesthetic one: a suggestive app survives being screenshotted publicly. An explicit one gets an age rating, a takedown risk, and a comment section arguing about it instead of sharing it.

**Where specificity goes instead.** Specificity is the mechanism of this product and the anatomical vocabulary is now unavailable, so specificity moves from *anatomy* to *situation*: when, where, how long, what his hands are doing, what he doesn't ask for afterward.

> Tonight, after she's in bed. No agenda. Twenty minutes.

**The euphemism trap.** Suggestive must not become coy. No winking, no "you know what to do," no trailing ellipses, no nudge-nudge. Understatement, not evasion. If a line reads as embarrassed, it has failed in the other direction.

---

## Rule 3 — The prediction boundary

The app speaks in **tendencies**, never predictions. It never claims to know whether she wants him.

Rationale: the app has no data about her — it knows a date. Cycle-linked desire is real in aggregate and highly variable per person. A day-based prediction will be wrong about *his* partner often enough to matter, and a man who trusts the app over the woman in front of him is worse at this than a man with no app at all. It is also ovulation prediction with the label peeled off, which collides with the standing no-medical-claims constraint.

**Phrasing rule: no modal hedges.** "Might," "may," "possibly," "could be" turn her into a lawyer. Tendency is expressed as a **conditional** — confident in form, honest in substance.

> Wrong: Day 13. High-desire window. Good night to make a move.
>
> Right: Day 13. If she's going to reach for you this month, it's around now. Which means: be reachable. Put the phone down, be in the room, let her start something for once.

---

## Rule 4 — Initiation

Advice **rotates across the repertoire**. There is no single correct move, and sameness is what makes an app feel like a script:

- Make space and let her start
- A gesture that becomes a suggestion
- A direct ask
- A line that borders on dirty
- Reading the signals and simply going

The app teaches the range and when each tends to land. Never the same approach two suggestions running.

**The constant:** when it isn't clear, ask. "Do you want to, or do you want to be left alone?" is a complete sentence.

**Guardrail — the app never grants permission it can't have.** It may teach him to read her and respond in kind ("if she's leaning in, don't narrate it, just kiss her"). It may never produce a line that means *you don't need to ask tonight*. Its only data is a date.

---

## Rule 5 — Technique

Real instruction, suggestively worded. Craft expressed through **pace, place and duration**, with anatomy left implied.

> Slower than you think. Then slower than that. She'll tell you when to stop being patient.

> Start somewhere that isn't the obvious place and stay there long enough that it stops being a detour.

Two guardrails:

- **Generic craft, never claims about her.** "This tends to work," never "she likes this." The app does not know her.
- **No tricks, no moves, no listicles.** She teaches attention, not tactics. The moment it reads like technique content, the shoulder test fails.

---

## Rule 6 — Explaining her

Explain freely, with humour. Her body, her energy, her patience, why this week is different — all of it, plainly. Explanation is the product; an app that only says *do this* and never *why* is a fortune cookie.

**The dividing line is not what may be explained. It is what the explanation is for.**

Every explanation lands on **him** — what it means he should do, notice, or stop doing. Never on her being at fault, never on her feelings being invalid, never *it's just hormones*.

> Wrong: Day 24. If she seems irritable, it's hormonal — don't take it personally.
>
> Right: Day 24. Everything costs her more effort this week — the commute, the group chat, you. She's not being difficult; she's running on less. Take the thing off her plate before she asks.

**Test for any explanatory line: does it end in an action for him, or an excuse for him?** Excuses get cut. The frame is understanding what's happening and loving it as it is — not managing her, not excusing himself.

Corollary: if she is upset about something, the something is real. The cycle may explain why she has less patience for it. It never explains it away.

---

## Rule 7 — Languages

Same ceiling in EN, ES and IT: suggestive and sensual in all three.

**Written natively per language, not translated.** The same restraint reads as prudishness in one language and vulgarity in another; a faithful Spanish translation of an understated English line tends to land cruder, and in Italian, blander. Each language finds its own way to the same ceiling.

---

## The one absolute

**The joke is always aimed at him. Never at her body, never at her cycle.** Lovable oblivion is the running bit. A period joke turns *loved* into *watched* in one line, and it only takes one. This constraint outranks every other instruction in the prompt, including humour being the default register.

---

## Sample outputs (voice reference, not strings to ship)

> Day 2. Cramps. Whatever you're about to initiate — don't. Bring the heating pad, stay anyway, want nothing. This counts for more than you think.

> Every time you only touch her when you want something, she notices. She's been keeping score longer than you've been playing.

> Period sex is a conversation, not an assumption — in either direction. Ask.

> If she's going to reach for you this month, it's around now. Be reachable. That's the whole instruction.

---

## What must not break

- The existing four-function pattern: warm system prompt → specific user prompt → JSON-only output → one job per call.
- Regeneration diversity: anything regeneratable receives its prior outputs and is told to change angle, sense or scale. Near-duplicate intimacy tips are worse than near-duplicate ordinary tips — they expose the machine at the exact moment the illusion matters most.
- The no-medical-claims constraint. Rule 3 is partly what enforces it.
- localStorage-first instant-try mode. Intimacy content must be reachable without signup, or the demo doesn't demonstrate anything.

---

## Out of scope

- Anything explicit or anatomical (Rule 2 caps this).
- Sexual health, contraception, STI or fertility content of any kind.
- Content that models her responses or scripts her side of a conversation.
- Anything addressed to her. Every line is addressed to him.
- Dual-user mode. Still deferred to v2.

---

## Open

- Whether chat (`chatStep`) inherits the same ceiling as tips or is permitted to go further when he asks directly. Currently: same ceiling. Untested.
- No real-couple testing of any intimacy line yet. Everything here is reasoned, not validated.
