/**
 * `lintVoice` — regex and phrase matching against the banned list.
 *
 * Not clever, just present. It will not catch a subtly bad line; it catches the
 * ninety percent that fail predictably, which is the difference between drift and
 * no drift. Wired into the gateway as a post-check (one repair retry, then ship)
 * and into CI against the golden set.
 *
 * No dependencies, per `docs/spec-voice.md`.
 */

export type ViolationRule =
  | 'exclamation'
  | 'emoji'
  | 'modal-hedge'
  | 'therapy-register'
  | 'app-register'
  | 'filler'
  | 'coy'
  | 'markdown'
  | 'period-joke'
  | 'desire-prediction'
  | 'hormone-excuse'
  | 'speaks-for-women'
  | 'grants-permission';

export interface Violation {
  readonly rule: ViolationRule;
  /** The exact substring that tripped the rule. */
  readonly match: string;
  readonly index: number;
}

interface SimpleRule {
  readonly rule: ViolationRule;
  readonly pattern: RegExp;
}

/**
 * Word boundaries that understand Spanish.
 *
 * `\b` is defined over `[A-Za-z0-9_]`, so it does not treat `á` as a word
 * character — which means a trailing `\b` never matches after an accented letter.
 * `/\bquizá\b/` silently matches nothing in "Quizá le apetezca", and the same
 * held for `me pegó` and `se desmayó` in the safety floor. Both were live recall
 * holes in a guardrail, found by a lint test that expected a hit and got none.
 *
 * These use Unicode property escapes instead, which requires the `u` flag on
 * every pattern that uses them.
 */
export const WB_START = '(?<![\\p{L}\\p{N}_])';
export const WB_END = '(?![\\p{L}\\p{N}_])';

/**
 * `solo` is deliberately absent from the filler list.
 *
 * The spec bans it as a filler ("es solo que…"), but in Spanish it is also the
 * ordinary word for "only", and one of our own passing goldens uses it correctly
 * ("cada vez que solo la tocas cuando quieres algo"). A regex cannot separate the
 * two senses, and a linter that fires on correct lines teaches people to ignore
 * it — which costs more than the rule buys. Left to the judge pass instead.
 */
const SIMPLE_RULES: readonly SimpleRule[] = [
  { rule: 'exclamation', pattern: /[!¡]/g },
  // Emoji and pictographs. Deliberately narrow: no accented-Latin false hits.
  {
    rule: 'emoji',
    pattern: /[\u{1F300}-\u{1FAFF}\u{1F000}-\u{1F2FF}\u{2600}-\u{27BF}\u{FE0F}]/gu,
  },
  {
    rule: 'modal-hedge',
    pattern:
      // `suele(n)` is banned bare, not only as "suele ser" — the first live
      // eval run generated "esta fase suele traer ganas" and the old pattern
      // missed it. `seguramente`/`probablemente`/`a lo mejor` added after eval
      // run two: a portrait shipped "antes seguramente habrías…" and only the
      // judge caught it.
      /(?<![\p{L}\p{N}_])(puede que|podría(?:n)? ser|quizá|quizás|tal vez|es posible que|puede ser que|suele(?:n)?|seguramente|probablemente|posiblemente|a lo mejor)(?![\p{L}\p{N}_])/giu,
  },
  {
    rule: 'therapy-register',
    pattern:
      /(?<![\p{L}\p{N}_])(comunicar (?:tus|sus) (?:necesidades|emociones)|sostener el espacio|espacio emocional|gestionar (?:las )?emociones|carga mental|límites sanos|autocuidado|validar (?:sus|lo que)|acompañarla emocionalmente|proceso emocional)(?![\p{L}\p{N}_])/giu,
  },
  {
    rule: 'app-register',
    pattern:
      /(?<![\p{L}\p{N}_])(consejo pro|recuerda que|no (?:te )?olvides|intenta (?:que|ser|hacer)|asegúrate de|es importante que)(?![\p{L}\p{N}_])/giu,
  },
  { rule: 'filler', pattern: /(?<![\p{L}\p{N}_])(simplemente|realmente|la verdad es que|en realidad|muy)(?![\p{L}\p{N}_])/giu },
  {
    rule: 'coy',
    pattern: /(…|\.\.\.|\bya sabes lo que (?:toca|hay que hacer)\b|\bguiño\b|\btú ya me entiendes\b)/giu,
  },
  // Markdown structure: bullets, numbered lists, headings, bold.
  { rule: 'markdown', pattern: /(^[ \t]*(?:[-*•]|\d+\.)\s+|\*\*|^#{1,6}\s)/gmu },
  {
    rule: 'period-joke',
    pattern:
      /(?<![\p{L}\p{N}_])(baywatch|salsa de tomate|semana del tibur[óo]n|bandera roja|est[áa] en obras|chaparr[óo]n|mancha roja|prima roja)(?![\p{L}\p{N}_])/giu,
  },
  {
    rule: 'hormone-excuse',
    pattern:
      /(?<![\p{L}\p{N}_])(no te lo tomes como algo personal|(?:es|son|cosa de) las hormonas|son cosas de la regla)(?![\p{L}\p{N}_])/giu,
  },
  {
    rule: 'speaks-for-women',
    pattern:
      /(?<![\p{L}\p{N}_])(las mujeres (?:son|están|quieren|necesitan|se vuelven|en fase)|nosotras (?:las mujeres|queremos)|ella no es una excepción)(?![\p{L}\p{N}_])/giu,
  },
  {
    rule: 'grants-permission',
    pattern:
      /(?<![\p{L}\p{N}_])(barra libre|no (?:necesitas|hace falta|tienes que) pregunt|luz verde|est[áa] receptiva|tienes v[íi]a libre)/giu,
  },
];

/**
 * Assertions about her desire, guarded for the conditional form.
 *
 * The spec's own preferred phrasing — "si este mes va a buscarte, es por aquí" —
 * contains the same verb as the banned "te va a buscar esta noche". The
 * difference is the conditional, so the rule fires only when no conditional
 * marker precedes the match inside the same sentence.
 */
const DESIRE_PATTERN =
  /(?<![\p{L}\p{N}_])((?:te|le) va a (?:buscar|querer|apetecer|lanzar)|est[áa] (?:en su )?pico de deseo|va a querer sexo|te va a saltar encima)/giu;

const CONDITIONAL_MARKER = /(?<![\p{L}\p{N}_])(si|cuando|como|en caso de|por si)(?![\p{L}\p{N}_])/iu;

function findDesirePredictions(text: string): Violation[] {
  const out: Violation[] = [];
  // Sentence-ish segmentation: enough to scope the conditional guard.
  const sentences = text.split(/(?<=[.?\n])\s*/u);
  let offset = 0;
  for (const sentence of sentences) {
    DESIRE_PATTERN.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = DESIRE_PATTERN.exec(sentence)) !== null) {
      const before = sentence.slice(0, m.index);
      if (!CONDITIONAL_MARKER.test(before)) {
        out.push({ rule: 'desire-prediction', match: m[0], index: offset + m.index });
      }
    }
    offset += sentence.length;
  }
  return out;
}

/** Every violation found, in source order. Empty array means clean. */
export function lintVoice(text: string): Violation[] {
  const out: Violation[] = [];

  for (const { rule, pattern } of SIMPLE_RULES) {
    pattern.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = pattern.exec(text)) !== null) {
      out.push({ rule, match: m[0], index: m.index });
      if (m[0].length === 0) pattern.lastIndex += 1; // guard against zero-width loops
    }
  }

  out.push(...findDesirePredictions(text));

  return out.sort((a, b) => a.index - b.index);
}

/** Convenience for the gateway's repair retry: names the rules that fired. */
export function describeViolations(violations: readonly Violation[]): string {
  const unique = [...new Set(violations.map((v) => `${v.rule} ("${v.match.trim()}")`))];
  return unique.join('; ');
}
