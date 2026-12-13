import type { Metadata } from "next";
import { LegalPage, type LegalSection } from "@/components/app/legal-page";

export const metadata: Metadata = {
  title: "Refund & Cancellation Policy",
  description:
    "How refunds and subscription cancellations work for Gekonstruct Flex packs and Builder plans billed via Paddle.",
};

const SECTIONS: LegalSection[] = [
  {
    heading: "1. Merchant of Record (Paddle)",
    paragraphs: [
      "All purchases on Gekonstruct are processed by Paddle as our Merchant of Record. Refunds and subscription cancellations are governed by this policy alongside Paddle's Consumer Terms.",
    ],
  },
  {
    heading: "2. Builder subscription cancellations",
    paragraphs: [
      "You can cancel your Builder monthly or annual subscription at any time before your next renewal date via the subscription management link in your Paddle receipt email or by emailing support@gekonstruct.dev.",
      "When you cancel, you will not be charged again, and your Builder access remains active through the end of your current paid billing period.",
    ],
  },
  {
    heading: "3. Refunds (Flex packs and Builder plans)",
    paragraphs: [
      "If you are unhappy with a purchase or were charged in error, you may request a full refund within 14 days of the transaction date.",
      "To request a refund, use the order link in your Paddle receipt or email support@gekonstruct.dev with your account email and Paddle transaction ID. Approved refunds are returned to your original payment method via Paddle.",
    ],
  },
  {
    heading: "4. Contact",
    paragraphs: [
      "Need help with a charge, renewal, or cancellation? Email support@gekonstruct.dev and we will respond promptly.",
    ],
  },
];

export default async function RefundPage() {
  return (
    <LegalPage
      eyebrow="Legal"
      title="Refund & Cancellation Policy"
      updatedAt="2026-12-13"
      summary="Clear rules for canceling Builder subscriptions and requesting refunds on Flex one-time packs or Builder plans."
      sections={SECTIONS}
    />
  );
}
