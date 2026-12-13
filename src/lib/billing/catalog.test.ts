import { describe, expect, it } from "vitest";
import {
  BUILDER_PLANS,
  FLEX_PACKS,
  getProduct,
  isProductId,
  PRODUCTS,
} from "@/lib/billing/catalog";

describe("billing catalog", () => {
  it("prices Flex exactly as advertised", () => {
    expect(FLEX_PACKS.map((pack) => [pack.slots, pack.amountCents])).toEqual([
      [1, 200],
      [2, 350],
      [5, 750],
    ]);
  });

  it("prices Builder monthly and annual exactly as advertised", () => {
    expect(BUILDER_PLANS.map((plan) => [plan.interval, plan.amountCents])).toEqual([
      ["monthly", 1_200],
      ["annual", 12_000],
    ]);
  });

  it("only resolves known product ids", () => {
    expect(isProductId("flex-1")).toBe(true);
    expect(isProductId("builder-annual")).toBe(true);
    expect(isProductId("free")).toBe(false);
    expect(getProduct("nope")).toBeNull();
  });

  it("keeps every product reachable by id", () => {
    for (const product of Object.values(PRODUCTS)) {
      expect(PRODUCTS[product.id]).toBe(product);
    }
  });
});
