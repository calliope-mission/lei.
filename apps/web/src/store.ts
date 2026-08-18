import { isIsoDate, clampCycleLen, clampPeriodLen, type IsoDate } from '@her/core/cycle';

/**
 * Where the cycle configuration lives: this device, and nowhere else.
 *
 * Slice 1 deliberately does NOT write to the `cycles` table, even though the
 * schema, the RLS policy and an authenticated session are all in place. Two
 * reasons, and the second is the load-bearing one:
 *
 * 1. `docs/legal/responsabilidades.md` leaves open whether tier 1 should be
 *    encrypted client-side. Writing plaintext dates now would mean rebuilding
 *    this path later, or worse, quietly keeping the plaintext.
 * 2. Until `dpia.md` §4 closes, holding no health data about a non-user on the
 *    server is the position that needs no argument.
 *
 * The server never needed the date anyway: day and phase are computed here and
 * only the derived values are ever sent. Cross-device sync is a later slice and
 * an explicit decision, not a side effect of shipping a form.
 *
 * One date, not a history. A list of her period dates rendered on screen is the
 * log-of-her that `brand.md` forbids outright.
 */

const KEY = 'her.cycle.v1';

export interface CycleSettings {
  /** The last start he knows about. `null` until he tells us. */
  readonly anchor: IsoDate | null;
  readonly cycleLen: number;
  readonly periodLen: number;
}

export const DEFAULTS: CycleSettings = {
  anchor: null,
  cycleLen: 28,
  periodLen: 5,
};

interface StoredShape {
  anchor?: unknown;
  cycleLen?: unknown;
  periodLen?: unknown;
}

/** Never throws. A corrupt or absent store reads as "he has not told us yet". */
export function loadSettings(): CycleSettings {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return DEFAULTS; // private mode, or storage disabled
  }
  if (raw === null) return DEFAULTS;

  let parsed: StoredShape;
  try {
    parsed = JSON.parse(raw) as StoredShape;
  } catch {
    return DEFAULTS;
  }

  const anchor = isIsoDate(parsed.anchor) ? parsed.anchor : null;
  const cycleLen =
    typeof parsed.cycleLen === 'number' ? clampCycleLen(parsed.cycleLen) : DEFAULTS.cycleLen;
  const periodLen =
    typeof parsed.periodLen === 'number'
      ? clampPeriodLen(parsed.periodLen, cycleLen)
      : DEFAULTS.periodLen;

  return { anchor, cycleLen, periodLen };
}

export function saveSettings(settings: CycleSettings): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Storage full or blocked. The in-memory state still drives this session;
    // failing loudly here would be a worse experience than forgetting.
  }
}

/** Deletion means deletion — `consent-es.md` promises no soft delete anywhere. */
export function clearSettings(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* nothing to do, and nothing worth interrupting him for */
  }
}
