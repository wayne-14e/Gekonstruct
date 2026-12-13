import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  extractWebhookClientIp,
  ipMatchesCidr,
  isAllowedPaddleWebhookRequest,
  parseIpv4,
  resetPaddleIpCache,
} from "@/lib/billing/paddle-ips";

const SAMPLE_CIDRS = ["34.237.3.244/32", "34.195.105.136/32", "52.11.166.0/24"];

beforeEach(() => {
  resetPaddleIpCache();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Paddle IP allowlist helpers", () => {
  it("parses IPv4 and IPv4-mapped IPv6 addresses", () => {
    expect(parseIpv4("34.237.3.244")).toBe(0x22ed03f4);
    expect(parseIpv4("::ffff:34.237.3.244")).toBe(0x22ed03f4);
    expect(parseIpv4("999.0.0.1")).toBeNull();
    expect(parseIpv4("not-an-ip")).toBeNull();
  });

  it("matches /32 and subnet CIDRs", () => {
    expect(ipMatchesCidr("34.237.3.244", "34.237.3.244/32")).toBe(true);
    expect(ipMatchesCidr("34.237.3.245", "34.237.3.244/32")).toBe(false);
    expect(ipMatchesCidr("52.11.166.252", "52.11.166.0/24")).toBe(true);
    expect(ipMatchesCidr("::ffff:52.11.166.252", "52.11.166.0/24")).toBe(true);
  });

  it("prefers x-vercel-forwarded-for over x-forwarded-for", () => {
    const headers = new Headers({
      "x-forwarded-for": "1.1.1.1, 2.2.2.2",
      "x-vercel-forwarded-for": "34.237.3.244",
    });
    expect(extractWebhookClientIp(headers)).toBe("34.237.3.244");
  });

  it("allows requests matching Paddle /ips in production and rejects others", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: { ipv4_cidrs: SAMPLE_CIDRS } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const allowed = await isAllowedPaddleWebhookRequest(
      new Headers({ "x-vercel-forwarded-for": "34.237.3.244" }),
      { isProduction: true, apiBase: "https://api.paddle.com" },
    );
    expect(allowed).toEqual({ allowed: true });

    const denied = await isAllowedPaddleWebhookRequest(
      new Headers({ "x-vercel-forwarded-for": "203.0.113.9" }),
      { isProduction: true, apiBase: "https://api.paddle.com" },
    );
    expect(denied).toEqual({
      allowed: false,
      status: 403,
      reason: "IP not allowlisted.",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith("https://api.paddle.com/ips", {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
  });

  it("fails closed with 503 if Paddle /ips cannot be reached", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, status: 500 }),
    );

    const result = await isAllowedPaddleWebhookRequest(
      new Headers({ "x-real-ip": "34.237.3.244" }),
      { isProduction: true, apiBase: "https://api.paddle.com" },
    );
    expect(result).toEqual({
      allowed: false,
      status: 503,
      reason: "IP allowlist unavailable.",
    });
  });

  it("allows loopback in non-production without calling /ips", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const result = await isAllowedPaddleWebhookRequest(new Headers(), {
      isProduction: false,
      apiBase: "https://sandbox-api.paddle.com",
    });
    expect(result).toEqual({ allowed: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
