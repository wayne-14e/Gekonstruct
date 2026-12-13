import "server-only";

import { userDocRef } from "@/lib/auth/users";
import { adminDb } from "@/lib/firebase/admin";
import {
  effectivePlan,
  UserDocSchema,
  type BuilderInterval,
  type BuilderStatus,
  type BillingProvider,
  type UserDoc,
} from "@/lib/domain/user";
import { PRODUCTS, type Product, type ProductId } from "@/lib/billing/catalog";
import {
  purchaseDocRef,
  PurchaseDocSchema,
  type PurchaseDoc,
} from "@/lib/billing/purchases";

const DAY_MS = 24 * 60 * 60 * 1_000;

export type EntitlementUpdate = Partial<
  Pick<
    UserDoc,
    | "plan"
    | "flexUntil"
    | "builderUntil"
    | "builderInterval"
    | "builderStatus"
    | "builderProvider"
    | "builderSubscriptionId"
    | "paddleCustomerId"
    | "extraProjectSlots"
  >
>;

/**
 * Buying a Flex pack is permanent for the slots and adds 30 days of Flex
 * benefits from the later of now and the current Flex window.
 */
export function applyFlexPurchase(
  user: Pick<UserDoc, "plan" | "flexUntil" | "builderUntil" | "extraProjectSlots">,
  product: Product,
  now: number,
): EntitlementUpdate {
  if (product.kind !== "flex") {
    throw new Error(`applyFlexPurchase received a ${product.kind} product`);
  }

  const flexUntil = Math.max(now, user.flexUntil ?? 0) + product.durationDays * DAY_MS;
  return {
    plan: effectivePlan(user, now) === "builder" ? "builder" : "flex",
    flexUntil,
    extraProjectSlots: user.extraProjectSlots + product.slots,
  };
}

/**
 * Apply the current paid subscription period. Periods are absolute and merged
 * with max(), so a retried webhook cannot add days twice.
 */
export function applyBuilderPeriod(
  user: Pick<UserDoc, "builderUntil">,
  input: {
    until: number;
    interval: BuilderInterval;
    provider: BillingProvider;
    subscriptionId: string;
    status: Extract<BuilderStatus, "active" | "past_due">;
    now: number;
  },
): EntitlementUpdate {
  return {
    plan: "builder",
    builderUntil: Math.max(input.now, user.builderUntil ?? 0, input.until),
    builderInterval: input.interval,
    builderStatus: input.status,
    builderProvider: input.provider,
    builderSubscriptionId: input.subscriptionId,
  };
}

/**
 * Cancellation keeps access until the paid period ends; expiry ends access now.
 * Either way the effective plan falls back to Flex if a Flex window is open.
 */
export function applyBuilderEnd(
  user: Pick<UserDoc, "builderUntil">,
  input: {
    until: number;
    status: Extract<BuilderStatus, "cancelled" | "expired">;
    now: number;
  },
): EntitlementUpdate {
  const capped = Math.min(user.builderUntil ?? input.now, input.until);
  return {
    builderUntil: Math.max(input.now, capped),
    builderStatus: input.status,
  };
}

export type FulfillOneTimeInput = {
  purchaseId: string;
  uid: string;
  provider: BillingProvider;
  providerRef: string;
  productId: ProductId;
  amountCents: number;
  paddleCustomerId?: string | null;
  note?: string | null;
};

export type FulfillResult = { applied: boolean; alreadyPaid: boolean };

/**
 * Idempotently mark a one-time Flex purchase paid and grant its entitlement.
 * The purchase document is the idempotency key, so a retried webhook cannot add
 * slots or days twice.
 */
export async function fulfillOneTimePurchase(
  input: FulfillOneTimeInput,
): Promise<FulfillResult> {
  const product = PRODUCTS[input.productId];
  if (product.kind !== "flex") {
    throw new Error(`fulfillOneTimePurchase received product ${input.productId}`);
  }

  const purchaseRef = purchaseDocRef(input.purchaseId);
  const userRef = userDocRef(input.uid);
  const now = Date.now();

  return adminDb().runTransaction(async (tx) => {
    const [purchaseSnap, userSnap] = await Promise.all([
      tx.get(purchaseRef),
      tx.get(userRef),
    ]);

    if (!userSnap.exists) {
      throw new Error(
        `Cannot fulfill purchase ${input.purchaseId}: user ${input.uid} does not exist.`,
      );
    }

    const parsedUser = UserDocSchema.safeParse(userSnap.data());
    if (!parsedUser.success) {
      throw new Error(
        `Cannot fulfill purchase ${input.purchaseId}: user document is invalid.`,
      );
    }

    const existing = purchaseSnap.exists
      ? PurchaseDocSchema.safeParse(purchaseSnap.data())
      : null;

    if (existing?.success) {
      if (existing.data.uid !== input.uid) {
        throw new Error(`Purchase ${input.purchaseId} belongs to a different user.`);
      }
      if (existing.data.productId !== input.productId) {
        throw new Error(`Purchase ${input.purchaseId} has a different product.`);
      }
      if (existing.data.status === "paid") {
        return { applied: false, alreadyPaid: true };
      }
    }

    const updates: EntitlementUpdate = {
      ...applyFlexPurchase(parsedUser.data, product, now),
      ...(input.paddleCustomerId ? { paddleCustomerId: input.paddleCustomerId } : {}),
    };

    const purchase: PurchaseDoc = {
      id: input.purchaseId,
      uid: input.uid,
      provider: input.provider,
      providerRef: input.providerRef,
      productId: input.productId,
      kind: product.kind,
      amountCents: existing?.success ? existing.data.amountCents : input.amountCents,
      currency: "USD",
      status: "paid",
      createdAt: existing?.success ? existing.data.createdAt : now,
      paidAt: now,
      note: input.note ?? (existing?.success ? existing.data.note : null),
    };

    tx.set(purchaseRef, purchase);
    tx.update(userRef, updates);
    return { applied: true, alreadyPaid: false };
  });
}

export type FulfillSubscriptionInput = {
  purchaseId: string;
  uid: string;
  provider: BillingProvider;
  providerRef: string;
  productId: ProductId;
  amountCents: number;
  until: number;
  interval: BuilderInterval;
  subscriptionId: string;
  paddleCustomerId?: string | null;
  status?: Extract<BuilderStatus, "active" | "past_due">;
};

/**
 * Record a subscription checkout and apply the current paid period.
 */
export async function fulfillSubscriptionPurchase(
  input: FulfillSubscriptionInput,
): Promise<FulfillResult> {
  const product = PRODUCTS[input.productId];
  if (product.kind !== "builder") {
    throw new Error(
      `fulfillSubscriptionPurchase received product ${input.productId}`,
    );
  }

  const purchaseRef = purchaseDocRef(input.purchaseId);
  const userRef = userDocRef(input.uid);
  const now = Date.now();

  return adminDb().runTransaction(async (tx) => {
    const [purchaseSnap, userSnap] = await Promise.all([
      tx.get(purchaseRef),
      tx.get(userRef),
    ]);

    if (!userSnap.exists) {
      throw new Error(
        `Cannot fulfill purchase ${input.purchaseId}: user ${input.uid} does not exist.`,
      );
    }

    const parsedUser = UserDocSchema.safeParse(userSnap.data());
    if (!parsedUser.success) {
      throw new Error(
        `Cannot fulfill purchase ${input.purchaseId}: user document is invalid.`,
      );
    }

    const existing = purchaseSnap.exists
      ? PurchaseDocSchema.safeParse(purchaseSnap.data())
      : null;
    const alreadyPaid = existing?.success === true && existing.data.status === "paid";

    if (existing?.success && existing.data.uid !== input.uid) {
      throw new Error(`Purchase ${input.purchaseId} belongs to a different user.`);
    }

    const updates: EntitlementUpdate = {
      ...applyBuilderPeriod(parsedUser.data, {
        until: input.until,
        interval: input.interval,
        provider: input.provider,
        subscriptionId: input.subscriptionId,
        status: input.status ?? "active",
        now,
      }),
      ...(input.paddleCustomerId ? { paddleCustomerId: input.paddleCustomerId } : {}),
    };

    const purchase: PurchaseDoc = {
      id: input.purchaseId,
      uid: input.uid,
      provider: input.provider,
      providerRef: input.providerRef,
      productId: input.productId,
      kind: "builder",
      amountCents: existing?.success ? existing.data.amountCents : input.amountCents,
      currency: "USD",
      status: "paid",
      createdAt: existing?.success ? existing.data.createdAt : now,
      paidAt: existing?.success ? existing.data.paidAt : now,
      note: existing?.success ? existing.data.note : null,
    };

    tx.set(purchaseRef, purchase);
    tx.update(userRef, updates);
    return { applied: !alreadyPaid, alreadyPaid };
  });
}

export type SubscriptionStateInput = {
  uid: string;
  provider: BillingProvider;
  subscriptionId: string;
  interval: BuilderInterval;
  until: number;
  paddleCustomerId?: string | null;
  status: Extract<BuilderStatus, "active" | "past_due" | "cancelled" | "expired">;
};

/** Apply a renewal, cancellation or expiry from a subscription webhook. */
export async function applySubscriptionState(
  input: SubscriptionStateInput,
): Promise<void> {
  const userRef = userDocRef(input.uid);
  const now = Date.now();

  await adminDb().runTransaction(async (tx) => {
    const userSnap = await tx.get(userRef);
    if (!userSnap.exists) {
      throw new Error(`Cannot update subscription for missing user ${input.uid}.`);
    }

    const parsedUser = UserDocSchema.safeParse(userSnap.data());
    if (!parsedUser.success) {
      throw new Error(`Cannot update subscription for invalid user ${input.uid}.`);
    }

    const baseUpdates =
      input.status === "active" || input.status === "past_due"
        ? applyBuilderPeriod(parsedUser.data, {
            until: input.until,
            interval: input.interval,
            provider: input.provider,
            subscriptionId: input.subscriptionId,
            status: input.status,
            now,
          })
        : applyBuilderEnd(parsedUser.data, {
            until: input.until,
            status: input.status,
            now,
          });

    const updates: EntitlementUpdate = {
      ...baseUpdates,
      ...(input.paddleCustomerId ? { paddleCustomerId: input.paddleCustomerId } : {}),
    };

    tx.update(userRef, updates);
  });
}
