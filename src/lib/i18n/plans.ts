import type { Product, PlanMarketing } from "@/lib/billing/catalog";
import { PLAN_MARKETING } from "@/lib/billing/catalog";
import type { MessageKey, Translator } from "@/lib/i18n";

/**
 * Catalog prices and entitlements stay language-neutral; only the marketing copy moves
 * through the dictionary. Feature keys mirror `PLAN_MARKETING` so a new feature in
 * `catalog.ts` needs one matching key per language.
 */
const FEATURE_KEYS = {
  free: [
    "pricing.free.feature1",
    "pricing.free.feature2",
    "pricing.free.feature3",
    "pricing.free.feature4",
    "pricing.free.feature5",
  ],
  flex: [
    "pricing.flex.feature1",
    "pricing.flex.feature2",
    "pricing.flex.feature3",
    "pricing.flex.feature4",
    "pricing.flex.feature5",
    "pricing.flex.feature6",
  ],
  builder: [
    "pricing.builder.feature1",
    "pricing.builder.feature2",
    "pricing.builder.feature3",
    "pricing.builder.feature4",
    "pricing.builder.feature5",
    "pricing.builder.feature6",
    "pricing.builder.feature7",
    "pricing.builder.feature8",
  ],
} as const satisfies Record<PlanMarketing["id"], readonly MessageKey[]>;

export function localizedPlanMarketing(
  { t, tCount }: Translator,
  options?: { flexSlots?: number },
): PlanMarketing[] {
  const flexSlots = options?.flexSlots;
  return PLAN_MARKETING.map((plan) => ({
    ...plan,
    name: t(`plan.${plan.id}`),
    tagline: t(`pricing.${plan.id}.tagline`),
    price: t(`pricing.${plan.id}.price`),
    cadence: t(`pricing.${plan.id}.cadence`),
    note: plan.note && plan.id !== "free" ? t(`pricing.${plan.id}.note`) : undefined,
    features: FEATURE_KEYS[plan.id].map((key) =>
      plan.id === "flex" && key === "pricing.flex.feature2" && typeof flexSlots === "number"
        ? tCount("pricing.flexSlotsUnlock", flexSlots)
        : t(key),
    ),
  }));
}

/** "Save $0.50" is stored as a currency string in the catalog, so only its prefix moves. */
export function localizedSavings(savings: string, { t }: Translator): string {
  return t("pricing.savings", { amount: savings.replace(/^Save\s+/, "") });
}

export function localizedProductName(product: Product, { t, tCount }: Translator): string {
  if (product.kind === "flex") {
    return tCount("pricing.flexName", product.slots);
  }

  return t(product.interval === "annual" ? "pricing.builderAnnualName" : "pricing.builderMonthlyName");
}
