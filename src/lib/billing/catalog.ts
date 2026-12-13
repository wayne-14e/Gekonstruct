import type { BuilderInterval, UserPlan } from "@/lib/domain/user";

/**
 * Single source of truth for plan prices and entitlements. Shared by the
 * landing page, /pricing, the checkout route and the fulfillment code, so a
 * price can never drift between marketing and the payment provider.
 */

export type ProductKind = "flex" | "builder";

export type FlexPackId = "flex-1" | "flex-2" | "flex-5";
export type BuilderProductId = "builder-monthly" | "builder-annual";
export type ProductId = FlexPackId | BuilderProductId;

export type Product = {
  id: ProductId;
  kind: ProductKind;
  name: string;
  description: string;
  amountCents: number;
  currency: "USD";
  /** Flex only: permanent project slots bought by this pack. */
  slots: number;
  /** Builder only: billing cadence. */
  interval: BuilderInterval | null;
  /** Days used to derive the entitlement window when the provider gives no end date. */
  durationDays: number;
  badge?: string;
  savings?: string;
};

export const FLEX_PACKS: FlexPack[] = [
  {
    id: "flex-1",
    kind: "flex",
    name: "Flex — 1 project",
    description: "One additional project slot and 30 days of Flex benefits.",
    amountCents: 200,
    currency: "USD",
    slots: 1,
    interval: null,
    durationDays: 30,
  },
  {
    id: "flex-2",
    kind: "flex",
    name: "Flex — 2 projects",
    description: "Two additional project slots and 30 days of Flex benefits.",
    amountCents: 350,
    currency: "USD",
    slots: 2,
    interval: null,
    durationDays: 30,
    savings: "Save $0.50",
  },
  {
    id: "flex-5",
    kind: "flex",
    name: "Flex — 5 projects",
    description: "Five additional project slots and 30 days of Flex benefits.",
    amountCents: 750,
    currency: "USD",
    slots: 5,
    interval: null,
    durationDays: 30,
    savings: "Save $2.50",
  },
];

export type FlexPack = Product & {
  id: FlexPackId;
  kind: "flex";
  slots: number;
  interval: null;
};

export const BUILDER_PLANS: BuilderProduct[] = [
  {
    id: "builder-monthly",
    kind: "builder",
    name: "Builder — Monthly",
    description: "Builder plan billed monthly.",
    amountCents: 1_200,
    currency: "USD",
    slots: 0,
    interval: "monthly",
    durationDays: 30,
  },
  {
    id: "builder-annual",
    kind: "builder",
    name: "Builder — Annual",
    description: "Builder plan billed annually.",
    amountCents: 12_000,
    currency: "USD",
    slots: 0,
    interval: "annual",
    durationDays: 365,
    badge: "Save $24",
  },
];

export type BuilderProduct = Product & {
  id: BuilderProductId;
  kind: "builder";
  slots: 0;
  interval: BuilderInterval;
};

export const PRODUCTS: Record<ProductId, Product> = {
  "flex-1": FLEX_PACKS[0],
  "flex-2": FLEX_PACKS[1],
  "flex-5": FLEX_PACKS[2],
  "builder-monthly": BUILDER_PLANS[0],
  "builder-annual": BUILDER_PLANS[1],
};

export const PRODUCT_IDS = Object.keys(PRODUCTS) as ProductId[];

export function isProductId(value: string): value is ProductId {
  return value in PRODUCTS;
}

export function getProduct(value: string): Product | null {
  return isProductId(value) ? PRODUCTS[value] : null;
}

export function formatUsd(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: Number.isInteger(cents / 100) ? 0 : 2,
  }).format(cents / 100);
}

export type PlanMarketing = {
  id: UserPlan;
  name: string;
  tagline: string;
  price: string;
  cadence: string;
  note?: string;
  features: string[];
  featured?: boolean;
};

export const PLAN_MARKETING: PlanMarketing[] = [
  {
    id: "free",
    name: "Free",
    tagline: "Read your repository and start learning.",
    price: "$0",
    cadence: "forever",
    features: [
      "3 connected repositories",
      "Architecture Map",
      "Foundations lessons",
      "2 Debug & Learn sessions per project",
      "XP, badges and pathway progress",
    ],
  },
  {
    id: "flex",
    name: "Flex",
    tagline: "Take the map and lessons with you.",
    price: "From $2",
    cadence: "one-time pack",
    note: "Each pack adds permanent project slots and 30 days of Flex benefits.",
    features: [
      "Everything in Free",
      "Unlock 1 additional repository slot",
      "5 debug sessions per project (instead of 2)",
      "Priority queue for the analysis pipeline",
      "PDF export for Architecture Map and Foundations",
      "30-day email support",
    ],
  },
  {
    id: "builder",
    name: "Builder",
    tagline: "Give your coding agent the full picture.",
    price: "$12",
    cadence: "per month",
    note: "Or $120/year — $10/month, save $24.",
    featured: true,
    features: [
      "Everything in Free",
      "10 repository slots (delete and reconnect)",
      "Unlimited debug sessions across all projects",
      "Priority pipeline (analysis in under 30 seconds)",
      "PDF export for Architecture Map and Foundations",
      "CONTEXT.md generation for AI agents",
      "Access to upcoming features first",
      "Priority email support (24-hour response)",
    ],
  },
];
