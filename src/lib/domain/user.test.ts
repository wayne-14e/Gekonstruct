import { describe, expect, it } from "vitest";
import {
  canExportPdf,
  canGenerateContextMd,
  effectivePlan,
  emptyUserDoc,
  hasPrioritySupport,
  planUntil,
  projectLimitForPlan,
  UserDocSchema,
} from "@/lib/domain/user";
import { debugSessionsLimit, debugSessionsRemaining } from "@/lib/domain/debug";

const baseUser = {
  email: "builder@example.com",
  displayName: "Builder",
  photoURL: null,
  totalXp: 0,
  badges: [],
  createdAt: 1_000,
  projectsCreatedCount: 0,
};

describe("UserDocSchema plan", () => {
  it("defaults legacy users without a plan to free", () => {
    const parsed = UserDocSchema.parse(baseUser);
    expect(parsed.plan).toBe("free");
  });

  it("accepts the three paid-plan values", () => {
    for (const plan of ["free", "flex", "builder"] as const) {
      expect(UserDocSchema.parse({ ...baseUser, plan }).plan).toBe(plan);
    }
  });

  it("rejects unknown plan values", () => {
    expect(UserDocSchema.safeParse({ ...baseUser, plan: "enterprise" }).success).toBe(false);
  });

  it("creates new users on the free plan", () => {
    expect(
      emptyUserDoc({ email: null, displayName: "New", photoURL: null }).plan,
    ).toBe("free");
  });
});

describe("UserDocSchema language", () => {
  it("defaults legacy users without a language preference to null", () => {
    expect(UserDocSchema.parse(baseUser).preferredLanguage).toBeNull();
  });

  it("accepts English and Russian preferences", () => {
    expect(
      UserDocSchema.parse({ ...baseUser, preferredLanguage: "en" }).preferredLanguage,
    ).toBe("en");
    expect(
      UserDocSchema.parse({ ...baseUser, preferredLanguage: "ru" }).preferredLanguage,
    ).toBe("ru");
  });

  it("rejects unknown language values", () => {
    expect(
      UserDocSchema.safeParse({ ...baseUser, preferredLanguage: "de" }).success,
    ).toBe(false);
  });

  it("creates new users with no language preference", () => {
    expect(
      emptyUserDoc({ email: null, displayName: "New", photoURL: null })
        .preferredLanguage,
    ).toBeNull();
  });
});

describe("plan entitlements", () => {
  it("allows PDF export on Flex and Builder only", () => {
    expect(canExportPdf("free")).toBe(false);
    expect(canExportPdf("flex")).toBe(true);
    expect(canExportPdf("builder")).toBe(true);
    expect(canExportPdf(undefined)).toBe(false);
  });

  it("allows CONTEXT.md generation on Builder only", () => {
    expect(canGenerateContextMd("free")).toBe(false);
    expect(canGenerateContextMd("flex")).toBe(false);
    expect(canGenerateContextMd("builder")).toBe(true);
    expect(canGenerateContextMd(null)).toBe(false);
  });

  it("allows priority support on Builder only", () => {
    expect(hasPrioritySupport("free")).toBe(false);
    expect(hasPrioritySupport("flex")).toBe(false);
    expect(hasPrioritySupport("builder")).toBe(true);
  });
});

describe("effectivePlan", () => {
  const now = 1_000_000;

  it("treats a dated Builder window as active only until it ends", () => {
    const builder = { plan: "builder" as const, builderUntil: now + 1, flexUntil: null };
    expect(effectivePlan(builder, now)).toBe("builder");
    expect(effectivePlan({ ...builder, builderUntil: now }, now)).toBe("free");
  });

  it("falls back to an open Flex window after Builder expires", () => {
    expect(
      effectivePlan(
        { plan: "builder", builderUntil: now - 1, flexUntil: now + 1 },
        now,
      ),
    ).toBe("flex");
  });

  it("keeps legacy plans with no expiry active", () => {
    expect(effectivePlan({ plan: "flex", flexUntil: null, builderUntil: null }, now)).toBe(
      "flex",
    );
    expect(
      effectivePlan({ plan: "builder", flexUntil: null, builderUntil: null }, now),
    ).toBe("builder");
  });

  it("reports the active expiry for the badge", () => {
    expect(
      planUntil({ plan: "flex", flexUntil: now + 500, builderUntil: null }, now),
    ).toBe(now + 500);
    expect(
      planUntil({ plan: "free", flexUntil: null, builderUntil: null }, now),
    ).toBeNull();
  });
});

describe("plan limits", () => {
  it("adds purchased slots to the Free base", () => {
    expect(projectLimitForPlan("free", 0)).toBe(3);
    expect(projectLimitForPlan("flex", 2)).toBe(5);
    expect(projectLimitForPlan("builder", 5)).toBe(10);
  });

  it("gives Free 2, Flex 5 and Builder unlimited debug sessions", () => {
    expect(debugSessionsLimit("free")).toBe(2);
    expect(debugSessionsLimit("flex")).toBe(5);
    expect(debugSessionsLimit("builder")).toBeNull();
    expect(debugSessionsRemaining(7, "builder")).toBeNull();
    expect(debugSessionsRemaining(1, "flex")).toBe(4);
  });
});
