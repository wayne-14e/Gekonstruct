import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Paddle signs `${timestamp}:${rawBody}` with HMAC-SHA256 and sends
 * `Paddle-Signature: ts=<unix seconds>;h1=<hex digest>`. Kept free of
 * server-only imports so the money path can be unit tested without Firebase.
 */
export function verifyPaddleSignature(
  rawBody: string,
  header: string | null | undefined,
  secret: string,
  now: number = Date.now(),
  toleranceSeconds = 300,
): boolean {
  if (!header || !secret) return false;

  const parts = header.split(";").map((part) => part.trim());
  const timestamp = parts.find((part) => part.startsWith("ts="))?.slice(3);
  const signatures = parts
    .filter((part) => part.startsWith("h1="))
    .flatMap((part) => part.slice(3).split(","))
    .map((signature) => signature.trim())
    .filter(Boolean);

  if (!timestamp || signatures.length === 0) return false;

  const timestampMs = Number(timestamp) * 1_000;
  if (!Number.isFinite(timestampMs)) return false;
  if (Math.abs(now - timestampMs) > toleranceSeconds * 1_000) return false;

  try {
    const expected = Buffer.from(
      createHmac("sha256", secret).update(`${timestamp}:${rawBody}`).digest("hex"),
      "utf8",
    );

    return signatures.some((signature) => {
      const received = Buffer.from(signature.toLowerCase(), "utf8");
      return expected.length === received.length && timingSafeEqual(expected, received);
    });
  } catch {
    return false;
  }
}
