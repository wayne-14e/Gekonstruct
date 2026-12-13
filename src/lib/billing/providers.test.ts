import { afterEach, describe, expect, it, vi } from "vitest";

// `providers` is a server module; mock the marker so the gate can be tested.
vi.mock("server-only", () => ({}));

import { isPaddleConfigured } from "@/lib/billing/providers";

const BASE_ENV: Record<string, string> = {
  PADDLE_API_KEY: "pdl_live_apikey_01gtgztp8f4kek3yd4g1wrksa3",
  PADDLE_WEBHOOK_SECRET: "pdl_ntfset_01m9pyxpm9wj476tpvh1g1k37q",
  NEXT_PUBLIC_PADDLE_CLIENT_TOKEN: "live_7d279f61a3499fed520f7cd8c08",
  NEXT_PUBLIC_PADDLE_ENVIRONMENT: "",
  PADDLE_FLEX_1_PRICE_ID: "pri_flex_1",
  PADDLE_FLEX_2_PRICE_ID: "pri_flex_2",
  PADDLE_FLEX_5_PRICE_ID: "pri_flex_5",
  PADDLE_BUILDER_MONTHLY_PRICE_ID: "pri_builder_monthly",
  PADDLE_BUILDER_ANNUAL_PRICE_ID: "pri_builder_annual",
};

function configure(overrides: Record<string, string> = {}): void {
  for (const [name, value] of Object.entries({ ...BASE_ENV, ...overrides })) {
    vi.stubEnv(name, value);
  }
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("isPaddleConfigured", () => {
  it("accepts a complete live configuration", () => {
    configure();
    expect(isPaddleConfigured()).toBe(true);
  });

  it("accepts a complete sandbox configuration", () => {
    configure({
      PADDLE_API_KEY: "pdl_sdbx_apikey_01gtgztp8f4kek3yd4g1wrksa3",
      NEXT_PUBLIC_PADDLE_CLIENT_TOKEN: "test_b368d5e36a3499fed520f7cd8c0",
    });
    expect(isPaddleConfigured()).toBe(true);
  });

  it("rejects a half-finished swap: live key with a sandbox token", () => {
    configure({ NEXT_PUBLIC_PADDLE_CLIENT_TOKEN: "test_b368d5e36a3499fed520f7cd8c0" });
    expect(isPaddleConfigured()).toBe(false);
  });

  it("rejects a half-finished swap: sandbox key with a live token", () => {
    configure({ PADDLE_API_KEY: "pdl_sdbx_apikey_01gtgztp8f4kek3yd4g1wrksa3" });
    expect(isPaddleConfigured()).toBe(false);
  });

  it("rejects an environment override that disagrees with the key", () => {
    configure({ NEXT_PUBLIC_PADDLE_ENVIRONMENT: "sandbox" });
    expect(isPaddleConfigured()).toBe(false);
  });

  it("rejects an unrecognized API key prefix", () => {
    configure({ PADDLE_API_KEY: "pdl_other_apikey" });
    expect(isPaddleConfigured()).toBe(false);
  });

  it("rejects a missing webhook secret", () => {
    configure({ PADDLE_WEBHOOK_SECRET: "" });
    expect(isPaddleConfigured()).toBe(false);
  });

  it("rejects a missing price id", () => {
    configure({ PADDLE_BUILDER_ANNUAL_PRICE_ID: "" });
    expect(isPaddleConfigured()).toBe(false);
  });
});
