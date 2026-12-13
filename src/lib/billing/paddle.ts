import "server-only";

import { z } from "zod";
import { adminDb } from "@/lib/firebase/admin";
import {
  getProduct,
  isProductId,
  type Product,
  type ProductId,
} from "@/lib/billing/catalog";
import {
  applySubscriptionState,
  fulfillOneTimePurchase,
  fulfillSubscriptionPurchase,
} from "@/lib/billing/fulfillment";
import {
  getPurchase,
  getPurchaseByProviderRef,
  markPurchaseStatus,
  type PurchaseDoc,
} from "@/lib/billing/purchases";
import { verifyPaddleSignature } from "@/lib/billing/paddle-signature";
import {
  paddleApiBase,
  paddleApiKey,
  paddlePriceId,
  paddleWebhookSecret,
  productIdForPrice,
} from "@/lib/billing/providers";
import {
  isWebhookEventProcessed,
  markWebhookEventProcessed,
} from "@/lib/billing/webhook-events";
import type { BuilderInterval, BuilderStatus } from "@/lib/domain/user";

const DAY_MS = 24 * 60 * 60 * 1_000;

const CheckoutResponseSchema = z.object({
  data: z.object({
    id: z.string().min(1),
    checkout: z
      .object({
        url: z.string().nullable().optional(),
      })
      .nullable()
      .optional(),
  }),
});

const CustomDataSchema = z
  .object({
    uid: z.union([z.string(), z.number()]).optional(),
    purchaseId: z.union([z.string(), z.number()]).optional(),
    productId: z.string().optional(),
  })
  .partial();

const WebhookSchema = z.object({
  event_id: z.string().min(1),
  event_type: z.string().min(1),
  occurred_at: z.string().optional(),
  data: z.record(z.string(), z.unknown()),
});

type WebhookEvent = z.infer<typeof WebhookSchema>;

type CustomData = {
  uid: string | null;
  purchaseId: string | null;
  productId: ProductId | null;
};

function readCustomData(value: unknown): CustomData {
  const parsed = CustomDataSchema.safeParse(value ?? {});
  if (!parsed.success) return { uid: null, purchaseId: null, productId: null };

  const rawProductId = parsed.data.productId;
  return {
    uid:
      parsed.data.uid === undefined
        ? null
        : String(parsed.data.uid).trim() || null,
    purchaseId:
      parsed.data.purchaseId === undefined
        ? null
        : String(parsed.data.purchaseId).trim() || null,
    productId:
      rawProductId && isProductId(rawProductId) ? rawProductId : null,
  };
}

function asObject(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function stringAttr(
  attributes: Record<string, unknown>,
  key: string,
): string | null {
  const value = attributes[key];
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  return null;
}

function dateMs(value: unknown): number | null {
  if (typeof value !== "string" || value.trim() === "") return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function subscriptionPriceId(data: Record<string, unknown>): string | null {
  for (const item of asArray(data.items)) {
    const price = asObject(asObject(item)?.price);
    const id = price ? stringAttr(price, "id") : null;
    if (id) return id;
  }
  return null;
}

function billingInterval(data: Record<string, unknown>): BuilderInterval {
  const interval = asObject(data.billing_cycle)?.interval;
  return interval === "year" ? "annual" : "monthly";
}

function paddleCustomerIdFrom(data: Record<string, unknown>): string | null {
  const value = stringAttr(data, "customer_id")?.trim() ?? null;
  return value && value.startsWith("ctm_") ? value : null;
}

/**
 * Creates a Paddle transaction and returns its id. Paddle.js opens the overlay
 * checkout with this id, so the browser never needs an API key.
 */
export async function createPaddleCheckout(input: {
  uid: string;
  purchaseId: string;
  product: Product;
}): Promise<{ transactionId: string; checkoutUrl: string | null }> {
  const apiKey = paddleApiKey();
  if (!apiKey) throw new Error("PADDLE_API_KEY is not configured.");

  const priceId = paddlePriceId(input.product.id);
  if (!priceId) {
    throw new Error(`No Paddle price is configured for ${input.product.id}.`);
  }

  const response = await fetch(`${paddleApiBase()}/transactions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      items: [{ price_id: priceId, quantity: 1 }],
      collection_mode: "automatic",
      custom_data: {
        uid: input.uid,
        purchaseId: input.purchaseId,
        productId: input.product.id,
      },
    }),
    cache: "no-store",
  });

  const body = (await response.json().catch(() => null)) as unknown;
  if (!response.ok) {
    const message =
      typeof body === "object" && body !== null && "error" in body
        ? JSON.stringify((body as { error?: unknown }).error)
        : `Paddle checkout failed (${response.status}).`;
    throw new Error(message);
  }

  const parsed = CheckoutResponseSchema.safeParse(body);
  if (!parsed.success) {
    throw new Error("Paddle returned an invalid transaction.");
  }

  return {
    transactionId: parsed.data.data.id,
    checkoutUrl: parsed.data.data.checkout?.url ?? null,
  };
}

async function findUidBySubscriptionId(
  subscriptionId: string,
): Promise<string | null> {
  const snap = await adminDb()
    .collection("users")
    .where("builderSubscriptionId", "==", subscriptionId)
    .limit(1)
    .get();
  return snap.empty ? null : snap.docs[0].id;
}

function builderStatusFor(status: string): Extract<BuilderStatus, "active" | "past_due"> {
  return status === "past_due" || status === "paused" || status === "unpaid"
    ? "past_due"
    : "active";
}

function accessUntil(
  data: Record<string, unknown>,
  product: Product,
  status: string,
  now: number,
): number {
  const periodEnd = dateMs(asObject(data.current_billing_period)?.ends_at);
  if (periodEnd) return periodEnd;

  // Paused subscriptions have no billing period. Keep the already-granted time
  // instead of inventing a new month.
  if (status === "paused") return now;

  return dateMs(data.next_billed_at) ?? now + product.durationDays * DAY_MS;
}

async function resolveSubscriptionContext(
  data: Record<string, unknown>,
  custom: CustomData,
): Promise<{
  uid: string;
  product: Product;
  purchase: PurchaseDoc | null;
  subscriptionId: string;
} | null> {
  const subscriptionId = stringAttr(data, "id");
  if (!subscriptionId) return null;

  const priceId = subscriptionPriceId(data);
  const productId =
    (priceId ? productIdForPrice(priceId) : null) ?? custom.productId;
  if (!productId) {
    console.warn(`Paddle subscription ${subscriptionId} has no mapped price.`);
    return null;
  }

  const product = getProduct(productId);
  if (!product || product.kind !== "builder") {
    console.warn(`Paddle subscription ${subscriptionId} maps to a non-Builder product.`);
    return null;
  }

  const uid = custom.uid ?? (await findUidBySubscriptionId(subscriptionId));
  if (!uid) {
    console.warn(`Paddle subscription ${subscriptionId} has no matching user.`);
    return null;
  }

  const purchase = custom.purchaseId ? await getPurchase(custom.purchaseId) : null;
  return { uid, product, purchase, subscriptionId };
}

async function applySubscriptionWebhook(
  eventType: string,
  data: Record<string, unknown>,
  custom: CustomData,
): Promise<void> {
  const context = await resolveSubscriptionContext(data, custom);
  if (!context) return;

  const { uid, product, purchase, subscriptionId } = context;
  const interval = billingInterval(data);
  const now = Date.now();
  const status = stringAttr(data, "status") ?? "active";
  const until = accessUntil(data, product, status, now);
  const paddleCustomerId = paddleCustomerIdFrom(data);

  if (
    eventType === "subscription.created" &&
    purchase &&
    purchase.uid === uid &&
    purchase.productId === product.id
  ) {
    await fulfillSubscriptionPurchase({
      purchaseId: purchase.id,
      uid,
      provider: "paddle",
      providerRef: subscriptionId,
      productId: product.id,
      amountCents: purchase.amountCents,
      until,
      interval,
      subscriptionId,
      paddleCustomerId,
      status: builderStatusFor(status),
    });
    return;
  }

  // A plan change (monthly → annual) keeps the same subscription but a new
  // price, so only the owner is checked after creation.
  if (purchase && purchase.uid !== uid) {
    console.warn(
      `Paddle subscription ${subscriptionId} does not belong to purchase ${purchase.id}.`,
    );
    return;
  }

  if (status === "canceled") {
    await applySubscriptionState({
      uid,
      provider: "paddle",
      subscriptionId,
      interval,
      until: dateMs(data.canceled_at) ?? now,
      paddleCustomerId,
      status: "cancelled",
    });
    return;
  }

  await applySubscriptionState({
    uid,
    provider: "paddle",
    subscriptionId,
    interval,
    until,
    paddleCustomerId,
    status: builderStatusFor(status),
  });
}

async function handleTransactionCompleted(
  data: Record<string, unknown>,
  custom: CustomData,
): Promise<void> {
  const purchaseId = custom.purchaseId;
  if (!purchaseId) {
    console.warn("Paddle transaction.completed has no purchaseId custom data.");
    return;
  }

  const purchase = await getPurchase(purchaseId);
  if (!purchase || purchase.provider !== "paddle") {
    console.warn(`Paddle transaction references unknown purchase ${purchaseId}.`);
    return;
  }

  const product = getProduct(purchase.productId);
  if (!product) return;

  // Builder is fulfilled by subscription.created, which has the billing period.
  if (product.kind !== "flex") return;

  const transactionId = stringAttr(data, "id") ?? purchase.providerRef;
  await fulfillOneTimePurchase({
    purchaseId: purchase.id,
    uid: purchase.uid,
    provider: "paddle",
    providerRef: transactionId,
    productId: purchase.productId as ProductId,
    amountCents: purchase.amountCents,
    paddleCustomerId: paddleCustomerIdFrom(data),
  });
}

async function handleTransactionFailure(
  data: Record<string, unknown>,
  custom: CustomData,
  status: "failed" | "cancelled",
): Promise<void> {
  const purchaseId = custom.purchaseId;
  if (!purchaseId) return;

  const purchase = await getPurchase(purchaseId);
  if (!purchase || purchase.provider !== "paddle" || purchase.status === "paid") {
    return;
  }

  await markPurchaseStatus(purchase.id, status, `Paddle transaction ${status}.`);
}

async function handleAdjustment(data: Record<string, unknown>): Promise<void> {
  if (stringAttr(data, "action") !== "refund") return;
  if (stringAttr(data, "status") !== "approved") return;

  const transactionId = stringAttr(data, "transaction_id");
  const subscriptionId = stringAttr(data, "subscription_id");
  const purchase =
    (transactionId ? await getPurchaseByProviderRef(transactionId) : null) ??
    (subscriptionId ? await getPurchaseByProviderRef(subscriptionId) : null);

  if (!purchase || purchase.provider !== "paddle") return;

  const adjustmentId = stringAttr(data, "id");
  await markPurchaseStatus(
    purchase.id,
    "refunded",
    `Paddle refund${adjustmentId ? ` ${adjustmentId}` : ""}.`,
  );
}

export async function handlePaddleWebhook(
  rawBody: string,
  signature: string | null,
): Promise<void> {
  const secret = paddleWebhookSecret();
  if (!secret) throw new Error("PADDLE_WEBHOOK_SECRET is not configured.");
  if (!verifyPaddleSignature(rawBody, signature, secret)) {
    throw new Error("Paddle webhook signature verification failed.");
  }

  let raw: unknown;
  try {
    raw = JSON.parse(rawBody);
  } catch {
    throw new Error("Paddle webhook body is not valid JSON.");
  }

  const parsed = WebhookSchema.safeParse(raw);
  if (!parsed.success) throw new Error("Paddle webhook body is invalid.");

  const event: WebhookEvent = parsed.data;
  if (await isWebhookEventProcessed("paddle", event.event_id)) return;

  const custom = readCustomData(event.data.custom_data);

  switch (event.event_type) {
    case "transaction.completed":
    case "transaction.paid":
      await handleTransactionCompleted(event.data, custom);
      break;
    case "transaction.payment_failed":
      await handleTransactionFailure(event.data, custom, "failed");
      break;
    case "transaction.canceled":
      await handleTransactionFailure(event.data, custom, "cancelled");
      break;
    case "subscription.created":
    case "subscription.activated":
    case "subscription.updated":
    case "subscription.trialing":
    case "subscription.past_due":
    case "subscription.paused":
    case "subscription.resumed":
    case "subscription.canceled":
      await applySubscriptionWebhook(event.event_type, event.data, custom);
      break;
    case "adjustment.created":
    case "adjustment.updated":
      await handleAdjustment(event.data);
      break;
    default:
      break;
  }

  await markWebhookEventProcessed("paddle", event.event_id);
}
