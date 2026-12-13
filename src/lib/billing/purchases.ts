import "server-only";

import { z } from "zod";
import { adminDb } from "@/lib/firebase/admin";
import {
  BillingProviderSchema,
  type BillingProvider,
} from "@/lib/domain/user";
import { PRODUCTS, type ProductId } from "@/lib/billing/catalog";

export const PurchaseStatusSchema = z.enum([
  "pending",
  "paid",
  "failed",
  "cancelled",
  "refunded",
]);

export type PurchaseStatus = z.infer<typeof PurchaseStatusSchema>;

export const PurchaseDocSchema = z.object({
  id: z.string().min(1),
  uid: z.string().min(1),
  provider: BillingProviderSchema,
  providerRef: z.string().min(1),
  productId: z.string().min(1),
  kind: z.enum(["flex", "builder"]),
  amountCents: z.number().int().nonnegative(),
  currency: z.literal("USD"),
  status: PurchaseStatusSchema,
  createdAt: z.number().int().nonnegative(),
  paidAt: z.number().int().nonnegative().nullable().default(null),
  note: z.string().nullable().default(null),
});

export type PurchaseDoc = z.infer<typeof PurchaseDocSchema>;

function purchasesCollection() {
  return adminDb().collection("purchases");
}

/** Firestore doc ids cannot contain `/`; keep the rest of the provider id intact. */
export function safeDocId(value: string): string {
  return value.replaceAll("/", "_").slice(0, 220);
}

export function purchaseDocRef(purchaseId: string) {
  return purchasesCollection().doc(safeDocId(purchaseId));
}

export async function getPurchase(
  purchaseId: string,
): Promise<PurchaseDoc | null> {
  const snap = await purchaseDocRef(purchaseId).get();
  if (!snap.exists) return null;
  const parsed = PurchaseDocSchema.safeParse(snap.data());
  return parsed.success ? parsed.data : null;
}

/** Provider ids (transactions/subscriptions) are stored on the purchase doc. */
export async function getPurchaseByProviderRef(
  providerRef: string,
): Promise<PurchaseDoc | null> {
  if (!providerRef) return null;
  const snap = await purchasesCollection()
    .where("providerRef", "==", providerRef)
    .limit(1)
    .get();
  if (snap.empty) return null;
  const parsed = PurchaseDocSchema.safeParse(snap.docs[0].data());
  return parsed.success ? parsed.data : null;
}

export async function createPendingPurchase(input: {
  purchaseId: string;
  uid: string;
  provider: BillingProvider;
  providerRef: string;
  productId: ProductId;
  amountCents: number;
  note?: string | null;
}): Promise<PurchaseDoc> {
  const product = PRODUCTS[input.productId];
  const doc: PurchaseDoc = {
    id: input.purchaseId,
    uid: input.uid,
    provider: input.provider,
    providerRef: input.providerRef,
    productId: input.productId,
    kind: product.kind,
    amountCents: input.amountCents,
    currency: "USD",
    status: "pending",
    createdAt: Date.now(),
    paidAt: null,
    note: input.note ?? null,
  };

  await purchaseDocRef(input.purchaseId).set(doc, { merge: true });
  return doc;
}

export async function setPurchaseProviderRef(
  purchaseId: string,
  providerRef: string,
): Promise<void> {
  await purchaseDocRef(purchaseId).set({ providerRef }, { merge: true });
}

export async function markPurchaseStatus(
  purchaseId: string,
  status: PurchaseStatus,
  note?: string,
): Promise<void> {
  await purchaseDocRef(purchaseId).set(
    {
      status,
      note: note ?? null,
      ...(status === "paid" ? { paidAt: Date.now() } : {}),
    },
    { merge: true },
  );
}
