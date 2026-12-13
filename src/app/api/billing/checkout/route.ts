import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { getProduct, isProductId } from "@/lib/billing/catalog";
import { createPaddleCheckout } from "@/lib/billing/paddle";
import {
  createPendingPurchase,
  markPurchaseStatus,
  setPurchaseProviderRef,
} from "@/lib/billing/purchases";
import { isPaddleConfigured } from "@/lib/billing/providers";

export const runtime = "nodejs";
export const maxDuration = 30;

const BodySchema = z.object({
  productId: z.string().trim().refine(isProductId, "Unknown product."),
});

type CheckoutResponse =
  | { ok: true; transactionId: string }
  | { ok: false; error: string };

export async function POST(
  request: Request,
): Promise<NextResponse<CheckoutResponse>> {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Sign in to start checkout." },
      { status: 401 },
    );
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Checkout request must be JSON." },
      { status: 400 },
    );
  }

  const parsed = BodySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid checkout request." },
      { status: 400 },
    );
  }

  const product = getProduct(parsed.data.productId);
  if (!product) {
    return NextResponse.json({ ok: false, error: "Unknown product." }, { status: 400 });
  }

  if (!isPaddleConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Checkout is not configured yet. Please try again later or email support@gekonstruct.dev.",
      },
      { status: 503 },
    );
  }

  const purchaseId = randomUUID();

  try {
    // Write the purchase before the provider call so the webhook can always
    // resolve the transaction, even if this request is interrupted.
    await createPendingPurchase({
      purchaseId,
      uid: user.uid,
      provider: "paddle",
      providerRef: "pending",
      productId: product.id,
      amountCents: product.amountCents,
    });

    const checkout = await createPaddleCheckout({
      uid: user.uid,
      purchaseId,
      product,
    });

    await setPurchaseProviderRef(purchaseId, checkout.transactionId);
    return NextResponse.json({ ok: true, transactionId: checkout.transactionId });
  } catch (error) {
    console.error("Paddle checkout failed", { productId: product.id, error });
    await markPurchaseStatus(
      purchaseId,
      "failed",
      "Paddle transaction could not be created.",
    ).catch(() => undefined);

    return NextResponse.json(
      {
        ok: false,
        error:
          "We couldn't start checkout. No charge was made. Please try again or contact support.",
      },
      { status: 500 },
    );
  }
}
