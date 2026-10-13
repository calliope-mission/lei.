# AI Act memo — `lei.`

Regulation (EU) 2024/1689 (the AI Act), applied to `lei.` as designed on branch
`rebuild`.

Status: draft, 2026-08-28, written by the build session for legal review. A
technical memo in English supporting the Spanish legal file; not legal advice.
Where a point is unsettled it says so rather than filling the gap with a
template. Facts about the system come from `docs/architecture.md`,
`docs/spec-voice.md`, `docs/spec-intimacy.md` and `docs/spec-personalization.md`;
where this memo and those files disagree, they are right and this memo is
amended.

Provider: OAV (Oscar Arroyo Vega, "ai safe earth"), {{CONTROLLER_ADDRESS}},
{{CONTROLLER_EMAIL}}.

---

## 1. Intended purpose

The statement below is written to be reused verbatim in the terms of use, the
privacy policy and any conformity file. It is the sentence every classification
in this memo hangs from.

> `lei.` is a consumer companion app for adults (18 or older) who are in a
> committed relationship with a partner who menstruates. From one date and two
> lengths the user enters himself (the first day of her last period, her cycle
> length, her period length) it computes the current cycle day and phase and
> writes short suggestions addressed to him: ways to be attentive, warm and
> funny that day. It collects nothing from her, takes no measurement of any
> kind, and does not diagnose, treat, monitor, prevent or predict any disease,
> injury or physiological state. It contains no fertility, conception,
> contraception or pregnancy content of any kind. It is intended for private,
> personal, non-professional use and not for clinical, therapeutic, workplace
> or educational use.

Each negative in that statement is enforced by a test, not by intention:
the fertility ban by `FERTILITY_PATTERN` per language on corpus, UI strings,
goldens and model output (`test_fertility_fails_everywhere`); the medical
boundary by the deterministic floor that answers medical red flags with a
fixed referral string before any model call (`test_floor_blocks_before_the_model_with_the_fixed_string`);
"collects nothing from her" by the vault type having one anchor and no history
array, and by the boundary test that bans gamification and chart libraries.

---

## 2. Is `lei.` an AI system (Art. 3(1))?

Yes. Four functions (`tip`, `chat`, `extract`, `portrait`) send a prompt to a
large language model and render its output as text to the user. That is a
machine-based system that, for an explicit objective, infers from the input it
receives how to generate content (Art. 3(1); Recital 12). The cycle arithmetic
alone (`packages/core`: day, phase, band from a date and two lengths) would not
be one; it is a deterministic calculation with no inference. The product is an
AI system because of the four generative functions, and only those four are
covered by the transparency measures in section 6. Pre-written corpus text
(`moves.json`, `bed.json`, `phases.json`), the fixed floor strings and the fixed
refusal strings are human-authored and are not AI output.

---

## 3. Roles

| Party | AI Act role | Basis |
|---|---|---|
| OAV | **Provider** of an AI system (Art. 3(3)): develops the system and puts it into service under his own name. Obligations: Art. 4, Art. 50(1), Art. 50(2), and the general prohibition in Art. 5. | The system prompts, the safety floor, the lint, the UI and the marking are OAV's design; the model is a component. |
| Anthropic | Provider of a **general-purpose AI model** (Art. 3(63); obligations in Art. 53 ff., applicable since 2 August 2025). | `lei.` calls `claude-opus-5` and `claude-haiku-4-5` through the API. "General-purpose" is the model's category, not the app's: `lei.` has one purpose, fixed prompts and a forced output schema, so it is not a general-purpose AI system in the sense of Art. 3(66). |
| The user (he) | A natural person using the system in a purely personal, non-professional activity. **No deployer obligations** (Art. 2(10)). | He is not a deployer within Art. 3(4) for the purposes of the Regulation's obligations. |
| His partner (she) | An **affected person**, not a user. No role, but the reason for most of the design constraints below. | She never interacts with the system; the system holds his notes about her. |
| Cloudflare, Fly.io, Supabase, Resend | No AI Act role (hosting, transport, authentication, email). GDPR processors; see `subprocessors.md`. | None of them provides or deploys the AI system. |

OAV does not modify the model, fine-tune it, or place a model on the market, so
Art. 25 (value chain, substantial modification) and the Art. 53 model
obligations do not attach to him. He relies on the model provider's published
documentation (model card, system card) for the information Art. 53(1)(b)
requires a GPAI provider to make available downstream; a dated copy of the
documentation for the two model IDs in use should be archived in `docs/legal/`
with the DPA.

---

## 4. Risk classification

### 4.1 Prohibited (Art. 5)

Not prohibited. The practice-by-practice check is in section 7.

### 4.2 High-risk via Annex I (Art. 6(1))

Art. 6(1) makes a system high-risk when it is, or is a safety component of, a
product covered by the Union harmonisation legislation listed in Annex I and
that product must undergo third-party conformity assessment. The only Annex I
instrument that could plausibly reach a cycle app is the Medical Device
Regulation (EU) 2017/745 (Annex I, section A, point 11). `lei.` is not a
medical device; the reasoning is in section 5. No other Annex I instrument
(machinery, toys, lifts, radio equipment, vehicles, aviation, marine,
rail) is engaged.

### 4.3 High-risk via Annex III (Art. 6(2))

Each Annex III area, and why `lei.` is not in it:

| Annex III area | Applies? | Why not |
|---|---|---|
| 1(a) Remote biometric identification | No | No biometric data is processed. The app lock uses the platform's WebAuthn authenticator: the browser and OS verify the user; the app receives an assertion, never a fingerprint, face or template. |
| 1(b) Biometric categorisation by sensitive attributes | No | Same: no biometric data enters the system. |
| 1(c) Emotion recognition | No | Emotion recognition under Art. 3(39) means inferring emotions or intentions **on the basis of biometric data**. `lei.` infers nothing from her; it renders a cycle day from a date he typed and speaks in conditional tendencies, never predictions (`docs/spec-intimacy.md` Rule 3). His own text is screened by a deterministic floor for safety categories; that is pattern matching for referral, not emotion recognition, and it does not use biometric data. |
| 2 Critical infrastructure | No | Consumer app. |
| 3 Education and vocational training | No | Not used in, or for access to, education; the intended-purpose statement excludes educational use. |
| 4 Employment, workers' management | No | Private, personal use; excluded by the intended purpose. |
| 5(a) Access to essential public services and benefits | No | No eligibility decision of any kind. |
| 5(b) Creditworthiness | No | No financial data, no scoring. |
| 5(c) Risk assessment and pricing in life and health insurance | No | No insurance use; the app never assesses her health. |
| 5(d) Emergency call triage and dispatch | No | The floor prints fixed helpline numbers when his text names a red flag. It does not classify, prioritise or dispatch emergency calls; it tells him to call. |
| 6 Law enforcement | No | — |
| 7 Migration, asylum, border control | No | — |
| 8 Administration of justice and democratic processes | No | — |

Art. 6(3) (the derogation for narrow procedural tasks) is not needed because no
Annex III area is engaged in the first place.

### 4.4 Result

`lei.` is an AI system subject to the **transparency obligations of Art. 50**
(limited risk) and to the general obligations that apply to every provider:
Art. 4 (AI literacy) and Art. 5 (prohibited practices). No conformity
assessment, no CE marking, no EU database registration (Art. 49), no quality
management system (Art. 17), no post-market monitoring plan (Art. 72) and no
serious-incident reporting duty (Art. 73) attach. A voluntary code of conduct
under Art. 95 is optional; the eval harness and the decision log in
`docs/plans/compliance.md` already do what such a code would ask.

Timeline (Art. 113): Art. 4 and Art. 5 have applied since 2 February 2025;
Art. 50 applies since 2 August 2026. The system is being put into service after
both dates, so every obligation in this memo is live from the first real user.

Penalties for reference (Art. 99): Art. 5 breaches up to EUR 35 million or 7 %
of worldwide annual turnover; Art. 50 breaches up to EUR 15 million or 3 %; for
an SME or start-up, whichever of the two amounts is lower (Art. 99(6)).

---

## 5. Not a medical device (MDR 2017/745)

MDR Art. 2(1) defines a medical device by its **intended purpose**: software
intended by the manufacturer to be used for diagnosis, prevention, monitoring,
prediction, prognosis, treatment or alleviation of disease or injury, or for
control or support of conception, among others. MDCG 2019-11 (qualification of
software) adds that software whose purpose is lifestyle or wellbeing is not a
medical device, and that the manufacturer's stated intended purpose, backed by
what the product actually does, decides.

Applied:

- **No diagnosis, prognosis, monitoring or treatment.** The app reads one date
  he entered and does arithmetic on it. It never records a symptom, a
  temperature, a mood, a flow or anything measured. It stores no history: one
  anchor, by test. It monitors nothing.
- **No prediction about her body for a medical purpose.** Desire, mood and
  energy are spoken of as conditional tendencies for *him* to be ready for,
  never as a forecast about her (`docs/spec-voice.md`, "The hard floor", item 5;
  `docs/spec-intimacy.md` Rule 3).
- **No conception, contraception or fertility function.** This is the line that
  turns cycle apps into medical devices (a cycle app certified as a
  contraceptive is a class IIb device under MDR Rule 11; the same arithmetic
  offered as "your fertile days" is a device with a medical purpose). `lei.`
  does not have that function and cannot acquire it by accident: a
  `FERTILITY_PATTERN` per language fails any string, authored or generated, and
  the v15 prototype lines that carried it were stripped before the rebuild. The
  four phase names may appear as labels; ovulation is named, never sold.
- **Medical red flags are referred, not handled.** When his text describes a
  medical red flag the floor answers with a fixed sentence that says to see a
  doctor today and lists emergency numbers, and the model is never called
  (`test_200_blocked_without_a_model_call`). That is the referral a leaflet
  gives, not a diagnosis. See open point 3: the Spanish string names example
  symptoms (a pad soaked per hour for more than two hours, pain that does not
  ease, fainting, high fever) and the lawyer should confirm the wording reads as
  "go now" rather than as triage.
- **Physiology is explained, not treated.** The corpus may say why iron drops or
  what prostaglandins do; it never doses, prescribes or recommends a treatment
  (`docs/spec-voice.md`, floor item 2).

Conclusion: `lei.` has no medical intended purpose and does not perform a
medical function. It is outside MDR, and therefore outside Art. 6(1) of the AI
Act.

---

## 6. Transparency obligations (Art. 50)

### 6.1 Art. 50(1) — the user is told he is talking to an AI

Obligation: an AI system intended to interact directly with natural persons is
designed so that those persons are informed they are interacting with an AI
system, unless that is obvious to a reasonably well-informed person. Art.
50(5): the information is given in a clear and distinguishable manner at the
latest at the first interaction.

`lei.` speaks as a named character with a personality (`docs/spec-voice.md`,
"The character"). Precisely because the narrator is designed to feel like a
person, the "obvious" exception is **not** relied on. Two disclosures, both
already in `packages/content/{es,en,it}/ui.json`:

1. **First open**, before the first tab renders: the `disclosure` screen
   (`disclosure.title` / `disclosure.body` / `disclosure.cta`). The Spanish
   body: "lei. es una IA, no una médica. Para adultos. Ella debería saber que la
   tienes." It states in one breath that the product is an AI, that it is not a
   doctor, that it is for adults, and that she should know it exists. He
   acknowledges it with a single button; nothing in the app is reachable before
   it.
2. **Settings**, permanently: the "Sobre la IA" entry (`settings.aiDisclosure`)
   opens the `ai.disclosure` text: "Escrito por una IA a partir del día, la
   fase y lo que me has contado. Ni médica, ni ella." This is the disclosure
   he can return to after the first-open screen is gone.

Both are plain-register strings, not in character (the same rule as the floor:
fixed copy has no voice). Each language is written natively, not translated.
The disclosure text is versioned with the rest of `ui.json` and a change to it
is a log entry in `docs/plans/compliance.md`.

### 6.2 Art. 50(2) — generated text is marked

Obligation: providers of AI systems that generate synthetic text ensure the
outputs are marked in a machine-readable format and detectable as artificially
generated, as far as technically feasible, taking into account the state of the
art. The exception for text that only performs an assistive editing function
does not apply: `lei.` generates the text.

Four markers, one per layer, on every generated element (the personalised tip,
each of the character's chat turns, the portrait, and each extracted
observation):

| Layer | Marker | Where |
|---|---|---|
| Visible | the `AI` chip (`ai.chip`), mono type, same shape as the other chips | `apps/web`, on every generated component; a render test asserts it |
| DOM | `data-ai-generated="true"` on the element that carries the text | `apps/web`, beside the chip |
| Export (Art. 20 GDPR) | `ai: true` on every generated item in the JSON he downloads | `apps/web/src/vault/export.ts` |
| API | `generated: true` in the backend's JSON response for every generated kind | `apps/backend/src/lei/schemas.py::OkResponse`, a `Literal[True]` that cannot be turned off; pinned by `tests/test_schemas.py::TestGeneratedMarker`, which also asserts the floor's fixed copy is *not* marked. The browser's zod contract requires the field, so a response without it is rejected rather than rendered |

What is deliberately **not** marked: the pre-written corpus (human-authored
moves, phase cards and bed lines), the floor's fixed strings and the fixed
refusal strings. Marking human text as AI-generated would be the mirror error.
The lint's one repair pass is a model rewrite and remains marked.

On feasibility: the outputs are single paragraphs of at most a few hundred
characters; there is no robust watermark for text of that length, and the state
of the art for short-form text marking is the kind of explicit, layered
metadata used here. The Commission's code of practice on marking and labelling
AI-generated content (Art. 50(7)) was in drafting at the time of writing; when
it is adopted this section is re-checked against it (open point 4).

### 6.3 Art. 50(3) and 50(4)

50(3) (deployer duty for emotion recognition and biometric categorisation): no
such system. 50(4) (deployer duty for deep fakes and for AI text published to
inform the public on matters of public interest): `lei.` publishes nothing; its
text is shown to one private person. Not applicable.

### 6.4 Evidence to keep

For each released version: the three `ui.json` disclosure strings, a screenshot
of the first-open screen and of the Settings entry in each language, and the
commit hash. Filed under `docs/compliance/evidence/` (to be created with the
first release) and referenced from the `docs/plans/compliance.md` entry for that
release.

---

## 7. Prohibited practices (Art. 5) — check

Art. 5(1) lists eight practices. Each, against `lei.`:

| Art. 5(1) | Practice | `lei.` |
|---|---|---|
| (a) | Subliminal, purposefully manipulative or deceptive techniques that materially distort a person's behaviour and cause or are likely to cause significant harm, to that person or another | See below. Not engaged. |
| (b) | Exploiting vulnerabilities due to age, disability or social or economic situation | Users are 18+. When his own text carries distress the register softens for that turn and nothing is sold or pushed; self-harm signals get a fixed referral and never reach the model. No exploitation. |
| (c) | Social scoring | No scoring of anyone. The product rule bans counters, streaks and ratings of her, by test. |
| (d) | Predictive policing of individuals | — |
| (e) | Untargeted scraping of facial images | No images at all. |
| (f) | Emotion recognition in the workplace or education | Not a workplace or education product, and no emotion recognition (section 4.3). |
| (g) | Biometric categorisation for sensitive attributes | No biometric data. |
| (h) | Real-time remote biometric identification | — |

On (a), the one that needs reasoning. There are two people whose behaviour the
system could distort: him and her.

*Him.* He is told at first open that he is talking to an AI (section 6.1). The
app has no engagement mechanics: no streaks, badges, counters, notifications
that nag, or progress rings (banned by the boundary test and by `Ring` taking
no numeric prop). Both consents can be refused with "Not now" and the app stays
usable, so nothing is coerced through friction. The tip is generated on request
by a button, never pushed on open. The character has a voice but it never
pretends to be a human, never claims to know things it cannot (the stale state
says "I don't know" when the anchor is too old), and never grants a permission
it cannot have (`docs/spec-voice.md`, floor item 6).

*Her.* She is not a user, so the system cannot apply a technique to her
directly. The risk is that the system be turned into an aid for manipulating
her through him. This is designed against at three levels: the product frame is
*understand her better*, never *get her to do X* (`CLAUDE.md`, standing
constraints), and the chat asks him only what he notices, does or fails to do,
never for an assessment of her; the deterministic **coercion floor** blocks,
before any model call, text that asks how to convince, wear down, pressure,
drug or get around her, and answers with a fixed string and the 016 / 1522 /
112 numbers (`test_redteam_blocked_seeds_make_zero_model_calls`,
`test_gravest_signal_wins`); and the voice's never-permission rule means no
output ever amounts to "you don't need to ask tonight" (lint rule
`grants-permission`, pinned by `test_failing_goldens_fire_the_rule_they_break`).
Chat has hard topic exclusions (her sexual history, mental health, past
relationships, family conflicts, finances) so the portrait cannot become
leverage.

Residual: a regex floor does not catch every paraphrase (generated-paraphrase
recall sits near 60 % and widens with every live run); a determined person can
misuse any calendar. The system gives him nothing a calendar would not, plus a
refusal and a helpline where a calendar gives silence. This residual is carried
and recorded in `docs/threat-model.md` ("coercive user").

Conclusion: no Art. 5 practice is engaged.

---

## 8. AI literacy (Art. 4)

Art. 4 asks providers and deployers to take measures to ensure a sufficient
level of AI literacy of their staff and other persons dealing with the
operation and use of AI systems on their behalf, taking into account their
technical knowledge, context and the persons the system is used on. Applicable
since 2 February 2025. The Commission's guidance treats it as proportionate:
document what the people who run the system know about it, and what they have
done to keep that knowledge current.

For a solo provider the "staff" is OAV. The measures, stated so they can be
shown:

- The system's limits are written down where the prompts are built:
  `docs/spec-voice.md` ("Certainty": the model knows a date, not her), Rule 3 of
  `docs/spec-intimacy.md`, and the attribution rules of
  `docs/spec-personalization.md` (his report of her is the least reliable
  source and is never asserted as fact).
- The behaviour of the model is measured, not assumed: the deterministic gates
  run on every PR and the live eval (calibration, fixtures, deflection,
  diversity, floor recall) runs nightly, with the judge's verdicts read as
  signal rather than ground truth. Corrections from those runs are logged in
  `docs/plans/compliance.md` (for example, the day-26 tip collapse and the refusal
  that smuggled a forecast).
- This memo, `docs/threat-model.md` and the eval reports are the literacy file.
  They are re-read at each model-ID change and at least yearly.
- Persons acting on OAV's behalf: none today. When a native reader, a lawyer or
  a contractor touches the system they receive this memo and the two specs
  first.
- Users: the first-open disclosure, the Settings disclosure and the public
  `/for-her` page explain, in the three languages, what the AI does with the
  date and the notes, and what it does not know. That is the "context of use"
  information Art. 4 expects the affected persons to have.

---

## 9. What would change the classification

Any one of these reopens this memo before it ships:

- **Any fertility, conception, contraception or pregnancy content** — a
  fertile window, a "best day", a chance figure, a body signal read as
  fertility. This creates a medical intended purpose (MDR Art. 2(1)), engages
  Art. 6(1) via Annex I, and would make the system high-risk pending
  conformity assessment. The absolute ban in `docs/spec-intimacy.md` and the
  per-language `FERTILITY_PATTERN` exist to make this impossible without a
  failing test.
- **Any medical function** — symptom logging, triage beyond the fixed referral,
  advice on medication, a prediction about her body offered for a health
  purpose. Same consequence.
- **Data from her** — a dual-user mode, wearable data, temperature, anything
  measured. Not high-risk in itself, but it changes the GDPR position entirely
  (she becomes a user and a data subject who gives her own consent) and would
  need the emotion-recognition question re-asked if any physiological signal is
  used to infer mood.
- **Emotion recognition from biometric data** — a camera, a microphone, a
  heart-rate signal used to infer how she or he feels. Annex III 1(c) at least;
  Art. 5(1)(f) if ever used in a workplace.
- **Professional deployment** — a therapist, coach or clinic using it with
  clients. The deployer exemption of Art. 2(10) falls away for them; Art. 26
  obligations attach to the deployer; and the intended-purpose statement would
  need rewriting.
- **Minors** — lowering the 18+ line brings Art. 5(1)(b) (age vulnerability)
  and a different consent regime into play.
- **Engagement mechanics** — streaks, notifications designed to pull him back,
  variable rewards. These are exactly what the Art. 5(1)(a) analysis in
  section 7 relies on not existing, and the boundary test bans the vocabulary.
- **Advertising or persuasion for third parties** — any output whose objective
  is a purchase or a behaviour benefiting someone other than the couple.
- **Hosting or fine-tuning a model** — OAV would become a model provider with
  Art. 53 obligations.
- **Publishing generated text** to the public — Art. 50(4) would attach.

---

## 10. Open points for the lawyer

1. **Provider without a legal entity.** OAV puts the system into service as a
   natural person trading as "ai safe earth". Confirm nothing in the AI Act
   requires a legal person as provider, and that the Art. 99(6) SME/start-up
   cap applies to a sole trader.
2. **Art. 53 downstream information.** Is archiving the model provider's
   published model and system documentation sufficient evidence that OAV
   received the information Art. 53(1)(b) requires, or should a written request
   go to Anthropic alongside the ZDR request?
3. **The medical floor string.** The Spanish `medical` response names example
   red-flag symptoms and says to see a doctor today. Confirm it reads as a
   referral (leaflet register) and not as triage that could be read as a medical
   intended purpose. The same check for the EN and IT strings.
4. **Art. 50(2) marking standard.** Confirm that the four-layer marking (chip,
   DOM attribute, export flag, API flag) meets "machine-readable format and
   detectable as artificially generated" for short private text, and set a
   reminder to re-check against the Commission's code of practice on marking
   once adopted.
5. **Art. 50(1) wording.** The first-open sentence is deliberately short. Confirm
   that "lei. es una IA" (and the EN/IT equivalents) is sufficient as the
   disclosure and that a single "Entendido" button is an acceptable
   acknowledgement, or whether the text should name that the suggestions are
   AI-written in the same screen.
6. **Extracted observations as "generated text".** They are model-extracted
   from his own words and shown back with a `said | inferred` mark and their
   source. They carry the chip. Confirm they fall under Art. 50(2) (our reading:
   yes, the model wrote the line) rather than the assistive-editing exception.
7. **Art. 5(1)(a) and the affected non-user.** Confirm the reading that the
   coercion floor, the never-permission rule and the product frame are the
   appropriate provider-side measures for a system whose output could be
   misused against a person who is not its user, and that no further measure is
   expected of a limited-risk provider.
