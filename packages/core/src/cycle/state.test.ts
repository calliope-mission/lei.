import { describe, expect, it } from 'vitest';
import { LATE_GRACE_DAYS, averageCycleLength, computeCycleState, latestAnchor } from './state.js';
import { fromEpochDay, toEpochDay, type IsoDate } from './date.js';

function plus(date: IsoDate, days: number): IsoDate {
  return fromEpochDay(toEpochDay(date)! + days);
}

const ANCHOR: IsoDate = '2026-08-01';

describe('computeCycleState', () => {
  it('is unset with no logs', () => {
    expect(computeCycleState({ logs: [], cycleLen: 28, periodLen: 5, today: ANCHOR })).toEqual({
      status: 'unset',
    });
  });

  it('reports day 1 on the anchor date itself', () => {
    const s = computeCycleState({
      logs: [ANCHOR],
      cycleLen: 28,
      periodLen: 5,
      today: ANCHOR,
    });
    expect(s.status).toBe('confident');
    if (s.status !== 'confident') return;
    expect(s.day).toBe(1);
    expect(s.phase).toBe('menstrual');
    expect(s.daysToPeriod).toBe(28);
  });

  it('anchors on the most recent log, not the first', () => {
    // The defect this pins: v4 modulo-extrapolated from whatever date was in the
    // input box, so a stale first entry produced a confident wrong day forever.
    const older = ANCHOR;
    const newer = plus(ANCHOR, 30);
    const s = computeCycleState({
      logs: [older, newer],
      cycleLen: 28,
      periodLen: 5,
      today: plus(newer, 3),
    });
    expect(s.status).toBe('confident');
    if (s.status !== 'confident') return;
    expect(s.anchor).toBe(newer);
    expect(s.day).toBe(4);
  });

  it('goes late rather than silently rolling over to day 1', () => {
    // v4: (28 % 28) + 1 = 1 — it claimed her period had just started.
    const s = computeCycleState({
      logs: [ANCHOR],
      cycleLen: 28,
      periodLen: 5,
      today: plus(ANCHOR, 28),
    });
    expect(s.status).toBe('late');
    if (s.status !== 'late') return;
    expect(s.day).toBe(29);
    expect(s.phase).toBe('lutea');
    expect(s.daysLate).toBe(1);
  });

  it('goes stale once the anchor is past the grace window', () => {
    const s = computeCycleState({
      logs: [ANCHOR],
      cycleLen: 28,
      periodLen: 5,
      today: plus(ANCHOR, 28 + LATE_GRACE_DAYS),
    });
    expect(s.status).toBe('stale');
    if (s.status !== 'stale') return;
    expect(s.daysSinceAnchor).toBe(35);
  });

  it('never claims a confident day from a months-old anchor', () => {
    // The trust-killer: three cycles of drift rendered as certainty.
    for (const offset of [60, 90, 200, 400]) {
      const s = computeCycleState({
        logs: [ANCHOR],
        cycleLen: 28,
        periodLen: 5,
        today: plus(ANCHOR, offset),
      });
      expect(s.status, `offset ${offset}`).toBe('stale');
    }
  });

  it('flags a future anchor as invalid input', () => {
    const s = computeCycleState({
      logs: [plus(ANCHOR, 5)],
      cycleLen: 28,
      periodLen: 5,
      today: ANCHOR,
    });
    expect(s).toEqual({ status: 'invalid', reason: 'anchor-in-future' });
  });

  it('is unaffected by a DST boundary', () => {
    // Europe/Madrid springs forward on 2026-03-29. Local-time millisecond
    // subtraction (what v4 did) is off by one across it.
    const before: IsoDate = '2026-03-25';
    const s = computeCycleState({
      logs: [before],
      cycleLen: 28,
      periodLen: 5,
      today: '2026-04-01',
    });
    expect(s.status).toBe('confident');
    if (s.status !== 'confident') return;
    expect(s.day).toBe(8);
  });

  it('ignores malformed and impossible dates', () => {
    const s = computeCycleState({
      logs: ['not-a-date', '2026-02-31', ANCHOR],
      cycleLen: 28,
      periodLen: 5,
      today: plus(ANCHOR, 2),
    });
    expect(s.status).toBe('confident');
    if (s.status !== 'confident') return;
    expect(s.anchor).toBe(ANCHOR);
  });
});

describe('latestAnchor', () => {
  it('ignores future logs', () => {
    expect(latestAnchor([plus(ANCHOR, 10), ANCHOR], plus(ANCHOR, 1))).toBe(ANCHOR);
  });
});

describe('averageCycleLength', () => {
  it('needs two usable logs', () => {
    expect(averageCycleLength([])).toBeNull();
    expect(averageCycleLength([ANCHOR])).toBeNull();
  });

  it('averages plausible gaps and discards the rest', () => {
    const logs = [ANCHOR, plus(ANCHOR, 27), plus(ANCHOR, 56)];
    expect(averageCycleLength(logs)).toBe(28); // gaps 27 and 29
  });

  it('discards an implausible gap rather than skewing the mean', () => {
    const logs = [ANCHOR, plus(ANCHOR, 28), plus(ANCHOR, 400)];
    expect(averageCycleLength(logs)).toBe(28);
  });

  it('returns null when every gap is implausible', () => {
    expect(averageCycleLength([ANCHOR, plus(ANCHOR, 3)])).toBeNull();
  });
});
