import "server-only";

import { adminDb } from "@/lib/firebase/admin";
import { safeDocId } from "@/lib/billing/purchases";

function eventDocRef(provider: string, eventId: string) {
  return adminDb()
    .collection("webhookEvents")
    .doc(safeDocId(`${provider}_${eventId}`));
}

export async function isWebhookEventProcessed(
  provider: string,
  eventId: string,
): Promise<boolean> {
  const snap = await eventDocRef(provider, eventId).get();
  return snap.exists;
}

/**
 * Mark after successful processing. If the handler throws, the provider retries
 * and the idempotent fulfillment code handles the duplicate safely.
 */
export async function markWebhookEventProcessed(
  provider: string,
  eventId: string,
): Promise<void> {
  await eventDocRef(provider, eventId).set(
    {
      provider,
      eventId,
      processedAt: Date.now(),
    },
    { merge: true },
  );
}
