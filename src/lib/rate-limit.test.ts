import { describe, expect, it } from "vitest";
import { createFixedWindowRateLimiter } from "@/lib/rate-limit";

describe("createFixedWindowRateLimiter", () => {
  it("allows requests up to the limit and reports retry time after that", () => {
    const limiter = createFixedWindowRateLimiter({ windowMs: 60_000, max: 2 });

    expect(limiter.check("ip", 1_000)).toEqual({ allowed: true, remaining: 1 });
    expect(limiter.check("ip", 2_000)).toEqual({ allowed: true, remaining: 0 });

    const denied = limiter.check("ip", 3_000);
    expect(denied.allowed).toBe(false);
    if (!denied.allowed) {
      expect(denied.retryAfterSeconds).toBe(58);
    }
  });

  it("resets after the window and isolates keys", () => {
    const limiter = createFixedWindowRateLimiter({ windowMs: 10_000, max: 1 });

    expect(limiter.check("a", 0).allowed).toBe(true);
    expect(limiter.check("b", 0).allowed).toBe(true);
    expect(limiter.check("a", 5_000).allowed).toBe(false);
    expect(limiter.check("a", 10_001)).toEqual({ allowed: true, remaining: 0 });
  });
});
