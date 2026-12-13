import "server-only";

import { paddleEnvironmentsMatch } from "@/lib/billing/environment";
import type { ProductId } from "@/lib/billing/catalog";

export const PADDLE_PRICE_ENV: Record<ProductId, string> = {
  "flex-1": "PADDLE_FLEX_1_PRICE_ID",
  "flex-2": "PADDLE_FLEX_2_PRICE_ID",
  "flex-5": "PADDLE_FLEX_5_PRICE_ID",
  "builder-monthly": "PADDLE_BUILDER_MONTHLY_PRICE_ID",
  "builder-annual": "PADDLE_BUILDER_ANNUAL_PRICE_ID",
};

function env(name: string): string | null {
  const value = process.env[name]?.trim();
  return value ? value : null;
}

export function paddleApiKey(): string | null {
  return env("PADDLE_API_KEY");
}

export function paddleWebhookSecret(): string | null {
  return env("PADDLE_WEBHOOK_SECRET");
}

/**
 * Public client-side token used by Paddle.js. It is safe to expose; it can only
 * open checkout, never read or modify account data.
 */
export function paddleClientToken(): string | null {
  return env("NEXT_PUBLIC_PADDLE_CLIENT_TOKEN");
}

export function paddlePriceId(productId: ProductId): string | null {
  return env(PADDLE_PRICE_ENV[productId]);
}

export function productIdForPrice(priceId: string): ProductId | null {
  for (const productId of Object.keys(PADDLE_PRICE_ENV) as ProductId[]) {
    if (paddlePriceId(productId) === priceId) return productId;
  }
  return null;
}

/**
 * Paddle keys are prefixed `pdl_sdbx_` (sandbox) or `pdl_live_` (production).
 * Deriving the API host from the key avoids a separate environment variable
 * that could point the wrong way.
 */
export function paddleApiBase(): string {
  return paddleApiKey()?.startsWith("pdl_sdbx_")
    ? "https://sandbox-api.paddle.com"
    : "https://api.paddle.com";
}

/**
 * The API key and the browser token must point at the same Paddle environment.
 * A half-finished sandbox → live swap would otherwise create a transaction in
 * one environment and open checkout in the other.
 */
export function paddleEnvironmentConsistent(): boolean {
  return paddleEnvironmentsMatch(
    paddleApiKey(),
    paddleClientToken(),
    process.env.NEXT_PUBLIC_PADDLE_ENVIRONMENT,
  );
}

/**
 * Checkout stays closed until the API key, webhook secret, client token and all
 * five price ids exist. A missing webhook secret would take money without
 * granting a plan, so it is part of the gate. The key and client token must
 * also describe the same environment.
 */
export function isPaddleConfigured(): boolean {
  if (
    !paddleApiKey() ||
    !paddleWebhookSecret() ||
    !paddleClientToken()
  ) {
    return false;
  }

  if (!paddleEnvironmentConsistent()) return false;

  return (Object.keys(PADDLE_PRICE_ENV) as ProductId[]).every((productId) =>
    Boolean(paddlePriceId(productId)),
  );
}

export function appUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000").replace(
    /\/+$/,
    "",
  );
}

export function supportEmail(): string {
  return process.env.SUPPORT_EMAIL?.trim() || "support@gekonstruct.dev";
}
