import { describe, expect, it } from "vitest";
import {
  PricingSurveyInputSchema,
  isValidSurveyEmail,
  resolveWaitlistEmail,
} from "@/lib/billing/pricing-survey";

describe("PricingSurveyInputSchema", () => {
  it("accepts a valid minimal survey submission", () => {
    const parsed = PricingSurveyInputSchema.safeParse({
      productId: "builder-monthly",
      wouldPay: "yes",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toEqual({
        productId: "builder-monthly",
        wouldPay: "yes",
        reason: null,
        note: null,
        notifyEmail: null,
      });
    }
  });

  it("accepts optional reason, note, and valid notifyEmail", () => {
    const parsed = PricingSurveyInputSchema.safeParse({
      productId: "flex-2",
      wouldPay: "maybe",
      reason: "context-pdf",
      note: "  Would love CONTEXT.md for Cursor.  ",
      notifyEmail: "dev@example.com",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.note).toBe("Would love CONTEXT.md for Cursor.");
      expect(parsed.data.notifyEmail).toBe("dev@example.com");
    }
  });

  it("rejects an invalid email or oversized note", () => {
    expect(
      PricingSurveyInputSchema.safeParse({
        productId: "flex-1",
        wouldPay: "no",
        notifyEmail: "not-an-email",
      }).success,
    ).toBe(false);

    expect(
      PricingSurveyInputSchema.safeParse({
        productId: "flex-1",
        wouldPay: "yes",
        note: "x".repeat(301),
      }).success,
    ).toBe(false);
  });
});

describe("waitlist email helpers", () => {
  it("requires a valid email for signed-out waitlist joins", () => {
    expect(isValidSurveyEmail("dev@example.com")).toBe(true);
    expect(isValidSurveyEmail("not-an-email")).toBe(false);
    expect(resolveWaitlistEmail(null, null)).toBeNull();
    expect(resolveWaitlistEmail("", null)).toBeNull();
    expect(resolveWaitlistEmail("wait@example.com", null)).toBe("wait@example.com");
  });

  it("falls back to the signed-in account email", () => {
    expect(resolveWaitlistEmail(null, "account@example.com")).toBe("account@example.com");
    expect(resolveWaitlistEmail("wait@example.com", "account@example.com")).toBe(
      "wait@example.com",
    );
  });
});
