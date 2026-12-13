import { describe, expect, it } from "vitest";
import {
  paddleEnvironmentsMatch,
  paddleEnvironmentForClient,
  paddleEnvironmentForKey,
} from "@/lib/billing/environment";

const LIVE_KEY = "pdl_live_apikey_01gtgztp8f4kek3yd4g1wrksa3";
const SANDBOX_KEY = "pdl_sdbx_apikey_01gtgztp8f4kek3yd4g1wrksa3";
const LIVE_TOKEN = "live_7d279f61a3499fed520f7cd8c08";
const SANDBOX_TOKEN = "test_b368d5e36a3499fed520f7cd8c0";

describe("Paddle environment detection", () => {
  it("reads the environment from the API key prefix", () => {
    expect(paddleEnvironmentForKey(LIVE_KEY)).toBe("production");
    expect(paddleEnvironmentForKey(SANDBOX_KEY)).toBe("sandbox");
  });

  it("treats missing or unknown API keys as unrecognized", () => {
    expect(paddleEnvironmentForKey(null)).toBeNull();
    expect(paddleEnvironmentForKey("")).toBeNull();
    expect(paddleEnvironmentForKey("pdl_other_key")).toBeNull();
  });

  it("reads the client environment from the token prefix", () => {
    expect(paddleEnvironmentForClient(LIVE_TOKEN, null)).toBe("production");
    expect(paddleEnvironmentForClient(SANDBOX_TOKEN, null)).toBe("sandbox");
    expect(paddleEnvironmentForClient(null, null)).toBeNull();
    expect(paddleEnvironmentForClient("nope", null)).toBeNull();
  });

  it("lets a valid override win and ignores an invalid override", () => {
    expect(paddleEnvironmentForClient(LIVE_TOKEN, "sandbox")).toBe("sandbox");
    expect(paddleEnvironmentForClient(SANDBOX_TOKEN, "production")).toBe(
      "production",
    );
    expect(paddleEnvironmentForClient(LIVE_TOKEN, "staging")).toBe("production");
    expect(paddleEnvironmentForClient(LIVE_TOKEN, "")).toBe("production");
  });

  it("matches two credentials in the same environment", () => {
    expect(paddleEnvironmentsMatch(LIVE_KEY, LIVE_TOKEN, null)).toBe(true);
    expect(paddleEnvironmentsMatch(SANDBOX_KEY, SANDBOX_TOKEN, "")).toBe(true);
  });

  it("rejects a mixed sandbox/live swap", () => {
    expect(paddleEnvironmentsMatch(LIVE_KEY, SANDBOX_TOKEN, null)).toBe(false);
    expect(paddleEnvironmentsMatch(SANDBOX_KEY, LIVE_TOKEN, null)).toBe(false);
  });

  it("rejects an override that disagrees with the API key", () => {
    expect(paddleEnvironmentsMatch(LIVE_KEY, LIVE_TOKEN, "sandbox")).toBe(false);
    expect(paddleEnvironmentsMatch(SANDBOX_KEY, SANDBOX_TOKEN, "production")).toBe(
      false,
    );
  });

  it("rejects unrecognized or missing values", () => {
    expect(paddleEnvironmentsMatch(null, LIVE_TOKEN, null)).toBe(false);
    expect(paddleEnvironmentsMatch(LIVE_KEY, null, null)).toBe(false);
    expect(paddleEnvironmentsMatch("pdl_other", LIVE_TOKEN, null)).toBe(false);
  });
});
