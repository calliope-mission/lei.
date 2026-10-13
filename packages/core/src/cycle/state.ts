import { daysBetween, type IsoDate } from './date';
import { clampCycleLen, clampPeriodLen, phaseForDay, type Phase } from './phases';

/**
 * How many days past the expected period we still name a day number.
 *
 * Inside the grace window the honest reading is "late" — she is in a long luteal
 * phase and the next start simply has not been entered. Past it, the anchor is
 * too old to extrapolate from and the app says so. See `CycleState.stale`.
 */
export const LATE_GRACE_DAYS = 7;

export interface CycleInput {
  /** The one period start he entered. No history — decision 6. */
  readonly anchor: IsoDate | null;
  readonly cycleLen: number;
  readonly periodLen: number;
  /** Today, in the user's local calendar. Injected — `core` reads no clock. */
  readonly today: IsoDate;
}

export type CycleState =
  /** No usable start date yet. The app has nothing to say and must say that. */
  | { readonly status: 'unset' }
  /** The anchor is in the future — bad input, not a cycle state. */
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
      readonly phase: 'luteal';
      readonly daysLate: number;
      readonly anchor: IsoDate;
      readonly cycleLen: number;
      readonly periodLen: number;
    }
  /**
   * The anchor is more than one cycle plus the grace window old. We do not know
   * where she is, and guessing is how an app loses his trust silently. It is
   * the honest counterpart to "tendencies, never predictions".
   */
  | {
      readonly status: 'stale';
      readonly anchor: IsoDate;
      readonly daysSinceAnchor: number;
    };

/**
 * Where she is, or an explicit admission that we do not know.
 *
 * The v4 prototype did `day = (elapsed % cycleLen) + 1`, which assumes perfect
 * periodicity forever and drifts silently — three months on it renders a
 * confident, wrong day number, which is precisely the failure that destroys
 * trust without anyone noticing. Here a day number is only ever named within
 * one cycle plus the grace window of the anchor.
 */
export function computeCycleState(input: CycleInput): CycleState {
  const cycleLen = clampCycleLen(input.cycleLen);
  const periodLen = clampPeriodLen(input.periodLen, cycleLen);

  const anchor = input.anchor;
  if (anchor === null) return { status: 'unset' };

  // A malformed anchor or today is treated as no anchor at all.
  const elapsed = daysBetween(anchor, input.today);
  if (elapsed === null) return { status: 'unset' };
  if (elapsed < 0) return { status: 'invalid', reason: 'anchor-in-future' };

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
      phase: 'luteal',
      daysLate: elapsed - cycleLen + 1,
      anchor,
      cycleLen,
      periodLen,
    };
  }

  return { status: 'stale', anchor, daysSinceAnchor: elapsed };
}
