import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifyPaddleSignature } from "@/lib/billing/paddle-signature";

const secret = "pdl_ntfset_test_secret";
const body = JSON.stringify({ event_type: "transaction.completed" });
const now = 1_800_000_000_000;
const ts = Math.floor(now / 1_000);

function sign(timestamp: number, value = body, key = secret): string {
  return createHmac("sha256", key).update(`${timestamp}:${value}`).digest("hex");
}

function header(timestamp: number, signature: string): string {
  return `ts=${timestamp};h1=${signature}`;
}

describe("Paddle webhook signature", () => {
  it("accepts a signature over the timestamp and exact raw body", () => {
    expect(verifyPaddleSignature(body, header(ts, sign(ts)), secret, now)).toBe(true);
  });

  it("accepts an uppercase digest", () => {
    expect(
      verifyPaddleSignature(body, header(ts, sign(ts).toUpperCase()), secret, now),
    ).toBe(true);
  });

  it("accepts one valid signature among rotated digests", () => {
    const value = `ts=${ts};h1=${sign(ts, body, "old-secret")},${sign(ts)}`;
    expect(verifyPaddleSignature(body, value, secret, now)).toBe(true);
  });

  it("rejects a modified body", () => {
    expect(verifyPaddleSignature(`${body} `, header(ts, sign(ts)), secret, now)).toBe(
      false,
    );
  });

  it("rejects a signature made with another secret", () => {
    expect(
      verifyPaddleSignature(body, header(ts, sign(ts, body, "wrong")), secret, now),
    ).toBe(false);
  });

  it("rejects stale timestamps outside the tolerance", () => {
    expect(
      verifyPaddleSignature(body, header(ts, sign(ts)), secret, now + 301_000),
    ).toBe(false);
  });

  it("rejects missing, empty and malformed headers without throwing", () => {
    expect(verifyPaddleSignature(body, null, secret, now)).toBe(false);
    expect(verifyPaddleSignature(body, "", secret, now)).toBe(false);
    expect(verifyPaddleSignature(body, "h1=abc", secret, now)).toBe(false);
    expect(verifyPaddleSignature(body, "ts=nope;h1=abc", secret, now)).toBe(false);
    expect(verifyPaddleSignature(body, `ts=${ts};h1=not-a-digest`, secret, now)).toBe(
      false,
    );
  });
});
