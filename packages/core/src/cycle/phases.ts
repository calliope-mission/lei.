/**
 * Phase allocation.
 *
 * The v4 prototype computed `ov = len - 14` and derived ranges from it with no
 * clamping. At `cycleLen=21, periodLen=7` that yields a follicular range of
 * `[8, 5]` — inverted, rendering a negative-width segment — while day 8
 * simultaneously resolved to `ovulation`, overlapping a menstrual range of
 * `[1, 7]`. This module allocates sequentially instead, so the four ranges are
 * always contiguous, non-empty, non-overlapping, and exactly cover the cycle.
 *
 * `phaseForDay` is derived from `phaseRanges` rather than reimplementing the
 * boundary logic, so the two can never disagree.
 */

export const PHASES = ['menstrual', 'follicular', 'ovulation', 'luteal'] as const;
export type Phase = (typeof PHASES)[number];

/** Inclusive day range, 1-based. */
export interface PhaseRange {
  readonly from: number;
  readonly to: number;
}

export type PhaseRanges = Readonly<Record<Phase, PhaseRange>>;

export const CYCLE_LEN_MIN = 20;
export const CYCLE_LEN_MAX = 40;
export const PERIOD_LEN_MIN = 2;
export const PERIOD_LEN_MAX = 10;

/** The luteal phase is the stable one; ovulation is placed relative to its start. */
const LUTEAL_NOMINAL = 14;
/** Ovulation is rendered as a three-day window: centre −1 .. centre +1. */
const OV_HALF_WIDTH = 1;

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

export function clampCycleLen(cycleLen: number): number {
  if (!Number.isFinite(cycleLen)) return 28;
  return clamp(Math.round(cycleLen), CYCLE_LEN_MIN, CYCLE_LEN_MAX);
}

export function clampPeriodLen(periodLen: number, cycleLen: number): number {
  const len = clampCycleLen(cycleLen);
  if (!Number.isFinite(periodLen)) return Math.min(5, len - 5);
  // Leave room for at least one follicular day, the three-day ovulation window,
  // and at least one luteal day.
  const hardMax = len - (OV_HALF_WIDTH * 2 + 1) - 2;
  return clamp(Math.round(periodLen), PERIOD_LEN_MIN, Math.min(PERIOD_LEN_MAX, hardMax));
}

/**
 * Four contiguous ranges covering `[1, cycleLen]`.
 *
 * Invariants asserted in `phases.test.ts` across every legal (cycleLen,
 * periodLen) pair: each range is non-empty, ranges are strictly ascending and
 * adjacent, and their union is exactly the cycle.
 */
export function phaseRanges(cycleLenRaw: number, periodLenRaw: number): PhaseRanges {
  const cycleLen = clampCycleLen(cycleLenRaw);
  const periodLen = clampPeriodLen(periodLenRaw, cycleLen);

  // Ovulation centre: nominally 14 days before the next period, but pulled
  // forward far enough to leave a follicular day and pushed back far enough to
  // leave a luteal day.
  const centre = clamp(
    cycleLen - LUTEAL_NOMINAL,
    periodLen + OV_HALF_WIDTH + 2,
    cycleLen - OV_HALF_WIDTH - 1,
  );

  const ovFrom = centre - OV_HALF_WIDTH;
  const ovTo = centre + OV_HALF_WIDTH;

  return {
    menstrual: { from: 1, to: periodLen },
    follicular: { from: periodLen + 1, to: ovFrom - 1 },
    ovulation: { from: ovFrom, to: ovTo },
    luteal: { from: ovTo + 1, to: cycleLen },
  };
}

/**
 * Phase for a given cycle day.
 *
 * Days past `cycleLen` — the period is overdue — resolve to `luteal`, which is
 * where she actually is. Days below 1 are treated as day 1 rather than throwing;
 * a UI should never have been able to ask, and a crash is worse than a clamp.
 */
export function phaseForDay(day: number, cycleLen: number, periodLen: number): Phase {
  const ranges = phaseRanges(cycleLen, periodLen);
  const d = Math.round(day);
  if (d <= ranges.menstrual.to) return 'menstrual';
  if (d <= ranges.follicular.to) return 'follicular';
  if (d <= ranges.ovulation.to) return 'ovulation';
  return 'luteal';
}
