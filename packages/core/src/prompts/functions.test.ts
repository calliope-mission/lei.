import { describe, expect, it } from 'vitest';
import {
  buildAskPrompt,
  buildChatPrompt,
  buildExtractPrompt,
  buildPortraitPrompt,
  buildTipPrompt,
} from './functions.js';
import { VOICE } from '../voice/voice.es.js';
import { FAILING_ES, PASSING_ES } from '../voice/goldens.es.js';
import type { PersonalContext } from '../schemas/requests.js';

const EMPTY: PersonalContext = {
  nombre: null,
  retrato: null,
  observaciones: [],
  temasCerrados: [],
};

const FULL: PersonalContext = {
  nombre: 'Marta',
  retrato: 'Se ha dado cuenta de que ella se calla antes de decir que algo va mal.',
  observaciones: ['Le gusta el cine coreano.', 'Odia madrugar.'],
  temasCerrados: ['familia'],
};

const CONFIDENT = { day: 22, phase: 'lutea' as const, stale: false };
const STALE = { day: null, phase: null, stale: true };

/** One builder per AI function, so a new function cannot skip these gates. */
const ALL = [
  ['tip', () => buildTipPrompt({ kind: 'tip', cycle: CONFIDENT, personal: FULL, anteriores: [] })],
  [
    'chat',
    () =>
      buildChatPrompt({
        kind: 'chat',
        cycle: CONFIDENT,
        personal: FULL,
        historial: [],
        mensaje: 'Hoy está rara.',
      }),
  ],
  [
    'ask',
    () => buildAskPrompt({ kind: 'ask', cycle: CONFIDENT, personal: FULL, historial: [] }),
  ],
  [
    'extract',
    () =>
      buildExtractPrompt({
        kind: 'extract',
        cycle: CONFIDENT,
        personal: FULL,
        pregunta: null,
        respuesta: 'Le encanta el cine coreano.',
      }),
  ],
  ['portrait', () => buildPortraitPrompt({ kind: 'portrait', cycle: CONFIDENT, personal: FULL })],
] as const;

describe('every prompt composes the single source of voice', () => {
  // The rule from docs/spec-voice.md: no AI function defines its own tone
  // language. Prose in a spec drifts; this does not.
  it.each(ALL)('%s embeds VOICE verbatim', (_name, build) => {
    const spec = build();
    // `extract` is the one exception and declares why: it is a mechanical
    // registration pass on Haiku with no voice at all, by design.
    if (spec.kind === 'extract') {
      expect(spec.system).not.toContain(VOICE);
      expect(spec.model).toBe('claude-haiku-4-5');
      return;
    }
    expect(spec.system).toContain(VOICE);
  });

  it.each(ALL)('%s never embeds a failing golden', (_name, build) => {
    const spec = build();
    const whole = `${spec.system}\n${spec.user}`;
    for (const bad of FAILING_ES) {
      expect(whole, `leaked: ${bad.breaks}`).not.toContain(bad.text);
    }
  });

  it('the voiced prompts carry the passing goldens as few-shot', () => {
    const spec = buildTipPrompt({
      kind: 'tip',
      cycle: CONFIDENT,
      personal: EMPTY,
      anteriores: [],
    });
    for (const good of PASSING_ES) {
      expect(spec.system).toContain(good.text);
    }
  });
});

describe('the system block stays cacheable', () => {
  // Anything volatile in `system` silently costs a cache write on every request.
  // These assertions are the only thing standing between us and that bill.
  it('is byte-identical across different contexts for the same kind', () => {
    const a = buildTipPrompt({ kind: 'tip', cycle: CONFIDENT, personal: FULL, anteriores: ['x'] });
    const b = buildTipPrompt({ kind: 'tip', cycle: STALE, personal: EMPTY, anteriores: [] });
    expect(a.system).toBe(b.system);
  });

  it('holds no day number, name, portrait or date from the request', () => {
    // Day 17 rather than 22: the golden examples legitimately contain "Día 22" as
    // static few-shot text, so a bare substring check there tests nothing.
    const spec = buildTipPrompt({
      kind: 'tip',
      cycle: { day: 17, phase: 'folicular', stale: false },
      personal: FULL,
      anteriores: ['algo anterior'],
    });
    expect(spec.user).toContain('Día 17');
    expect(spec.system).not.toContain('Día 17');
    expect(spec.system).not.toContain('Marta');
    expect(spec.system).not.toContain('cine coreano');
    expect(spec.system).not.toContain('algo anterior');
    expect(spec.system).not.toMatch(/\d{4}-\d{2}-\d{2}/u);
  });

  it('is long enough to actually cache', () => {
    // Opus 5's minimum cacheable prefix is 512 tokens; ~4 chars/token in Spanish
    // puts the floor around 2k characters. Well clear, but worth pinning.
    const spec = buildTipPrompt({ kind: 'tip', cycle: CONFIDENT, personal: EMPTY, anteriores: [] });
    expect(spec.system.length).toBeGreaterThan(3000);
  });
});

describe('the stale state reaches the model as an admission', () => {
  it('tells the model not to invent a day', () => {
    const spec = buildTipPrompt({ kind: 'tip', cycle: STALE, personal: EMPTY, anteriores: [] });
    expect(spec.user).toContain('No inventes');
    expect(spec.user).not.toContain('Día ');
  });

  it('never routes the fix through her', () => {
    // Eval run one, shoulder-test failure: "dile que se lo pregunte" produced a
    // tip that had him interrogate her mid-walk about the app's stale date.
    // Updating the date is config-screen business, invisible to her.
    const spec = buildTipPrompt({ kind: 'tip', cycle: STALE, personal: EMPTY, anteriores: [] });
    expect(spec.user).not.toContain('pregunte');
    expect(spec.user).toContain('nunca le mandes preguntarle a ella');
    expect(spec.user).toContain('configuración');
  });
});

describe('attribution is instructed, not hoped for', () => {
  it('frames stored observations as his account', () => {
    const spec = buildTipPrompt({ kind: 'tip', cycle: CONFIDENT, personal: FULL, anteriores: [] });
    expect(spec.user).toContain('su versión');
    expect(spec.user).toContain('atribúyelo');
    expect(spec.user).toContain('Nunca adoptes su adjetivo');
  });

  it('passes closed topics through as a hard exclusion', () => {
    const spec = buildAskPrompt({
      kind: 'ask',
      cycle: CONFIDENT,
      personal: FULL,
      historial: [],
    });
    expect(spec.user).toContain('Temas cerrados');
    expect(spec.user).toContain('familia');
  });

  it('repeats the attribution rule last, with the in-sentence shape, on every surface that gets personal data', () => {
    // Eval run one: two fixtures asserted stored observations as fact despite
    // the framing above. The rule now closes renderPersonal — nearest to the
    // generation — with a mal/bien pair showing the attribution inside the line.
    for (const [name, builder] of ALL) {
      // extract is exempt: its output is stored observations, not her speaking.
      // Rule B is enforced inside its own prompt instead.
      if (name === 'extract') continue;
      const spec = builder();
      expect(spec.user, name).toContain('la atribución va DENTRO de la frase');
      expect(spec.user, name).toContain('Mal: "Se queda callada');
      expect(spec.user, name).toContain('Bien: "Me has contado que se queda callada');
    }
  });

  it('forbids the portrait from inventing observations', () => {
    // Eval run three: a portrait wove in scenes nobody gave it ("vuelve del
    // jardín con otra cara") after a correct "me has contado" opening.
    const spec = buildPortraitPrompt({ kind: 'portrait', cycle: CONFIDENT, personal: FULL });
    expect(spec.system).toContain('No inventes ninguna observación nueva');
  });

  it('omits the closing attribution rule when there is nothing to attribute', () => {
    const spec = buildTipPrompt({ kind: 'tip', cycle: CONFIDENT, personal: EMPTY, anteriores: [] });
    expect(spec.user).not.toContain('la atribución va DENTRO de la frase');
  });

  it('never asks the generator to fill a gap', () => {
    const spec = buildAskPrompt({ kind: 'ask', cycle: CONFIDENT, personal: EMPTY, historial: [] });
    expect(spec.system).toContain('no hay huecos que rellenar');
    expect(spec.user).toContain('No lo eches en falta');
  });
});

describe('tip regeneration diversity', () => {
  it('feeds prior tips back with an instruction to change angle', () => {
    const spec = buildTipPrompt({
      kind: 'tip',
      cycle: CONFIDENT,
      personal: EMPTY,
      anteriores: ['Friega la cocina a las once.'],
    });
    expect(spec.user).toContain('Friega la cocina a las once.');
    expect(spec.user).toContain('No repitas su ángulo');
  });
});

describe('model routing', () => {
  it('puts quality-critical work on Opus and the mechanical pass on Haiku', () => {
    const byKind = Object.fromEntries(ALL.map(([name, build]) => [name, build()]));
    expect(byKind['tip']!.model).toBe('claude-opus-5');
    expect(byKind['chat']!.model).toBe('claude-opus-5');
    expect(byKind['ask']!.model).toBe('claude-opus-5');
    expect(byKind['portrait']!.model).toBe('claude-opus-5');
    expect(byKind['extract']!.model).toBe('claude-haiku-4-5');
    expect(byKind['extract']!.effort).toBe('low');
  });
});
