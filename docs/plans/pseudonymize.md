---
status: active
step: compliance
next: OAV confirms the swap list (three open rows); then add presidio-analyzer and the three small spaCy models
---
# Pseudonymize before the model

Her identifiers do not reach Anthropic. What reaches it is a profile: cycle day and phase, city, age, tastes, his notes, with every name and address swapped for a fake one. The reply is swapped back before he sees it or it reaches the vault.

This narrows what the provider receives. It does not replace ZDR or the lawyer's Art. 9 answer: pseudonymous health data is still personal data for us.

## Shape
- In `pipeline.py`: floor (real text) → **swap** → build_prompt → model → lint → repair → **swap back** → response.
- One swap table per request, in memory only. Never logged, never in telemetry, never stored.
- Her name (`personal.name`): exact match, case- and accent-insensitive, always. It does not depend on NER, because NER misses lowercase names and nicknames.
- Everything else he typed (`observations`, `portrait`, `history`, `message`, `answer`, `question`, `previous`): Presidio `presidio-analyzer` with `es/en/it_core_news|web_sm`, plus custom regex recognizers for es/it street addresses and ID numbers.
- Fake names: consistent within a request, from a per-language list, chosen so they do not collide with any real name in the request. Gender kept where known (her surrogate is female).
- Swap back covers every field that returns: tip text, chat reply, extracted observations (`text`, `source`), portrait.
- No `presidio-anonymizer`: the swap and its reverse are ours, because the reverse is the hard half.

## What is swapped (proposed; OAV confirms)

| Kind | Example | Swap | Why |
|---|---|---|---|
| Her name and nickname | Lucía, "Peque" | yes, fake name | direct identifier |
| Other people's names | her sister Emma | yes, fake name | identifies her through them |
| Street address | calle Mayor 12 | yes, fake street | direct identifier |
| Postcode | 28013 | yes | narrows a city to a few streets |
| Email, phone, social handle, URL | lucia.p@gmail.com | yes, placeholder | direct identifier |
| ID numbers (DNI/NIE, codice fiscale, passport, SSN) | 12345678Z | yes, placeholder | direct identifier |
| Bank and card numbers (IBAN, card) | IT60X05... | yes, placeholder | direct identifier |
| City, region, country | Madrid | **no** | the culture is in the city |
| Age | 31 | **no** | profile |
| Job type | nurse | **no** | profile |
| Tastes, habits, health notes, moods | hates surprise parties | **no** | the product |
| Workplace or school name | Hospital La Paz | **open** | with city, can narrow to a few people |
| Exact birth date | 14/03/1994 | **open** | with city, near-unique; age stays either way |
| Nationality, religion, ethnicity | | **open** | Art. 9 itself; useful for culture |

## To do
- [ ] OAV: decide the three open rows.
- [x] Measure (2026-10-09, scratch env, presidio-analyzer + es/en/it small models 3.8.0):
  - Memory +234 MB (process ~250 MB). Fits 512 MB, with little room left.
  - Cold load 18 s. With Fly's auto-stop, the first request after a sleep pays it: load at startup, and consider `min_machines_running = 1`.
  - Per call: 40-60 ms (en, it), 630 ms on the first es call (warm-up).
  - Caught: names (Emma, Giulia), email, IBAN.
  - Missed or wrong: Spanish mobile `612 345 678` (missed); `calle Mayor 12` (missed); `via Roma 5` read as the city Roma (an address leaks if LOCATION is kept); `Ayer Lucía` as one PERSON (the swap would eat "Ayer"); `Hospital La Paz` as LOCATION; `29` (an age) as DATE_TIME; `900123` as a US driver licence.
  - So: own regex recognizers for es/it/en addresses, Spanish and Italian phones, postcodes, DNI/NIE, codice fiscale. Trim PERSON spans to capitalised tokens that are not sentence-start words. Drop DATE_TIME and the US-only recognizers.
- [ ] Add `presidio-analyzer` and the three models to `pyproject.toml`.
- [ ] `lei/pseudo.py`: `swap(request) -> (request, table)`, `unswap(response, table)`. Pure, no I/O.
- [ ] Wire into `pipeline.py`. The floor keeps seeing the real text.
- [ ] Tests: a fixture per language with every swapped kind; nothing from the table appears in `request_body`; the round trip restores the text exactly; city and age survive.
- [ ] Boundary test: `request_body` is only built from a swapped request.
- [ ] Live chat eval once (~$2): does the voice hold with fake names?
- [ ] Update `consent-texts` (bump version), `anthropic-retention-note.md`, `dpia.md`, `threat-model.md`: "her first name" no longer leaves.

## Decisions
- 2026-10-09: inside the compliance step, not a new roadmap step.
- 2026-10-09: fake consistent names, not `<PERSON_1>` placeholders, so the voice holds. Placeholders only for contact and ID numbers, which the model has no reason to repeat.
- 2026-10-09: small spaCy models, to fit 512 MB. Her name never depends on them.
