"use server";

import { getCurrentUser } from "@/lib/auth/session";
import {
  PricingSurveyInputSchema,
  resolveWaitlistEmail,
} from "@/lib/billing/pricing-survey";
import { adminDb } from "@/lib/firebase/admin";

export type PricingSurveyResult = { ok: true } | { ok: false; error: string };

/**
 * Record an early-access pricing intent survey in Firestore (`pricingFeedback`).
 * Works for both signed-in and signed-out visitors while live checkout is closed.
 */
export async function submitPricingSurveyAction(
  input: unknown,
): Promise<PricingSurveyResult> {
  const parsed = PricingSurveyInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Check your survey answers and try again.",
    };
  }

  try {
    const user = await getCurrentUser().catch(() => null);
    const notifyEmail = resolveWaitlistEmail(parsed.data.notifyEmail, user?.email);
    if (!notifyEmail) {
      return {
        ok: false,
        error: "Enter your email address to join the paid waitlist.",
      };
    }

    await adminDb()
      .collection("pricingFeedback")
      .add({
        productId: parsed.data.productId,
        wouldPay: parsed.data.wouldPay,
        reason: parsed.data.reason,
        note: parsed.data.note,
        notifyEmail,
        uid: user?.uid ?? null,
        createdAt: Date.now(),
      });

    return { ok: true };
  } catch (error) {
    console.error("submitPricingSurveyAction failed", error);
    return {
      ok: false,
      error: "We couldn't save your feedback right now. Please try again.",
    };
  }
}
