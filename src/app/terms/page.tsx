import type { Metadata } from "next";
import { LegalPage, type LegalSection } from "@/components/app/legal-page";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description:
    "Terms and conditions for using Gekonstruct, including accounts, repository analysis, paid plans, and billing via Paddle.",
};

const SECTIONS: LegalSection[] = [
  {
    heading: "1. The service",
    paragraphs: [
      "Gekonstruct reads public GitHub repositories you connect and generates guided lessons, an architecture map, and debugging walkthroughs to help you understand your codebase.",
      "Gekonstruct analyzes public repository trees and source files on a read-only basis. It never writes to your GitHub repositories or applies automatic code edits.",
    ],
  },
  {
    heading: "2. Accounts and acceptable use",
    paragraphs: [
      "You sign in using Google Authentication and are responsible for activity under your account. Do not use Gekonstruct to abuse external services, scrape unrelated repositories at scale, bypass plan limits, or attempt unauthorized access to other users' data.",
      "You may connect only public GitHub repositories that you have the right to analyze and learn from.",
    ],
  },
  {
    heading: "3. Plans, pricing, and billing",
    paragraphs: [
      "Gekonstruct offers a Free tier, one-time Flex project packs, and recurring Builder subscriptions (monthly or annual) as listed on gekonstruct.dev/pricing.",
      "All paid orders are processed by Paddle.com Market Limited (Paddle) as our Merchant of Record. Paddle handles checkout, payment collection, applicable sales tax/VAT, receipts, and invoices.",
    ],
  },
  {
    heading: "4. Intellectual property",
    paragraphs: [
      "You retain all rights to your own repositories and code. Gekonstruct retains all rights to the Gekonstruct platform, branding, curriculum templates, and user interface.",
      "Generated guidebooks, lessons, debug sessions, PDF exports, and CONTEXT.md outputs are provided for your personal or internal development use.",
    ],
  },
  {
    heading: "5. Disclaimers and limitation of liability",
    paragraphs: [
      "Gekonstruct generates educational explanations using automated code analysis and large language models. While outputs are grounded in your repository files, they may contain inaccuracies and are provided 'as is' without warranties of any kind.",
      "To the maximum extent permitted by law, Gekonstruct is not liable for indirect, incidental, or consequential damages, or for loss of data or profits arising from your use of the service.",
    ],
  },
  {
    heading: "6. Contact",
    paragraphs: [
      "For support, account requests, or questions about these Terms, email support@gekonstruct.dev.",
    ],
  },
];

export default async function TermsPage() {
  return (
    <LegalPage
      eyebrow="Legal"
      title="Terms & Conditions"
      updatedAt="2026-12-13"
      summary="These terms govern your access to and use of Gekonstruct (gekonstruct.dev) and any Flex or Builder plans purchased through Paddle."
      sections={SECTIONS}
    />
  );
}
