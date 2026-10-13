import { describe, expect, it } from 'vitest';
import { fromEpochDay, toEpochDay } from './cycle/date';
import { markShown, pick, type RotationState } from './rotation';

const IDS = Array.from({ length: 12 }, (_, i) => `m-${i + 1}`);
const fresh = (): RotationState => ({ seen: {}, round: {}, salt: 'user-salt' });
const day = (n: number) => fromEpochDay(toEpochDay('2026-09-01')! + n);

describe('pick', () => {
  it('gives the same hero for the same day', () => {
    const a = pick({ ids: IDS, band: 'menstrual', todayIso: day(3), state: fresh() });
    const b = pick({ ids: IDS, band: 'menstrual', todayIso: day(3), state: fresh() });
    expect(a).toEqual(b);
    expect(IDS).toContain(a.hero);
  });

  it('never repeats a hero inside a round across 60 simulated days', () => {
    let state = fresh();
    let heroes: string[] = [];
    for (let d = 0; d < 60; d += 1) {
      const { hero } = pick({ ids: IDS, band: 'menstrual', todayIso: day(d), state });
      expect(heroes, `day ${d}`).not.toContain(hero);
      heroes.push(hero);
      const next = markShown(state, 'menstrual', [hero], IDS);
      if ((next.round.menstrual ?? 0) > (state.round.menstrual ?? 0)) {
        expect(heroes.length).toBe(IDS.length);
        heroes = [];
      }
      state = next;
    }
    expect(state.round.menstrual).toBe(5);
  });

  it('orders unseen before seen and differs between rounds', () => {
    const seenTwo = { ...fresh(), seen: { menstrual: ['m-1', 'm-2'] } };
    const { order } = pick({ ids: IDS, band: 'menstrual', todayIso: day(0), state: seenTwo });
    expect(order.slice(10).sort()).toEqual(['m-1', 'm-2']);
    expect(order.slice().sort()).toEqual(IDS.slice().sort());

    const r0 = pick({ ids: IDS, band: 'menstrual', todayIso: day(0), state: fresh() }).order;
    const r1 = pick({ ids: IDS, band: 'menstrual', todayIso: day(0), state: { ...fresh(), round: { menstrual: 1 } } }).order;
    expect(r1).not.toEqual(r0);
  });
});

describe('markShown', () => {
  it('is pure and resets the band once it is exhausted', () => {
    const before = fresh();
    const after = markShown(before, 'late', ['l-1'], ['l-1', 'l-2']);
    expect(before).toEqual(fresh());
    expect(after.seen.late).toEqual(['l-1']);
    expect(after.round.late).toBe(0);

    const done = markShown(after, 'late', ['l-2'], ['l-1', 'l-2']);
    expect(done.seen.late).toEqual([]);
    expect(done.round.late).toBe(1);
  });
});
