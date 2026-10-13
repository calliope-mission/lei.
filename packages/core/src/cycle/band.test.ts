import { describe, expect, it } from 'vitest';
import { bandFor } from './band';
import { computeCycleState } from './state';
import { fromEpochDay, toEpochDay, type IsoDate } from './date';

const ANCHOR: IsoDate = '2026-08-01';
const plus = (days: number) => fromEpochDay(toEpochDay(ANCHOR)! + days);
const onDay = (day: number) =>
  bandFor(computeCycleState({ anchor: ANCHOR, cycleLen: 28, periodLen: 5, today: plus(day - 1) }));

describe('bandFor', () => {
  it('maps the 28/5 cycle day by day', () => {
    expect(onDay(1)).toBe('menstrual');
    expect(onDay(5)).toBe('menstrual');
    expect(onDay(6)).toBe('follicular');
    expect(onDay(13)).toBe('ovulation');
    expect(onDay(16)).toBe('luteal-early');
    expect(onDay(24)).toBe('luteal-early');
    // daysToPeriod = 28 - 24 = 4 on day 25.
    expect(onDay(25)).toBe('luteal-late');
    expect(onDay(28)).toBe('luteal-late');
    expect(onDay(29)).toBe('late');
    expect(onDay(35)).toBe('late');
    expect(onDay(36)).toBe('stale');
  });

  it('is "any" when there is nothing to read from', () => {
    expect(bandFor({ status: 'unset' })).toBe('any');
    expect(bandFor({ status: 'invalid', reason: 'anchor-in-future' })).toBe('any');
  });
});
