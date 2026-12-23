export type RateLimitDecision =
  | { allowed: true; remaining: number }
  | { allowed: false; retryAfterSeconds: number };

export type FixedWindowRateLimiter = {
  check(key: string, now?: number): RateLimitDecision;
  reset(): void;
};

/**
 * Small in-memory fixed-window limiter for unauthenticated endpoints. It is per server
 * instance (like the PDF cache), which is enough to stop runaway loops and casual abuse
 * without adding a database round-trip to a marketing-page preview.
 */
export function createFixedWindowRateLimiter({
  windowMs,
  max,
  maxKeys = 5_000,
}: {
  windowMs: number;
  max: number;
  maxKeys?: number;
}): FixedWindowRateLimiter {
  const hits = new Map<string, number[]>();

  function prune(key: string, cutoff: number): number[] {
    const existing = hits.get(key);
    if (!existing) return [];
    const fresh = existing.filter((timestamp) => timestamp > cutoff);
    if (fresh.length === 0) hits.delete(key);
    else hits.set(key, fresh);
    return fresh;
  }

  return {
    check(key, now = Date.now()) {
      const cutoff = now - windowMs;

      if (hits.size > maxKeys) {
        for (const existingKey of [...hits.keys()]) {
          prune(existingKey, cutoff);
        }
        while (hits.size > maxKeys) {
          const oldestKey = hits.keys().next().value;
          if (typeof oldestKey !== "string") break;
          hits.delete(oldestKey);
        }
      }

      const fresh = prune(key, cutoff);
      if (fresh.length >= max) {
        const oldest = fresh[0] ?? now;
        return {
          allowed: false,
          retryAfterSeconds: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)),
        };
      }

      fresh.push(now);
      hits.set(key, fresh);
      return { allowed: true, remaining: Math.max(0, max - fresh.length) };
    },
    reset() {
      hits.clear();
    },
  };
}
