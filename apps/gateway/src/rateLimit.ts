/**
 * Per-principal rate limiting and a global spend circuit breaker.
 *
 * Two separate concerns, deliberately not merged:
 *
 *  - The **bucket** stops one device hammering the endpoint. Anonymous sessions
 *    are cheap to mint, so this is scoped per `user_id` *and* backed by the
 *    global breaker below rather than trusted on its own.
 *  - The **breaker** is the thing that stops a bad day becoming a bad invoice. It
 *    counts calls across every principal and trips hard.
 *
 * In-memory for stage one, which means it resets on deploy and does not span
 * instances. That is honest for a single-instance gateway and wrong the moment we
 * scale horizontally — `docs/architecture.md` records Redis as the phase-3 swap.
 * The interface is the seam that makes that a drop-in.
 */

export interface RateLimiter {
  /** `null` when allowed; a reason when refused. */
  check(userId: string, cost?: number): 'rate-limited' | 'quota-exceeded' | null;
}

export interface RateLimitConfig {
  /** Sustained calls per minute for one principal. */
  readonly perMinute: number;
  /** Burst allowance on top of the sustained rate. */
  readonly burst: number;
  /** Hard ceiling on total calls per rolling hour, across everyone. */
  readonly globalPerHour: number;
  readonly now?: () => number;
}

interface Bucket {
  tokens: number;
  updatedAt: number;
}

export function createRateLimiter(config: RateLimitConfig): RateLimiter {
  const now = config.now ?? (() => Date.now());
  const buckets = new Map<string, Bucket>();
  let globalWindowStart = now();
  let globalCount = 0;

  const refillPerMs = config.perMinute / 60_000;

  return {
    check(userId, cost = 1) {
      const t = now();

      // Global breaker first: a single principal must not be able to spend the
      // whole budget just because its own bucket happens to be full.
      if (t - globalWindowStart >= 3_600_000) {
        globalWindowStart = t;
        globalCount = 0;
      }
      if (globalCount + cost > config.globalPerHour) return 'quota-exceeded';

      const existing = buckets.get(userId);
      const bucket: Bucket = existing ?? { tokens: config.burst, updatedAt: t };
      if (existing) {
        const elapsed = t - bucket.updatedAt;
        bucket.tokens = Math.min(config.burst, bucket.tokens + elapsed * refillPerMs);
        bucket.updatedAt = t;
      }

      if (bucket.tokens < cost) {
        buckets.set(userId, bucket);
        return 'rate-limited';
      }

      bucket.tokens -= cost;
      buckets.set(userId, bucket);
      globalCount += cost;
      return null;
    },
  };
}
