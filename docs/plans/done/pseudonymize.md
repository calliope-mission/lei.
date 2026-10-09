---
status: done
step: compliance
next: none; the lawyer reviews the v2 consent with the rest of the pack
---
# Pseudonymize before the model

Her identifiers do not reach Anthropic. What reaches it is a profile: cycle day and phase, city, age, tastes, his notes, with every name and address swapped for a fake one. The reply is swapped back before he sees it or it reaches the vault.

This narrows what the provider receives. It does not replace ZDR or the lawyer's Art. 9 answer: pseudonymous health data is still personal data for us.

## Shape
- In `pipeline.py`: floor (real text) → **swap** → build_prompt → model → lint → repair → **swap back** → response.
- One swap table per request, in memory only. Never logged, never in telemetry, never stored.
- Her name (`personal.name`): exact match, case- and accent-insensitive, always. It does not depend on NER, because NER misses lowercase names and nicknames.
- Everything else he typed (`observations`, `portrait`, `history`, `message`, `answer`, `question`, `previous`): Presidio `presidio-analyzer` with `es/en/it_core_news|web_sm`, plus custom regex recognizers for es/it street addresses and ID numbers.
- Fake names: fixed, the first free name of a per-language list (hers first), skipping any name already in the request. Gender kept where known (her surrogate is female).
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
| Workplace or school name | Hospital La Paz | yes, one way, to its kind: "the hospital" | with city, can narrow to a few people. Only names led by a kind word (hospital, colegio, banco...): a bare brand is often a taste (Netflix) |
| Exact birth date | 14/03/1994 | yes, one way: the year goes, day and month stay | day and month are a birthday he needs; the year makes it near-unique |
| Nationality, religion, ethnicity, job type | | **no**, but at most 3 kinds per request | culture and profile |

## To do
- [x] OAV: decided the three open rows (2026-10-09).
- [x] Quasi-identifier cap: at most 3 of {nationality, religion, ethnicity, job type} in one request. When all four are there, the job becomes its sector ("enfermera" → "profesional de la salud"); religion stays. Word lists in `pseudo_names.py`.
- [x] Measure (2026-10-09, scratch env, presidio-analyzer + es/en/it small models 3.8.0):
  - Memory +234 MB (process ~250 MB). Fits 512 MB, with little room left.
  - Cold load 18 s. With Fly's auto-stop, the first request after a sleep pays it: load at startup, and consider `min_machines_running = 1`.
  - Per call: 40-60 ms (en, it), 630 ms on the first es call (warm-up).
  - Caught: names (Emma, Giulia), email, IBAN.
  - Missed or wrong: Spanish mobile `612 345 678` (missed); `calle Mayor 12` (missed); `via Roma 5` read as the city Roma (an address leaks if LOCATION is kept); `Ayer Lucía` as one PERSON (the swap would eat "Ayer"); `Hospital La Paz` as LOCATION; `29` (an age) as DATE_TIME; `900123` as a US driver licence.
  - So: own regex recognizers for es/it/en addresses, Spanish and Italian phones, postcodes, DNI/NIE, codice fiscale. Trim PERSON spans to capitalised tokens that are not sentence-start words. Drop DATE_TIME and the US-only recognizers.
- [x] Add `presidio-analyzer` and the three models to `pyproject.toml` (model wheels pinned by URL, 3.8.0).
- [x] `lei/pseudo.py` + `lei/pseudo_names.py`. ~30 ms per request warm; the server loads the models at startup (`warm()`).
- [x] Wired into `pipeline.py` after the floor. `run_pipeline(rng=...)` only for the seeded eval.
- [x] `tests/test_pseudo.py`: per language, what goes and what stays; round trip; no eaten neighbour words; fixed fakes; the pipeline sends fakes and returns her name.
- [x] Covered by `test_the_pipeline_sends_fakes_and_returns_her_name` (every prompt the model got, checked for every real identifier).
- [x] Live chat eval (2026-10-09, 24 fixtures): ES 21, EN 21, IT 20 of 24 (62/72; before the swap 53-57). The voice holds. The 10 failures are the known shoulder/voice cluster from `chat-quality.md`, none from a fake name or placeholder.
- [x] Consent `her-context-to-ai` v2 in es/en/it (users who accepted v1 are asked again); `her-data` stays v1. Compliance pack and threat model updated (2026-10-09).

## Decisions
- 2026-10-09: inside the compliance step, not a new roadmap step.
- 2026-10-09: fake consistent names, not `<PERSON_1>` placeholders, so the voice holds. Placeholders only for contact and ID numbers, which the model has no reason to repeat.
- 2026-10-09: small spaCy models, to fit 512 MB. Her name never depends on them.
- 2026-10-09: a PERSON is swapped only if it is a known given name (`pseudo_names.py`) or follows a cue word (hermana, amico, sister...). The small models tag brands as people ("Netflix"), and a swapped brand is a lost taste. A rare name with no cue stays. Runs of capitalised words are checked the same way, because the NER also misses names ("her sister Olivia").
- 2026-10-09: contact and ID numbers outrank her name (an email that holds her name goes whole). A phone-shaped regex backs up `phonenumbers`, which rejects typos and reserved ranges.
- 2026-10-09: Presidio's logger capped at ERROR: nothing in the backend logs near content.
- 2026-10-09: quasi-identifier cap is 3 kinds per request, not per session: the provider sees each request alone. Extras are blurred, not deleted. With 4 kinds and a cap of 3, only one ever blurs: religion (a special category; "creyente" keeps what he needs). Word lists, not NER: phrases and places ("va a la mezquita") are missed.
- 2026-10-09 (OAV): the blurred kind is the job, not religion: religion can matter more to her. Job → sector phrase per language (`SECTOR` in `pseudo_names.py`).
- 2026-10-09 (OAV): fakes are fixed, the same for every user and request (her: Marta / Chiara / Claire, next free name if taken). Same privacy as random, since either says nothing about her; a per-user fake would be the only bad option (an ID). Gains: same input, same prompt; the `rng` hook is gone.
- 2026-10-09 (OAV): the docs say pseudonymization, never anonymization. Quasi-identifiers still go and the swap table can reverse it, so it is still personal data. The user-facing line is "her name never reaches the provider".
