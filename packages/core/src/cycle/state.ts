import { daysBetween, toEpochDay, type IsoDate } from './date.js';
import {
  CYCLE_LEN_MAX,
  CYCLE_LEN_MIN,
  clampCycleLen,
  clampPeriodLen,
  phaseForDay,
  type Phase,
} from './phases.js';

/**
 * How many days past the expected period we still name a day number.
 *
 * Inside the grace window the honest reading is "late" — she is in a long luteal
 * phase and the next start simply has not been logged. Past it, the anchor is
 * too old to extrapolate from and the app says so. See `CycleState.stale`.
 */
export const LATE_GRACE_DAYS = 7;

export interface CycleInput {
  /** Period start dates, any order, duplicates tolerated. */
  readonly logs: readonly IsoDate[];
  readonly cycleLen: number;
  readonly periodLen: number;
  /** Today, in the user's local calendar. Injected — `core` reads no clock. */
  readonly today: IsoDate;
}

export type CycleState =
  /** No usable start date yet. The app has nothing to say and must say that. */
  | { readonly status: 'unset' }
  /** The most recent anchor is in the future — bad input, not a cycle state. */
  | { readonly status: 'invalid'; readonly reason: 'anchor-in-future' }
  | {
      readonly status: 'confident';
      readonly day: number;
      readonly phase: Phase;
      readonly daysToPeriod: number;
      readonly anchor: IsoDate;
      readonly cycleLen: number;
      readonly periodLen: number;
    }
  | {
      readonly status: 'late';
      readonly day: number;
      readonly phase: 'lutea';
      readonly daysLate: number;
      readonly anchor: IsoDate;
      readonly cycleLen: number;
      readonly periodLen: number;
    }
  /**
   * The anchor is more than one cycle plus the grace window old. We do not know
   * where she is, and guessing is how an app loses his trust silently. Nothing
   * in the original specs described this state; it is the honest counterpart to
   * "tendencies, never predictions".
   */
  | {
      readonly status: 'stale';
      readonly anchor: IsoDate;
      readonly daysSinceAnchor: number;
    };

/** Most recent logged start that is not in the future, or `null`. */
export function latestAnchor(logs: readonly IsoDate[], today: IsoDate): IsoDate | null {
  const todayEpoch = toEpochDay(today);
  if (todayEpoch === null) return null;

  let best: { date: IsoDate; epoch: number } | null = null;
  for (const log of logs) {
    const epoch = toEpochDay(log);
    if (epoch === null) continue;
    if (epoch > todayEpoch) continue;
    if (best === null || epoch > best.epoch) best = { date: log, epoch };
  }
  return best?.date ?? null;
}

/**
 * Mean of the gaps between consecutive logged starts, ignoring gaps outside the
 * plausible range. Returns `null` when there is not enough history — callers
 * fall back to his configured `cycleLen` rather than to a magic 28.
 */
export function averageCycleLength(logs: readonly IsoDate[]): number | null {
  const epochs = logs
    .map(toEpochDay)
    .filter((e): e is number => e !== null)
    .sort((a, b) => a - b);

  const gaps: number[] = [];
  for (let i = 1; i < epochs.length; i += 1) {
    const gap = epochs[i]! - epochs[i - 1]!;
    if (gap >= CYCLE_LEN_MIN && gap <= CYCLE_LEN_MAX) gaps.push(gap);
  }
  if (gaps.length === 0) return null;

  const mean = gaps.reduce((sum, g) => sum + g, 0) / gaps.length;
  return Math.round(mean);
}

/**
 * Where she is, or an explicit admission that we do not know.
 *
 * Anchors on the *most recent* logged start. The v4 prototype instead did
 * `day = (elapsed % cycleLen) + 1` from a single date, which assumes perfect
 * periodicity forever and drifts silently — three months on it renders a
 * confident, wrong day number, which is precisely the failure that destroys
 * trust without anyone noticing.
 */
export function computeCycleState(input: CycleInput): CycleState {
  const cycleLen = clampCycleLen(input.cycleLen);
  const periodLen = clampPeriodLen(input.periodLen, cycleLen);

  const anchor = latestAnchor(input.logs, input.today);
  if (anchor === null) {
    // Either there are no logs at all, or every log is in the future.
    const anyFuture = input.logs.some((log) => {
      const e = toEpochDay(log);
      const t = toEpochDay(input.today);
      return e !== null && t !== null && e > t;
    });
    return anyFuture ? { status: 'invalid', reason: 'anchor-in-future' } : { status: 'unset' };
  }

  const elapsed = daysBetween(anchor, input.today);
  if (elapsed === null) return { status: 'unset' };

  if (elapsed < cycleLen) {
    const day = elapsed + 1;
    return {
      status: 'confident',
      day,
      phase: phaseForDay(day, cycleLen, periodLen),
      daysToPeriod: cycleLen - elapsed,
      anchor,
      cycleLen,
      periodLen,
    };
  }

  if (elapsed < cycleLen + LATE_GRACE_DAYS) {
    return {
      status: 'late',
      day: elapsed + 1,
      phase: 'lutea',
      daysLate: elapsed - cycleLen + 1,
      anchor,
      cycleLen,
      periodLen,
    };
  }

  return { status: 'stale', anchor, daysSinceAnchor: elapsed };
}
