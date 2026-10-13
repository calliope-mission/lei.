import { describe, expect, it } from 'vitest';
import { LATE_GRACE_DAYS, computeCycleState } from './state';
import { fromEpochDay, toEpochDay, type IsoDate } from './date';

function plus(date: IsoDate, days: number): IsoDate {
  return fromEpochDay(toEpochDay(date)! + days);
}

const ANCHOR: IsoDate = '2026-08-01';
const at = (anchor: IsoDate | null, today: IsoDate) =>
  computeCycleState({ anchor, cycleLen: 28, periodLen: 5, today });

describe('computeCycleState', () => {
  it('is unset with no anchor', () => {
    expect(at(null, ANCHOR)).toEqual({ status: 'unset' });
  });

  it('reports day 1 on the anchor date itself', () => {
    const s = at(ANCHOR, ANCHOR);
    expect(s.status).toBe('confident');
    if (s.status !== 'confident') return;
    expect(s.day).toBe(1);
    expect(s.phase).toBe('menstrual');
    expect(s.daysToPeriod).toBe(28);
  });

  it('goes late rather than silently rolling over to day 1', () => {
    // v4: (28 % 28) + 1 = 1 — it claimed her period had just started.
    const s = at(ANCHOR, plus(ANCHOR, 28));
    expect(s.status).toBe('late');
    if (s.status !== 'late') return;
    expect(s.day).toBe(29);
    expect(s.phase).toBe('luteal');
    expect(s.daysLate).toBe(1);
  });

  it('goes stale once the anchor is past the grace window', () => {
    const s = at(ANCHOR, plus(ANCHOR, 28 + LATE_GRACE_DAYS));
    expect(s.status).toBe('stale');
    if (s.status !== 'stale') return;
    expect(s.daysSinceAnchor).toBe(35);
  });

  it('never claims a confident day from a months-old anchor', () => {
    // The trust-killer: three cycles of drift rendered as certainty.
    for (const offset of [60, 90, 200, 400]) {
      expect(at(ANCHOR, plus(ANCHOR, offset)).status, `offset ${offset}`).toBe('stale');
    }
  });

  it('flags a future anchor as invalid input', () => {
    expect(at(plus(ANCHOR, 5), ANCHOR)).toEqual({ status: 'invalid', reason: 'anchor-in-future' });
  });

  it('is unaffected by a DST boundary', () => {
    // Europe/Madrid springs forward on 2026-03-29. Local-time millisecond
    // subtraction (what v4 did) is off by one across it.
    const s = at('2026-03-25', '2026-04-01');
    expect(s.status).toBe('confident');
    if (s.status !== 'confident') return;
    expect(s.day).toBe(8);
  });

  it('treats a malformed or impossible anchor as unset', () => {
    expect(at('not-a-date', ANCHOR)).toEqual({ status: 'unset' });
    expect(at('2026-02-31', ANCHOR)).toEqual({ status: 'unset' });
  });

  it('clamps the lengths it reports', () => {
    const s = computeCycleState({ anchor: ANCHOR, cycleLen: 99, periodLen: 0, today: ANCHOR });
    expect(s.status).toBe('confident');
    if (s.status !== 'confident') return;
    expect(s.cycleLen).toBe(40);
    expect(s.periodLen).toBe(2);
  });
});
