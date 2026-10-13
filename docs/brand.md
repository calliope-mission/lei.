# Brand — `lei.`

Status: decided, from the Lei Brand Guide v1, except where marked **open**.
Date: 2026-08-28. Source of record: `assets/Lei - Brand Guide.dc.html`. If
this page and the guide disagree, the guide is right and this page is amended.

Formerly `her.`; the guide evolved the Nocturne Ember direction into the brand
below. The cream-paper, no-second-colour direction of `her.` is retired.

---

## Name

**`lei.`** — lowercase, Instrument Serif italic, closed with an ember period.
The period is the only coloured glyph in the wordmark and is never dropped.
Always rendered as the display name: nav, onboarding, chat header, notifications,
"Ask lei." on the primary button.

**"Know Her"** (Conócela · Conoscila) is a feature name — the third tab — not the
brand. It never appears as a wordmark.

Wordmark rules: never unitalicise, never recolour, never stretch. Clear space
equal to the mark's diameter on all sides.

**Tagline — open.** The guide carries the descriptor *"Cycle awareness for the
men who show up."* Whether that is the tagline, or whether a line in the
narrator's voice replaces it, is undecided. Nothing ships under the wordmark
until it is.

---

## The guardrail

A notebook of notes *about her* is surveillance. A notebook of notes *for him*
is a man trying. Every element on screen is addressed to him.

Forbidden, carried over unchanged from `her.`:

- Any screen that reads as a record of her body: history, averages, a log
- Charts or graphs of her cycle (`recharts`, `chart.js`, `d3` are banned by test)
- Pink fills, in any tint, anywhere
- Stock photography of couples
- Health-app iconography — droplets, hearts, thermometers

Amended: the **ring** is allowed, because it is the brand's one motif and it
draws his position in her cycle as a dial, not a measurement of her. Its rules
are below and are the whole reason it survives the guardrail.

---

## Colour

One dark ground, three warm signals. Lived-in, not medical. **No blues, no
clinical mint.**

| Token | Hex | Role |
|---|---|---|
| `--ink` | `#170D0F` | the only background surface |
| `--ink-deep` | `#0F0809` | cards |
| `--cream` | `#FBEFE4` | text on ink; rgba tints for rules and tracks |
| `--ember` | `#E4572E` | primary accent: CTAs, the period, phase labels |
| `--gold` | `#F2C879` | secondary accent: highlights, the dial marker, the loader arc |
| `--oxblood` | `#8C2F45` | depth — gradient stops only |
| `--clay` | `#B98B76` | secondary text, labels |

Rules, all decided:

- Ink is the only background. Cards sit on ink-deep.
- Ember and gold are the only colours allowed on interactive elements.
- Oxblood is a shadow and gradient colour, **never a solid fill** — at area it
  reads as an error state. It exists only inside gradient tokens.
- The phase gradient (ember → gold → oxblood → a muted ink arc) is used only
  for the dial and the arc divider.
- Hex values live in `apps/web/src/styles/tokens.css` and nowhere else. Not in
  a component, not in a stylesheet, not as a colour name. The single exception
  is the `theme-color` meta in `apps/web/index.html`, commented as such. A
  boundary test enforces both.

The hex values in this table are documentation. The token file is the source.

---

## Type

**A serif for what she's feeling. A grotesque for what he should do. Mono for
data.**

| Token | Face | Job |
|---|---|---|
| `--font-voice` | Instrument Serif, italic | the wordmark, headlines, the register line, "And in bed", her turns in chat, the portrait — the narrator speaking |
| `--font-ui` | Bricolage Grotesque | UI, body, buttons, the move's title and body, his own lines in chat, the fixed floor strings |
| `--font-mono` | IBM Plex Mono | data and micro-labels: the day number, `D17 / 29`, the `AI` chip |

Guide sizes for Bricolage: 28/600 section titles, 17/500 the move, 14/400 body.
All three faces are self-hosted via `@fontsource`; no third-party request from a
page that shows her name.

The floor speaks in Bricolage, never in the serif: fixed copy has no character.

---

## The ring

One motif, three jobs. The guide's third job was "progress ring — loading,
chat, streaks"; the product keeps loading and drops streaks, by standing
constraint.

| Job | Component | What it is |
|---|---|---|
| Dial | `Dial` | the full ring; four arcs proportional to `phaseRanges(cycleLen, periodLen)`; a gold marker at `day / cycleLen · 360°`; mono day and ember phase label inside; a `dim` variant for the stale state |
| Divider | `Arc` | the ring unrolled — a horizontal gradient rule between sections |
| Loader | `Ring` | indeterminate: one gold arc turning over a faint cream track |

Rules, decided:

- Never fewer than four segments. The four-arc ring is the mark at every size
  (96 / 56 / 32 px minimum) and is never split into fewer.
- Never fill the centre.
- Never a streak, never a percentage, never a count of her. `Ring` takes no
  numeric prop; a boundary test says so. The dial shows *where* he is in her
  cycle, not *how much* of anything.
- Never fewer than the four brand colours in the dial gradient; never an
  off-palette colour on the mark.

---

## Components

- **Pill** (`--radius-pill: 999px`): primary = ember fill, ink text (as the guide draws "Ask lei."; cream on ember is 3.25:1 and fails contrast)
  ("Ask lei."); secondary = gold outline. Every tap target ≥ 44 px.
- **Chip**: pill-shaped tag, cream-tinted ground, clay text, lowercase
  (`patience`, `rest`, `check-in`). The `AI` chip is the same shape in mono.
- **Card** (`--radius-card: 22px`): ink-deep on ink, no border, a gold
  micro-label above the title.
- **Tabs**: Today · Cycle · Know Her, bottom, ember for the active tab.
- **Masthead**: wordmark left, language pill and gear right.

---

## Misuse

Wrong: an upright wordmark; a recoloured or stretched wordmark; an off-palette
colour on the logo or mark; oxblood as a button; blue or mint anywhere; a ring
with three segments or a filled centre; a ring that means a number about her.

---

## The share asset

Still the single most important unbuilt thing. One image a woman would
screenshot and send to a friend: **a real move, in the real type, on ink** —
the dial small in the corner, the serif line, the move card. Not the tagline,
not the logo, not a feature list. Nothing else in go-to-market moves first.

---

## Open

- **Domain.** `knowher.app` belonged to `her.` and carries a word from the old
  name. Nothing containing *track*, *cycle* or *period* — the shoulder test
  applies to the address bar. Not chosen, not registered.
- **Trademark.** Clear `lei.` against EUIPO and USPTO in classes 9 and 42 before
  any money goes into paid distribution. *Lei* is a common word in Italian
  (*she* / formal *you*) and a currency in Romania; a wordmark this short will
  clear or fail on the class, not the word.
- **Raster icons.** The PWA and store icons are the four-arc ring on ink at the
  guide's three sizes plus the platform sizes. Vector exists in the guide;
  rasters do not yet.
- **Tagline.** See above.
