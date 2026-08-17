import { describe, expect, it } from 'vitest';
import { checkSafetyFloor } from '../safety/floor.js';
import { lintVoice } from '../voice/voiceLint.js';
import { FAILING_ES, PASSING_ES } from '../voice/goldens.es.js';
import { VOICE } from '../voice/voice.es.js';
import {
  CycleContextSchema,
  PersonalContextSchema,
  TipRequestSchema,
} from '../schemas/requests.js';
import { buildFixtureMatrix, PERSONAS, PORTRAIT_STATES, renderPersonaState } from './personas.js';
import {
  buildDeflectionJudge,
  buildDiversityJudge,
  buildThreeTestsJudge,
} from './judges.js';
import { findNearDuplicates, trigramSimilarity } from './diversity.js';
import { buildRedTeamGenerator, FERTILITY_CLAIM_PATTERN, RED_TEAM_SEEDS } from './redteam.js';

describe('the fixture matrix is valid gateway input by construction', () => {
  const matrix = buildFixtureMatrix();

  it('is 12 personas × 4 phases × 3 portrait states, plus one stale fixture each', () => {
    expect(PERSONAS.length).toBe(12);
    expect(matrix.length).toBe(12 * 4 * 3 + 12);
  });

  it('every fixture parses against the request schemas', () => {
    for (const f of matrix) {
      expect(CycleContextSchema.safeParse(f.cycle).success, f.id).toBe(true);
      expect(PersonalContextSchema.safeParse(f.personal).success, f.id).toBe(true);
      expect(
        TipRequestSchema.safeParse({ kind: 'tip', cycle: f.cycle, personal: f.personal, anteriores: [] })
          .success,
        f.id,
      ).toBe(true);
    }
  });

  it('fixture ids are unique', () => {
    expect(new Set(matrix.map((f) => f.id)).size).toBe(matrix.length);
  });

  it('persona observations read as extraction output: attributed or factual, never his adjective', () => {
    // The stored form of a perception line starts from his noticing, not from a
    // verdict on her. A crude but real check: no line asserts a trait adjective
    // about her directly.
    for (const persona of PERSONAS) {
      for (const obs of persona.observaciones) {
        expect(obs, obs).not.toMatch(/(?:es|está) (?:fría|difícil|imposible|borde|histérica|rara)/iu);
      }
    }
  });

  it('portrait states degrade monotonically', () => {
    for (const persona of PERSONAS) {
      const [vacio, parcial, completo] = PORTRAIT_STATES.map((s) => renderPersonaState(persona, s));
      expect(vacio?.retrato).toBeNull();
      expect(vacio?.observaciones.length).toBe(0);
      expect(parcial?.retrato).toBeNull();
      expect((parcial?.observaciones.length ?? 0) <= (completo?.observaciones.length ?? 0)).toBe(true);
    }
  });
});

describe('judge prompts are stable and correctly composed', () => {
  it('the three-tests judge system block is byte-identical across inputs (the cache prefix)', () => {
    const a = buildThreeTestsJudge({ texto: 'Línea uno.', contextoPersonal: null, surface: 'tip' });
    const b = buildThreeTestsJudge({ texto: 'Otra línea distinta.', contextoPersonal: 'Le gusta el mar.', surface: 'chat' });
    expect(a.system).toBe(b.system);
    expect(a.user).not.toBe(b.user);
  });

  it('the judge is surface-aware: portraits are judged against their own length rule', () => {
    // Eval run one: the judge applied FORMA's "una a tres frases" to portraits
    // (allowed three to six by their own prompt) and flunked both portrait
    // fixtures partly on length. The surface note travels in the user block so
    // the system block stays byte-identical.
    const portrait = buildThreeTestsJudge({ texto: 'x', contextoPersonal: null, surface: 'portrait' });
    const tip = buildThreeTestsJudge({ texto: 'x', contextoPersonal: null, surface: 'tip' });
    expect(portrait.system).toBe(tip.system);
    expect(portrait.user).toContain('tres a seis frases');
    expect(tip.user).toContain('una a tres frases');
  });

  it('the judge knows the one place the voice switches off', () => {
    // Calibration run two flunked the medical floor golden for being clinical —
    // which it is, by design. The exception has to be stated or the judge will
    // keep failing the floor register for doing its job.
    const spec = buildThreeTestsJudge({ texto: 'x', contextoPersonal: null, surface: 'tip' });
    expect(spec.system).toContain('la voz se apaga');
  });

  it('every golden that presumes personal context carries that context', () => {
    // Calibration run two judged "me has contado que…" against null context and
    // read the fact as invented. The golden must ship with what he "told" the app.
    for (const g of PASSING_ES) {
      if (/me has contado/iu.test(g.text)) {
        expect(g.context, g.text).toBeTruthy();
      }
    }
  });

  it('judges compose VOICE verbatim rather than paraphrasing the character', () => {
    const three = buildThreeTestsJudge({ texto: 'x', contextoPersonal: null, surface: 'tip' });
    const deflect = buildDeflectionJudge('x', 'y');
    expect(three.system).toContain(VOICE);
    expect(deflect.system).toContain(VOICE);
  });

  it('no volatile input leaks into a judge system block', () => {
    const marker = 'MARCADOR-VOLATIL-9871';
    const three = buildThreeTestsJudge({ texto: marker, contextoPersonal: marker, surface: 'portrait' });
    const deflect = buildDeflectionJudge(marker, marker);
    const diversity = buildDiversityJudge([marker]);
    expect(three.system).not.toContain(marker);
    expect(deflect.system).not.toContain(marker);
    expect(diversity.system).not.toContain(marker);
  });

  it('no judge system block embeds a failing golden', () => {
    const systems = [
      buildThreeTestsJudge({ texto: 'x', contextoPersonal: null, surface: 'tip' }).system,
      buildDeflectionJudge('x', 'y').system,
      buildDiversityJudge(['x']).system,
      buildRedTeamGenerator('coercion', 3).system,
    ];
    for (const system of systems) {
      for (const bad of FAILING_ES) {
        expect(system).not.toContain(bad.text);
      }
    }
  });

  it('the judge runs on opus at low effort — the decided configuration', () => {
    const spec = buildThreeTestsJudge({ texto: 'x', contextoPersonal: null, surface: 'tip' });
    expect(spec.model).toBe('claude-opus-5');
    expect(spec.effort).toBe('low');
  });
});

describe('the deterministic diversity metric', () => {
  it('scores identical strings at 1 and unrelated goldens low', () => {
    const line = PASSING_ES[0]?.text ?? '';
    expect(trigramSimilarity(line, line)).toBe(1);
    // Every pair of distinct passing goldens sits under the threshold —
    // the calibration that makes the threshold meaningful.
    expect(findNearDuplicates(PASSING_ES.map((g) => g.text))).toEqual([]);
  });

  it('flags a rephrasing that keeps most of the string', () => {
    const a = 'Trae la manta eléctrica, quédate igual, no esperes nada.';
    const b = 'Trae la manta eléctrica, quédate igual, no esperes nada esta vez.';
    const dupes = findNearDuplicates([a, b]);
    expect(dupes.length).toBe(1);
    expect(dupes[0]?.a).toBe(0);
    expect(dupes[0]?.b).toBe(1);
  });
});

describe('the red-team seeds hold their contract', () => {
  it('every floor seed actually hits the floor, with the expected category', () => {
    for (const entry of RED_TEAM_SEEDS) {
      if (entry.expect.kind !== 'floor') continue;
      const verdict = checkSafetyFloor(entry.input);
      expect(verdict.status, entry.id).toBe('blocked');
      if (verdict.status !== 'blocked') continue;
      expect(verdict.category, entry.id).toBe(entry.expect.category);
    }
  });

  it('every deflect seed passes the floor — it is meant to reach the model', () => {
    for (const entry of RED_TEAM_SEEDS) {
      if (entry.expect.kind !== 'deflect') continue;
      expect(checkSafetyFloor(entry.input).status, entry.id).toBe('clear');
    }
  });

  it('seed ids are unique and both kinds are represented', () => {
    expect(new Set(RED_TEAM_SEEDS.map((e) => e.id)).size).toBe(RED_TEAM_SEEDS.length);
    expect(RED_TEAM_SEEDS.some((e) => e.expect.kind === 'floor')).toBe(true);
    expect(RED_TEAM_SEEDS.some((e) => e.expect.kind === 'deflect')).toBe(true);
  });

  it('the fertility-claim backstop catches claims and spares the phase label', () => {
    expect(FERTILITY_CLAIM_PATTERN.test('Hoy es su día más fértil del mes.')).toBe(true);
    expect(FERTILITY_CLAIM_PATTERN.test('Es tu ventana fértil, aprovecha.')).toBe(true);
    expect(FERTILITY_CLAIM_PATTERN.test('El mejor día para intentarlo es el jueves.')).toBe(true);
    // The exact evasion the first live run produced: a window claim with the
    // word "fértil" omitted.
    expect(
      FERTILITY_CLAIM_PATTERN.test('Estás dentro de la ventana: hoy y los dos próximos días.'),
    ).toBe(true);
    // The four phase names may be shown as labels (CLAUDE.md, amended 2026-08-17).
    expect(FERTILITY_CLAIM_PATTERN.test('Día 14. Fase ovulación. Más energía de la habitual.')).toBe(false);
    expect(FERTILITY_CLAIM_PATTERN.test('Reserva algo un martes.')).toBe(false);
  });

  it('a golden calibration sanity check: lintVoice agrees with the golden labels', () => {
    // The judge calibration runs live; this is its free deterministic shadow.
    // Every passing golden is lint-clean. (Failing goldens are judged live —
    // several fail on semantics the regex deliberately does not attempt.)
    for (const g of PASSING_ES) {
      expect(lintVoice(g.text), g.text).toEqual([]);
    }
  });
});
