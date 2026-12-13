import "server-only";

import { z } from "zod";
import { paddleApiBase } from "@/lib/billing/providers";

const CACHE_TTL_MS = 15 * 60 * 1_000;
const REFRESH_MIN_AGE_MS = 60 * 1_000;

const PaddleIpsResponseSchema = z.object({
  data: z.object({
    ipv4_cidrs: z.array(z.string().min(1)),
  }),
});

type CachedAllowlist = {
  apiBase: string;
  cidrs: string[];
  fetchedAt: number;
};

let cache: CachedAllowlist | null = null;

/** Parse an IPv4 address (or IPv4-mapped IPv6 `::ffff:a.b.c.d`) into an unsigned 32-bit int. */
export function parseIpv4(rawIp: string): number | null {
  const trimmed = rawIp.trim();
  const normalized = trimmed.startsWith("::ffff:") ? trimmed.slice(7) : trimmed;
  const parts = normalized.split(".");
  if (parts.length !== 4) return null;

  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const octet = Number(part);
    if (octet < 0 || octet > 255) return null;
    value = (value * 256) + octet;
  }
  return value >>> 0;
}

/** Check whether an IPv4 address falls inside a CIDR block (e.g. `34.237.3.244/32`). */
export function ipMatchesCidr(ip: string, cidr: string): boolean {
  const ipInt = parseIpv4(ip);
  if (ipInt === null) return false;

  const [network, prefixRaw] = cidr.trim().split("/");
  const netInt = parseIpv4(network ?? "");
  if (netInt === null) return false;

  const prefix = prefixRaw === undefined ? 32 : Number(prefixRaw);
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) return false;

  if (prefix === 0) return true;
  const mask = (~((1 << (32 - prefix)) - 1)) >>> 0;
  return (ipInt & mask) === (netInt & mask);
}

export function extractWebhookClientIp(headers: Headers): string | null {
  const candidates = [
    headers.get("x-vercel-forwarded-for"),
    headers.get("x-real-ip"),
    headers.get("x-forwarded-for"),
  ];

  for (const header of candidates) {
    if (!header) continue;
    const first = header.split(",")[0]?.trim();
    if (first) return first;
  }
  return null;
}

function isLoopbackIp(ip: string): boolean {
  const trimmed = ip.trim();
  return trimmed === "127.0.0.1" || trimmed === "::1" || trimmed === "::ffff:127.0.0.1";
}

export function resetPaddleIpCache(): void {
  cache = null;
}

async function fetchAllowlistCidrs(apiBase: string): Promise<string[]> {
  const response = await fetch(`${apiBase}/ips`, {
    headers: { Accept: "application/json" },
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch Paddle webhook IPs (${response.status}).`);
  }

  const parsed = PaddleIpsResponseSchema.safeParse(await response.json());
  if (!parsed.success) {
    throw new Error("Paddle /ips response did not match expected schema.");
  }
  return parsed.data.data.ipv4_cidrs;
}

async function getAllowlistCidrs(apiBase: string, forceRefresh = false): Promise<string[]> {
  const now = Date.now();
  if (
    !forceRefresh &&
    cache &&
    cache.apiBase === apiBase &&
    now - cache.fetchedAt < CACHE_TTL_MS
  ) {
    return cache.cidrs;
  }

  const cidrs = await fetchAllowlistCidrs(apiBase);
  cache = { apiBase, cidrs, fetchedAt: now };
  return cidrs;
}

export type IpCheckResult =
  | { allowed: true }
  | { allowed: false; status: 403 | 503; reason: string };

/**
 * Verify the webhook request came from one of Paddle's published `/ips` CIDRs.
 * Fetches dynamically from `https://api.paddle.com/ips` (or sandbox in sandbox mode)
 * and fails closed if the source list cannot be fetched.
 */
export async function isAllowedPaddleWebhookRequest(
  headers: Headers,
  options?: { isProduction?: boolean; apiBase?: string },
): Promise<IpCheckResult> {
  const isProd = options?.isProduction ?? process.env.NODE_ENV === "production";
  const clientIp = extractWebhookClientIp(headers);

  if (!isProd && (!clientIp || isLoopbackIp(clientIp))) {
    return { allowed: true };
  }

  if (!clientIp) {
    return { allowed: false, status: 403, reason: "Missing client IP." };
  }

  const apiBase = options?.apiBase ?? paddleApiBase();

  let cidrs: string[];
  try {
    cidrs = await getAllowlistCidrs(apiBase);
  } catch (error) {
    console.error("Paddle IP allowlist fetch failed", error);
    return { allowed: false, status: 503, reason: "IP allowlist unavailable." };
  }

  if (cidrs.some((cidr) => ipMatchesCidr(clientIp, cidr))) {
    return { allowed: true };
  }

  // Refresh once if the cached allowlist is older than 60s in case Paddle rotated IPs.
  if (cache && Date.now() - cache.fetchedAt >= REFRESH_MIN_AGE_MS) {
    try {
      const refreshed = await getAllowlistCidrs(apiBase, true);
      if (refreshed.some((cidr) => ipMatchesCidr(clientIp, cidr))) {
        return { allowed: true };
      }
    } catch {
      // Keep original rejection if refresh fails.
    }
  }

  return { allowed: false, status: 403, reason: "IP not allowlisted." };
}
