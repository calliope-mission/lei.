import { describe, expect, it } from 'vitest';
import {
  CYCLE_LEN_MAX,
  CYCLE_LEN_MIN,
  PERIOD_LEN_MAX,
  PERIOD_LEN_MIN,
  PHASES,
  clampPeriodLen,
  phaseForDay,
  phaseRanges,
} from './phases';

/** Every legal (cycleLen, periodLen) pair, including the ones v4 got wrong. */
function everyLegalPair(): Array<[number, number]> {
  const pairs: Array<[number, number]> = [];
  for (let len = CYCLE_LEN_MIN; len <= CYCLE_LEN_MAX; len += 1) {
    for (let per = PERIOD_LEN_MIN; per <= PERIOD_LEN_MAX; per += 1) {
      pairs.push([len, per]);
    }
  }
  return pairs;
}

describe('phaseRanges invariants', () => {
  it('never returns an inverted range', () => {
    for (const [len, per] of everyLegalPair()) {
      const r = phaseRanges(len, per);
      for (const phase of PHASES) {
        expect(r[phase].to, `${phase} at len=${len} per=${per}`).toBeGreaterThanOrEqual(
          r[phase].from,
        );
      }
    }
  });

  it('covers [1, cycleLen] exactly, with no gap and no overlap', () => {
    for (const [len, per] of everyLegalPair()) {
      const r = phaseRanges(len, per);
      expect(r.menstrual.from, `len=${len} per=${per}`).toBe(1);
      expect(r.follicular.from).toBe(r.menstrual.to + 1);
      expect(r.ovulation.from).toBe(r.follicular.to + 1);
      expect(r.luteal.from).toBe(r.ovulation.to + 1);
      expect(r.luteal.to, `len=${len} per=${per}`).toBe(len);
    }
  });

  it('gives every phase at least one day', () => {
    for (const [len, per] of everyLegalPair()) {
      const r = phaseRanges(len, per);
      for (const phase of PHASES) {
        const width = r[phase].to - r[phase].from + 1;
        expect(width, `${phase} at len=${len} per=${per}`).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('agrees with phaseForDay on every day of every legal cycle', () => {
    for (const [len, per] of everyLegalPair()) {
      const r = phaseRanges(len, per);
      for (let day = 1; day <= len; day += 1) {
        const fromRanges = PHASES.find((p) => day >= r[p].from && day <= r[p].to);
        expect(phaseForDay(day, len, per), `day ${day} at len=${len} per=${per}`).toBe(fromRanges);
      }
    }
  });
});

describe('the v4 short-cycle defect', () => {
  it('does not invert follicular at cycleLen=21, periodLen=7', () => {
    // v4: ov = 21 - 14 = 7, follicular = [8, 5] — inverted, negative bar width,
    // and day 8 resolved to `ovulation` while menstrual claimed [1, 7].
    const r = phaseRanges(21, 7);
    expect(r.follicular.to).toBeGreaterThanOrEqual(r.follicular.from);
    expect(phaseForDay(8, 21, 7)).toBe('follicular');
    expect(phaseForDay(7, 21, 7)).toBe('menstrual');
  });

  it('does not let a long period swallow the follicular phase', () => {
    // v4: cycleLen=21, periodLen=5 → ov=7, follicular=[6,5] (empty).
    const r = phaseRanges(21, 5);
    expect(r.follicular.to - r.follicular.from + 1).toBeGreaterThanOrEqual(1);
  });
});

describe('the ordinary case still behaves as the prototype intended', () => {
  it('matches the 28/5 layout', () => {
    const r = phaseRanges(28, 5);
    expect(r).toEqual({
      menstrual: { from: 1, to: 5 },
      follicular: { from: 6, to: 12 },
      ovulation: { from: 13, to: 15 },
      luteal: { from: 16, to: 28 },
    });
  });
});

describe('clamping', () => {
  it('pulls an out-of-range period length into something allocatable', () => {
    expect(clampPeriodLen(10, 20)).toBeLessThanOrEqual(20 - 5);
    expect(clampPeriodLen(0, 28)).toBe(PERIOD_LEN_MIN);
    expect(clampPeriodLen(Number.NaN, 28)).toBe(5);
  });

  it('treats an overdue day as luteal rather than throwing', () => {
    expect(phaseForDay(35, 28, 5)).toBe('luteal');
    expect(phaseForDay(0, 28, 5)).toBe('menstrual');
  });
});
