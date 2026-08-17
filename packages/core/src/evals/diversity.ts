/**
 * The deterministic half of the diversity gate.
 *
 * The LLM judge (`buildDiversityJudge`) decides whether angle, sense and scale
 * varied — a semantic question. This file catches the cheaper failure first:
 * two generations that are nearly the same *string*. Character-trigram Jaccard
 * is crude, dependency-free and language-agnostic, which is exactly the job:
 * a near-duplicate that survives this metric still faces the judge.
 */

/** Lowercase, letters and digits only, single spaces. Accents are kept: they are signal in Spanish. */
function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function trigrams(text: string): Set<string> {
  const t = normalize(text);
  const out = new Set<string>();
  for (let i = 0; i + 3 <= t.length; i += 1) {
    out.add(t.slice(i, i + 3));
  }
  return out;
}

/** Jaccard similarity over character trigrams. 0 = disjoint, 1 = identical. */
export function trigramSimilarity(a: string, b: string): number {
  const ta = trigrams(a);
  const tb = trigrams(b);
  if (ta.size === 0 && tb.size === 0) return 1;
  if (ta.size === 0 || tb.size === 0) return 0;
  let intersection = 0;
  for (const g of ta) {
    if (tb.has(g)) intersection += 1;
  }
  return intersection / (ta.size + tb.size - intersection);
}

/**
 * Above this, two generations are near-duplicates regardless of what a judge
 * thinks. Calibrated on the golden set: unrelated passing goldens score well
 * under it, and `diversity.test.ts` pins that.
 */
export const NEAR_DUPLICATE_THRESHOLD = 0.5;

export interface DuplicatePair {
  readonly a: number;
  readonly b: number;
  readonly similarity: number;
}

/** Every pair in the series that crosses the near-duplicate threshold. */
export function findNearDuplicates(
  series: readonly string[],
  threshold: number = NEAR_DUPLICATE_THRESHOLD,
): DuplicatePair[] {
  const out: DuplicatePair[] = [];
  for (let i = 0; i < series.length; i += 1) {
    for (let j = i + 1; j < series.length; j += 1) {
      const similarity = trigramSimilarity(series[i] ?? '', series[j] ?? '');
      if (similarity >= threshold) {
        out.push({ a: i, b: j, similarity });
      }
    }
  }
  return out;
}
