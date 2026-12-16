import { z } from "zod";

/**
 * Paid-plan entitlement. Plans are server-owned: `users/{uid}` is written
 * only by trusted server code (admin SDK), never by the browser.
 */
export const UserPlanSchema = z.enum(["free", "flex", "builder"]);

export type UserPlan = z.infer<typeof UserPlanSchema>;

export const PLAN_LABELS: Record<UserPlan, string> = {
  free: "Free",
  flex: "Flex",
  builder: "Builder",
};

export const BuilderIntervalSchema = z.enum(["monthly", "annual"]);
export type BuilderInterval = z.infer<typeof BuilderIntervalSchema>;

export const BuilderStatusSchema = z.enum([
  "active",
  "past_due",
  "cancelled",
  "expired",
]);
export type BuilderStatus = z.infer<typeof BuilderStatusSchema>;

export const BillingProviderSchema = z.enum(["paddle"]);
export type BillingProvider = z.infer<typeof BillingProviderSchema>;

/** Learner-facing language. Kept here (not imported from i18n) so the domain stays pure. */
export const PreferredLanguageSchema = z.enum(["en", "ru"]);
export type PreferredLanguage = z.infer<typeof PreferredLanguageSchema>;

/**
 * Firestore `users/{uid}`. Timestamps are epoch millis numbers everywhere in
 * Gekonstruct (see PROJECT_CONTEXT decisions) so server, rules and client agree.
 */
export const UserDocSchema = z.object({
  email: z.string().nullable(),
  displayName: z.string(),
  photoURL: z.string().nullable(),
  totalXp: z.number().int().nonnegative(),
  badges: z.array(z.string()),
  createdAt: z.number().int().nonnegative(),
  /** Backward compatible: users created before plans existed are Free. */
  plan: UserPlanSchema.default("free"),
  /**
   * Lifetime count of projects ever connected by this user. Never decremented
   * on delete so the project cap cannot be bypassed by deleting and re-adding.
   */
  projectsCreatedCount: z.number().int().nonnegative().default(0),

  /**
   * Billing state. `plan` is a denormalized display value; `effectivePlan()`
   * is the source of truth because a Flex pass or Builder subscription can
   * lapse between webhooks.
   */
  flexUntil: z.number().int().nonnegative().nullable().default(null),
  builderUntil: z.number().int().nonnegative().nullable().default(null),
  builderInterval: BuilderIntervalSchema.nullable().default(null),
  builderStatus: BuilderStatusSchema.nullable().default(null),
  builderProvider: BillingProviderSchema.nullable().default(null),
  builderSubscriptionId: z.string().nullable().default(null),
  /** Paddle customer id (`ctm_…`), saved from webhooks for Paddle Retain (`pwCustomer`). */
  paddleCustomerId: z.string().nullable().default(null),

  /**
   * Permanent project slots bought through one-time Flex packs. They stay on
   * the account after the 30-day Flex benefits expire.
   */
  extraProjectSlots: z.number().int().nonnegative().default(0),

  /**
   * UI and lesson language chosen on first login. `null` means "not chosen yet" and
   * triggers the non-dismissible language picker; legacy users therefore see it once.
   */
  preferredLanguage: PreferredLanguageSchema.nullable().default(null),
});

export type UserDoc = z.infer<typeof UserDocSchema>;

export function emptyUserDoc(input: {
  email: string | null;
  displayName: string;
  photoURL: string | null;
}): UserDoc {
  return {
    email: input.email,
    displayName: input.displayName,
    photoURL: input.photoURL,
    totalXp: 0,
    badges: [],
    createdAt: Date.now(),
    plan: "free",
    projectsCreatedCount: 0,
    flexUntil: null,
    builderUntil: null,
    builderInterval: null,
    builderStatus: null,
    builderProvider: null,
    builderSubscriptionId: null,
    paddleCustomerId: null,
    extraProjectSlots: 0,
    preferredLanguage: null,
  };
}

export const FREE_PROJECT_SLOTS = 3;
export const BUILDER_PROJECT_SLOTS = 10;

/**
 * Effective plan for an account at `now`.
 *
 * A paid entitlement is active only while its window is open. Builder wins over
 * Flex when both are active. A manually assigned plan with no expiry is treated
 * as active (useful for comped accounts and for migrating the first release,
 * which had no billing windows).
 */
export function effectivePlan(
  user: Pick<UserDoc, "plan" | "flexUntil" | "builderUntil"> | null | undefined,
  now = Date.now(),
): UserPlan {
  if (!user) return "free";

  if (user.builderUntil !== null && user.builderUntil > now) return "builder";
  if (user.plan === "builder" && user.builderUntil === null) return "builder";

  if (user.flexUntil !== null && user.flexUntil > now) return "flex";
  if (user.plan === "flex" && user.flexUntil === null) return "flex";

  return "free";
}

/** Expiry shown on the plan badge. `null` means no expiry (Free or comped). */
export function planUntil(
  user: Pick<UserDoc, "plan" | "flexUntil" | "builderUntil"> | null | undefined,
  now = Date.now(),
): number | null {
  if (!user) return null;
  const plan = effectivePlan(user, now);
  if (plan === "builder") return user.builderUntil;
  if (plan === "flex") return user.flexUntil;
  return null;
}

/**
 * Connected-project cap. Flex packs add permanent slots to the Free base.
 * Builder includes ten slots while the subscription is active.
 */
export function projectLimitForPlan(
  plan: UserPlan | null | undefined,
  extraProjectSlots = 0,
): number {
  if (plan === "builder") return BUILDER_PROJECT_SLOTS;
  return FREE_PROJECT_SLOTS + Math.max(0, Math.trunc(extraProjectSlots));
}

/** PDF export is a Flex and Builder entitlement. Debug sessions are not exportable. */
export function canExportPdf(plan: UserPlan | null | undefined): boolean {
  return plan === "flex" || plan === "builder";
}

/** CONTEXT.md generation is Builder-only. */
export function canGenerateContextMd(plan: UserPlan | null | undefined): boolean {
  return plan === "builder";
}

/** Email support is included with Flex (30 days) and Builder (priority). */
export function hasSupport(plan: UserPlan | null | undefined): boolean {
  return plan === "flex" || plan === "builder";
}

/** Priority email support (24-hour response) is Builder-only. */
export function hasPrioritySupport(plan: UserPlan | null | undefined): boolean {
  return plan === "builder";
}
