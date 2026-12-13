import type { Metadata } from "next";
import { LegalPage, type LegalSection } from "@/components/app/legal-page";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How Gekonstruct collects, uses, and protects your account information, repository snapshots, and billing records.",
};

const SECTIONS: LegalSection[] = [
  {
    heading: "1. Information we collect",
    paragraphs: [
      "Account details: When you sign in with Google, we receive your email address, display name, and profile photo URL from Firebase Authentication and store your profile, XP, badges, and plan entitlements in Cloud Firestore.",
      "Repository data: When you connect a public GitHub repository, we fetch its file tree and selected source files (excluding lockfiles, build outputs, binaries, and .env files) to generate your Architecture Map, Foundations lessons, Debug & Learn sessions, and CONTEXT.md.",
      "Telemetry: We use Vercel Analytics and Speed Insights for aggregate page traffic and Core Web Vitals performance metrics.",
    ],
  },
  {
    heading: "2. How we use third-party processors",
    paragraphs: [
      "Authentication and storage: Google Firebase (Authentication and Cloud Firestore) stores your account session, projects, snapshots, lessons, and purchase entitlement records.",
      "AI generation: Selected snippets from your connected public repositories and debug prompts are sent to DeepSeek's API strictly to generate your learning materials and debug explanations.",
      "Payments: Paddle acts as our Merchant of Record for all paid purchases. Payment card details and billing addresses are collected directly by Paddle; Gekonstruct receives only transaction/subscription status, product ID, and your Paddle customer ID.",
    ],
  },
  {
    heading: "3. Cookies and sessions",
    paragraphs: [
      "Gekonstruct uses an httpOnly session cookie (geko_session) to keep you signed in securely across server-rendered routes.",
    ],
  },
  {
    heading: "4. Data retention and deletion",
    paragraphs: [
      "You can reset your learning progress (XP, badges, and lesson progress) or delete eligible projects from within the app.",
      "To request full deletion of your account and stored data, email support@gekonstruct.dev from the email address associated with your account.",
    ],
  },
  {
    heading: "5. Contact",
    paragraphs: [
      "For privacy questions or data requests, contact support@gekonstruct.dev.",
    ],
  },
];

export default async function PrivacyPage() {
  return (
    <LegalPage
      eyebrow="Legal"
      title="Privacy Policy"
      updatedAt="2026-12-13"
      summary="Gekonstruct collects only the account and public-repository information needed to build your codebase guidebook and manage your plan."
      sections={SECTIONS}
    />
  );
}
