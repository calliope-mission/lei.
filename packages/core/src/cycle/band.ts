import type { CycleState } from './state';

/**
 * The corpus key. Finer than a phase where the register changes (late luteal
 * is its own mood) and wider than one where the app has nothing precise to
 * say (`late`, `stale`, `any`).
 */
export const BANDS = [
  'menstrual',
  'follicular',
  'ovulation',
  'luteal-early',
  'luteal-late',
  'late',
  'stale',
  'any',
] as const;
export type Band = (typeof BANDS)[number];

/** The last days before the expected start read as late luteal. */
export const LUTEAL_LATE_DAYS = 4;

export function bandFor(state: CycleState): Band {
  switch (state.status) {
    case 'confident':
      if (state.phase !== 'luteal') return state.phase;
      return state.daysToPeriod <= LUTEAL_LATE_DAYS ? 'luteal-late' : 'luteal-early';
    case 'late':
      return 'late';
    case 'stale':
      return 'stale';
    default:
      return 'any';
  }
}
