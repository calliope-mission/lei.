/**
 * Plain-ISO date arithmetic in whole days, UTC-anchored.
 *
 * The v4 prototype parsed `new Date(iso + "T00:00:00")` — local time — and
 * subtracted milliseconds. That is off by one across a DST boundary, which for
 * a product whose entire output hangs off a day number is not acceptable.
 * Everything here works in integer days since the epoch.
 */

/** A calendar date with no time and no zone: `YYYY-MM-DD`. */
export type IsoDate = string;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isIsoDate(value: unknown): value is IsoDate {
  if (typeof value !== 'string') return false;
  const m = ISO_DATE.exec(value);
  if (!m) return false;
  // Reject 2026-02-31 and friends: round-trip through UTC and compare.
  return toEpochDay(value as IsoDate) !== null;
}

/** Days since 1970-01-01, or `null` if the string is not a real calendar date. */
export function toEpochDay(date: IsoDate): number | null {
  const m = ISO_DATE.exec(date);
  if (!m) return null;
  const [, y, mo, d] = m;
  const year = Number(y);
  const month = Number(mo);
  const day = Number(d);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const ms = Date.UTC(year, month - 1, day);
  if (Number.isNaN(ms)) return null;
  const back = new Date(ms);
  // Guards against overflow (e.g. Feb 31 silently becoming Mar 3).
  if (
    back.getUTCFullYear() !== year ||
    back.getUTCMonth() !== month - 1 ||
    back.getUTCDate() !== day
  ) {
    return null;
  }
  return Math.floor(ms / 86_400_000);
}

export function fromEpochDay(epochDay: number): IsoDate {
  const d = new Date(epochDay * 86_400_000);
  const y = String(d.getUTCFullYear()).padStart(4, '0');
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Whole days from `from` to `to`. Negative when `to` precedes `from`. */
export function daysBetween(from: IsoDate, to: IsoDate): number | null {
  const a = toEpochDay(from);
  const b = toEpochDay(to);
  if (a === null || b === null) return null;
  return b - a;
}

/**
 * Today in the *user's* local calendar, as an IsoDate.
 *
 * Deliberately takes the clock as an argument: every consumer passes it in, so
 * every code path is testable and nothing in `core` reads a global clock. This
 * is also what keeps prompt caching intact — a date must never be interpolated
 * into a cached system prompt.
 */
export function localToday(now: Date = new Date()): IsoDate {
  const y = String(now.getFullYear()).padStart(4, '0');
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
