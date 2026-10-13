# Privacy policy — lei.

Version 2. Draft of 2026-10-09 (version 1: 2026-08-28), pending legal review. This text is not shown
to any user until that review is complete and logged in `docs/plans/compliance.md`.
The Spanish text is the canonical one; this is written natively in English,
not translated, and says the same things.

Plain register, no character: this is a legal document, not a screen of the
app. Every technical claim on this page has its source in
`docs/architecture.md` and, wherever a test can express it, a test in
`tests/boundaries.test.ts` or the backend test suite.

---

## 1. Who is responsible

Controller: Oscar Arroyo Vega ("ai safe earth").
Postal address: {{CONTROLLER_ADDRESS}}.
Contact for anything about personal data: {{CONTROLLER_EMAIL}}.

There is no data protection officer: the processing does not reach the scale
of Article 37 GDPR. Requests go to the same contact and are answered within
one month.

## 2. What lei. is, and who is who

lei. is an app for adult men in a relationship. It reads the date of their
partner's menstrual cycle, as he entered it, and suggests concrete ways to
show up well that day. He is the user. She is not: she does not open the app,
she has no account, and the app keeps nothing about her that would allow
anyone to contact her.

In this policy, "you" is him, the user. "She" is his partner, the person the
data he enters is about. There is a public page written for her at
`/for-her/en.html`, and the app makes it a condition of use that she knows
you keep it.

lei. is not a medical device, gives no diagnosis, gives no medical advice, and
contains no information about fertility, fertile windows or pregnancy.

## 3. What data exists and where it lives

### 3.1 The content: one encrypted box

Everything you enter about her and about your relationship lives in a single
encrypted structure on your device:

- her first name or nickname (40 characters at most, no surname);
- the first day of her last period, her cycle length and her period length;
- the observations the app extracts from what you tell it, each with its
  source (what you said) and its "you said it" or "inferred" mark;
- the prose portrait, the Know Her conversation (last 200 turns), previous
  suggestions and the rotation state of the moves;
- the receipts of your consents, for as long as you have no account.

It is encrypted with AES-256-GCM, a fresh initialisation vector on every
write, using a key generated on your device that the browser holds in a
non-exportable form. Without an account, this box never leaves your device.

If you add an account, the encrypted copy is synced to our server together
with the key, wrapped under a 24-character recovery code that only you hold.
The server stores the ciphertext, the wrapped key and the derivation salt. It
does not store the code and cannot derive the key: neither the server nor we
can read the content. If you lose both the code and the device, the content is
lost; the app says so before sync is turned on.

Her period date never leaves your device in the clear. The device computes
the cycle day, the phase and the band, and sends only those three values.

### 3.2 Account data

- A technical user identifier, created the first time you open the app,
  without you entering anything. It exists so that usage limits can be
  applied and so that the server only ever hands a session its own rows.
- If you add an account: your email address and, if you sign in with Google,
  the identifier and email Google passes to us. No name, phone number or any
  other data about you is collected.

### 3.3 Consent receipts

For each consent you give we store its kind, the version of the text you
accepted, the language and the time. Never the content. This is the proof
Article 7(1) GDPR requires. Without an account the receipt lives inside the
encrypted box; when you add an account it is written to the `consents` table
on the server.

### 3.4 What travels in each request to the AI

When you ask for a suggestion, write in Know Her or ask for the portrait, your
device sends, once per request:

- the cycle day, the phase and the band (never the source date);
- her first name, if you set one;
- your observations (the 40 most recent), the portrait and the closed topics;
- in the conversation, your last eight turns and the current message.

This content passes through the gateway in transit (Cloudflare), is decrypted
in the backend process (Fly.io) for the duration of the request, and is sent
to the model provider (Anthropic). The backend neither stores it nor writes it
to any log. When the answer arrives, the request content is gone from our
side.

Before it goes to the provider, the backend changes her name and other
people's names to made-up ones, and replaces addresses, phone numbers, emails
and ID numbers; the answer comes back with the real names. Detection is not
perfect, and the city, her age, her tastes and your notes do go: what the
provider receives is still personal data.

Her name never reaches the provider: it sees the same made-up name for every
user.

### 3.5 Telemetry without content

For each request the backend emits a record with: request kind, language,
model, phase, band, effort level, outcome, stop reason, four token counts,
latency in milliseconds, how many style rules fired, whether there was a
retry, and the portrait length in characters. No field in the record can hold
free text: the type forbids it and a test checks it. There is no analytics, no
crash reporter, no advertising identifier.

### 3.6 Technical logs

- Gateway: route, status code, milliseconds, whether the session has an
  account and whether a limit was applied. Never the request body.
- Backend: method, path and status code. Never the body.
- Data server: the provider's ordinary access logs.

### 3.7 What there is not

No tracking or advertising cookies. Session state and the encrypted box are
kept in the browser's local storage. No third-party script, no external font
and no external image is loaded: the page that shows her name makes requests
to nobody but us.

## 4. Why, and on what legal basis

| Processing | Purpose | Legal basis |
|---|---|---|
| Computing the day and phase, generic moves | Providing the service to you | Art. 6(1)(b) (performance of the contract) |
| Account, sync, recovery code | Getting your content back on another device | Art. 6(1)(b) |
| Sending the context to the AI and generating | Writing the suggestion, turn or portrait you asked for | Art. 6(1)(b), with the explicit consent in section 5 as an additional condition |
| Consent receipts | Being able to prove that you consented | Art. 6(1)(c) (the Art. 7(1) obligation) |
| Telemetry and technical logs | Operating the service, detecting abuse, paying the provider what is due | Art. 6(1)(f) (legitimate interest); no content, no profiling |
| Per-session usage limits | So that nobody exhausts the service for everyone else | Art. 6(1)(f) |

## 5. Her data: the honest note

Her period date is information about the health of a person who is not our
user. This is what we do and what we cannot do:

- We treat what you enter as your content, about your own relationship, and
  we process it only under your instructions: encrypt it, store the encrypted
  copy if you turn on sync, send it to the AI provider once per suggestion
  when you ask for one, and delete it when you delete it. In that role we act
  on your behalf, the way an encrypted notes service would. Your own use, at
  home and publishing nothing, sits within the household scope of Article
  2(2)(c) GDPR.
- Before the first date is saved and before the first request to the AI, the
  app asks you for two explicit, separate consents. They are yours. They are
  not hers and cannot stand in for hers: we do not know who she is and have no
  way to ask her. That is why the app asks that she knows you keep it, why
  there is a page written for her, and why the portrait is designed to be
  shown to her.
- If legal review concludes that, beyond the above, we are the controller of
  the transient processing that happens in the backend during a request, this
  policy will be amended to say so, and the measures that bound it are the
  ones already in place: end-to-end encryption at rest, no plaintext storage
  or logging, real and immediate deletion, and the model provider under
  contract.

We do not promise that no one sees the content. We promise exactly this: it
is stored in a form we cannot read, it is sent once to write the suggestion,
and it is not kept by the provider beyond its retention period.

## 6. Who else is involved

All of them are processors under contract (Article 28). Dated copies of each
contract are archived in `docs/legal/` before a single byte flows.

| Processor | Where | What it sees | Transfer |
|---|---|---|---|
| Supabase | eu-north-1 (Stockholm, EU) | Authentication (identifier, email), the encrypted box with its wrapped key, the consent receipts | Within the EEA; DPA with standard contractual clauses for support from outside |
| Fly.io | Amsterdam (EU) | The only processor that sees the content in the clear, in memory, for the duration of one request. It neither stores nor logs it | Within the EEA; DPA |
| Anthropic | United States | The content of each request (day, phase, your notes), with her name and other direct identifiers changed to made-up ones, in order to write the answer | DPA with standard contractual clauses, Module Two. We have requested zero data retention; until it is confirmed in writing, the commitment is that the provider does not keep it beyond its own retention period and does not use it to train models |
| Cloudflare | Global network; the site is served from it and the gateway runs on it | Requests in transit, including the JSON content of each request, as they pass through. It does not store bodies | DPA with standard contractual clauses |
| Resend | EU region | Only your email address, to send you the sign-in code | Within the EEA; DPA |

We do not sell data, we do not hand it to advertisers, and there is no other
recipient. If an authority required the content from us, what we could hand
over is ciphertext without the key.

## 7. How long

| Data | Period |
|---|---|
| The encrypted box | Until you delete it. Deletion is immediate and real: there is no bin and no grace period |
| Account with email | Until you delete it from Settings |
| Session without an account | Removed from the server after 30 days of inactivity; it holds no content rows |
| Consent receipts | For as long as the account exists; deleted with it |
| Telemetry and technical logs | 30 days at most |
| Content sent to the model provider | We do not keep it. The provider does not keep it beyond its retention period; zero retention requested |

## 8. Your rights

You exercise them from the app, without asking us:

- **Access and portability** (Arts. 15 and 20): Settings, "Export my data".
  A JSON file with the decrypted content is built on your device; items
  written by the AI carry the mark `ai: true`.
- **Rectification** (Art. 16): every observation is visible, editable and
  deletable in Know Her; the date and lengths are changed in Cycle.
- **Erasure and withdrawal of consent** (Arts. 17 and 7(3)): Settings,
  "Delete everything". It wipes the device, removes the lock credential and
  deletes the account, the encrypted box and the receipts on the server.
  Withdrawing consent is exactly that gesture, and it does not affect the
  lawfulness of what was processed before.
- **Objection and restriction** (Arts. 18 and 21): for telemetry and
  technical logs, write to {{CONTROLLER_EMAIL}}; they hold no content, but we
  will handle the request within one month.
- **Complaint**: to the Spanish data protection authority, the AEPD
  (www.aepd.es), or the authority of your country of residence.

There is no automated decision-making with legal effects on you, and no
profiling.

## 9. Her rights

She can write to us at {{CONTROLLER_EMAIL}}. The honest answer we will give
her is this: her data, if it exists, sits under his account, encrypted with a
key we do not hold, and we can neither identify which account contains it nor
read what is inside. If she tells us the account email, or he identifies it,
we can delete that whole account and we will confirm to her that it is done.
What we can always do is explain what the app does and does not do: that is
what `/for-her/en.html` is for, and it is also the Article 14(5)(b) GDPR
measure for informing a person we cannot contact.

## 10. Security

Encryption on the device with a non-exportable key; the server stores only
ciphertext; rows readable only by their owner; app lock with the phone's
biometrics or passcode, on by default; no body logging at any layer; a single
network exit from the app; a strict content security policy; no third-party
dependency on the page. Should a breach occur that affects you with high
risk, we will tell you without undue delay and notify the AEPD within 72
hours.

## 11. Age

lei. is for people aged 18 or over. We do not ask for your age and do not
want to collect it: if we learn that a minor is using the app, we will delete
the account.

## 12. Changes

If anything material in this policy changes, you will see the new version in
the app before continuing to use it, with the date and what changed. If the
text of either consent changes, the app asks you again; old versions are kept
in `docs/compliance/consent-texts/`.
