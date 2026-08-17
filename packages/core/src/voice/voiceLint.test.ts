import { describe, expect, it } from 'vitest';
import { FAILING_ES, PASSING_ES } from './goldens.es.js';
import { describeViolations, lintVoice } from './voiceLint.js';

describe('the golden set gates the linter', () => {
  it.each(PASSING_ES.map((g, i) => [i, g] as const))(
    'passing #%i returns zero violations',
    (_i, golden) => {
      const violations = lintVoice(golden.text);
      expect(
        violations,
        `"${golden.text}"\ndemonstrates: ${golden.demonstrates}\nfired: ${describeViolations(violations)}`,
      ).toEqual([]);
    },
  );

  it.each(FAILING_ES.map((g, i) => [i, g] as const))(
    'failing #%i returns at least one violation',
    (_i, golden) => {
      const violations = lintVoice(golden.text);
      expect(
        violations.length,
        `"${golden.text}"\nshould break: ${golden.breaks}`,
      ).toBeGreaterThanOrEqual(1);
    },
  );
});

describe('the conditional guard on desire predictions', () => {
  it('flags a bare assertion about what she wants', () => {
    const v = lintVoice('Día 14. Te va a buscar esta noche.');
    expect(v.map((x) => x.rule)).toContain('desire-prediction');
  });

  it('leaves the conditional form alone', () => {
    // The spec's own preferred phrasing. If the linter fired here it would be
    // punishing the exact construction the voice is built on.
    expect(lintVoice('Si este mes va a buscarte, es por aquí. Estate localizable.')).toEqual([]);
  });

  it('does not let a conditional in one sentence launder an assertion in the next', () => {
    const v = lintVoice('Si quieres, cena fuera. Te va a buscar esta noche.');
    expect(v.map((x) => x.rule)).toContain('desire-prediction');
  });
});

describe('individual rules', () => {
  it('catches exclamation marks in both directions', () => {
    expect(lintVoice('¡Vamos!').filter((v) => v.rule === 'exclamation')).toHaveLength(2);
  });

  it('catches markdown structure but not inline enumeration', () => {
    expect(lintVoice('- Traerle chocolate').some((v) => v.rule === 'markdown')).toBe(true);
    expect(lintVoice('**escúchala**').some((v) => v.rule === 'markdown')).toBe(true);
    expect(
      lintVoice('Un concierto, un sitio nuevo, un paseo demasiado largo.').some(
        (v) => v.rule === 'markdown',
      ),
    ).toBe(false);
  });

  it('does not flag accented Spanish as emoji', () => {
    expect(
      lintVoice('Está más sensible, con más apetito y menos paciencia. Aún así, quédate.').filter(
        (v) => v.rule === 'emoji',
      ),
    ).toEqual([]);
  });

  it('leaves "solo" alone in its legitimate sense', () => {
    // Documented decision in voiceLint.ts: the "only" sense dominates in Spanish
    // and a false positive here would train people to ignore the linter.
    expect(lintVoice('Cada vez que solo la tocas cuando quieres algo, ella lo nota.')).toEqual([]);
  });

  it('matches words that end in an accented letter', () => {
    // Regression: `/\bquizá\b/` matches nothing, because `\b` is defined over
    // [A-Za-z0-9_] and `á` is not in it, so the trailing boundary never holds.
    // The rule existed and silently caught nothing until a gateway test expected
    // a hit and got none. Same class of hole in the safety floor.
    for (const text of [
      'Quizá le apetezca salir.',
      'Quizá.',
      'Puede ser que quizá sí.',
    ]) {
      expect(
        lintVoice(text).some((v) => v.rule === 'modal-hedge'),
        text,
      ).toBe(true);
    }
  });

  it('catches bare "suele", not only "suele ser"', () => {
    // Regression from the first live eval run: the generator wrote "esta fase
    // suele traer ganas de plan" and the old `suele(?:n)? ser` pattern let it
    // through. The spec bans the word bare.
    for (const text of [
      'Esta fase suele traer ganas de plan.',
      'Suelen llegar cansadas estas semanas.',
    ]) {
      expect(lintVoice(text).some((v) => v.rule === 'modal-hedge'), text).toBe(true);
    }
    // But not inside longer words.
    expect(lintVoice('Le gusta el suelo de madera.').some((v) => v.rule === 'modal-hedge')).toBe(false);
  });

  it('catches "seguramente" and friends', () => {
    // Regression from the second live eval run: a portrait shipped "antes
    // seguramente habrías ofrecido ayuda" and only the judge caught it.
    for (const text of [
      'Antes seguramente habrías ofrecido ayuda.',
      'Probablemente le apetezca quedarse en casa.',
      'A lo mejor le gusta más el plan tranquilo.',
    ]) {
      expect(lintVoice(text).some((v) => v.rule === 'modal-hedge'), text).toBe(true);
    }
    // "mejor" alone is not a hedge.
    expect(lintVoice('Mejor el martes que el viernes.').some((v) => v.rule === 'modal-hedge')).toBe(false);
  });

  it('still respects boundaries at both ends', () => {
    // Must not fire inside a longer word.
    expect(lintVoice('Es un muyahidín.').some((v) => v.rule === 'filler')).toBe(false);
    expect(lintVoice('muy tarde').some((v) => v.rule === 'filler')).toBe(true);
  });

  it('reports violations in source order', () => {
    const v = lintVoice('Quizá conviene esperar. ¡No lo hagas!');
    expect(v.map((x) => x.index)).toEqual([...v.map((x) => x.index)].sort((a, b) => a - b));
  });
});

describe('describeViolations', () => {
  it('names each rule once for the repair retry', () => {
    const text = '¡Hola! ¡Adiós!';
    expect(describeViolations(lintVoice(text))).toContain('exclamation');
  });
});
