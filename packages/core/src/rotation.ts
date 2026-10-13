import type { Band } from './cycle/band';

/**
 * Generic-move rotation: no repeat inside a band until the band is exhausted,
 * deterministic for a given (salt, band, round, day). No clock, no storage —
 * the state lives in the vault and is handed in.
 */
export interface RotationState {
  seen: Record<string, string[]>;
  round: Record<string, number>;
  salt: string;
}

export function fnv1a(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher–Yates over a copy. */
export function shuffle<T>(items: readonly T[], rand: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = out[i]!;
    out[i] = out[j]!;
    out[j] = tmp;
  }
  return out;
}

export interface PickInput {
  /** Every id in the band, from the corpus. Must be non-empty. */
  ids: readonly string[];
  band: Band;
  todayIso: string;
  state: RotationState;
}

/** `hero` is today's move; `order` is what "another" walks, unseen first. */
export function pick({ ids, band, todayIso, state }: PickInput): { hero: string; order: string[] } {
  const seen = new Set(state.seen[band] ?? []);
  const rand = mulberry32(fnv1a(state.salt + band + (state.round[band] ?? 0)));
  const unseen = ids.filter((id) => !seen.has(id));
  const order = [...shuffle(unseen, rand), ...shuffle(ids.filter((id) => seen.has(id)), rand)];
  const hero = order[unseen.length === 0 ? 0 : fnv1a(todayIso) % unseen.length] ?? '';
  return { hero, order };
}

/** Records `shown` for the band; once every id in `ids` has been seen the band resets and the round advances. */
export function markShown(
  state: RotationState,
  band: Band,
  shown: readonly string[],
  ids: readonly string[],
): RotationState {
  const seen = [...new Set([...(state.seen[band] ?? []), ...shown])];
  const exhausted = ids.every((id) => seen.includes(id));
  return {
    salt: state.salt,
    seen: { ...state.seen, [band]: exhausted ? [] : seen },
    round: { ...state.round, [band]: (state.round[band] ?? 0) + (exhausted ? 1 : 0) },
  };
}
