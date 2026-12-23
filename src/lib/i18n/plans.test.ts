import { describe, expect, it } from "vitest";
import { getDictionary } from "@/lib/i18n";
import { localizedPlanMarketing } from "@/lib/i18n/plans";

function flexFeatures(lang: "en" | "ru", flexSlots?: number): string[] {
  const marketing = localizedPlanMarketing(getDictionary(lang), { flexSlots });
  return marketing.find((plan) => plan.id === "flex")?.features ?? [];
}

describe("localizedPlanMarketing Flex slot copy", () => {
  it("keeps the landing/plan-summary Flex line neutral when no pack is selected", () => {
    expect(flexFeatures("en")[1]).toBe("Additional repository slots");
    expect(flexFeatures("ru")[1]).toBe("Дополнительные слоты репозиториев");
  });

  it("interpolates the selected pack count in English", () => {
    expect(flexFeatures("en", 1)[1]).toBe("Unlock 1 additional repository slot");
    expect(flexFeatures("en", 5)[1]).toBe("Unlock 5 additional repository slots");
  });

  it("uses Russian plural forms for the selected pack count", () => {
    expect(flexFeatures("ru", 1)[1]).toBe("Откроет 1 дополнительный слот репозитория");
    expect(flexFeatures("ru", 2)[1]).toBe("Откроет 2 дополнительных слота репозиториев");
    expect(flexFeatures("ru", 5)[1]).toBe("Откроет 5 дополнительных слотов репозиториев");
  });
});
