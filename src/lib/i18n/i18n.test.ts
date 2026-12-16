import { describe, expect, it } from "vitest";
import { en } from "@/lib/i18n/en";
import { ru } from "@/lib/i18n/ru";
import { getDictionary } from "@/lib/i18n";
import { intlLocale, isLocale, resolveLocale } from "@/lib/i18n/types";

describe("dictionary parity", () => {
  it("has exactly the same keys in English and Russian", () => {
    expect(Object.keys(ru).sort()).toEqual(Object.keys(en).sort());
  });

  it("has no empty Russian strings", () => {
    for (const [key, value] of Object.entries(ru)) {
      expect(value.trim(), key).not.toBe("");
    }
  });

  it("keeps plural families complete in both languages", () => {
    const english = en as Record<string, string>;
    const russian = ru as Record<string, string>;
    const pluralBases = Object.keys(english)
      .filter((key) => key.endsWith(".one"))
      .map((key) => key.slice(0, -".one".length));

    for (const base of pluralBases) {
      for (const suffix of ["one", "few", "many"]) {
        expect(english[`${base}.${suffix}`], `${base}.${suffix}`).toBeTruthy();
        expect(russian[`${base}.${suffix}`], `${base}.${suffix}`).toBeTruthy();
      }
    }
  });
});

describe("getDictionary", () => {
  it("interpolates variables and falls back to the English string", () => {
    const { t } = getDictionary("ru");
    expect(t("pricing.savings", { amount: "$5" })).toContain("$5");
  });

  it("selects Russian plural forms with Intl.PluralRules", () => {
    const { tCount } = getDictionary("ru");
    expect(tCount("common.lessonsCount", 1)).toBe("1 урок");
    expect(tCount("common.lessonsCount", 2)).toBe("2 урока");
    expect(tCount("common.lessonsCount", 5)).toBe("5 уроков");
  });

  it("selects English plural forms", () => {
    const { tCount } = getDictionary("en");
    expect(tCount("common.lessonsCount", 1)).toBe("1 lesson");
    expect(tCount("common.lessonsCount", 2)).toBe("2 lessons");
  });
});

describe("locale helpers", () => {
  it("recognises supported locales only", () => {
    expect(isLocale("en")).toBe(true);
    expect(isLocale("ru")).toBe(true);
    expect(isLocale("de")).toBe(false);
  });

  it("falls back to English for unknown or missing values", () => {
    expect(resolveLocale("ru")).toBe("ru");
    expect(resolveLocale("en")).toBe("en");
    expect(resolveLocale("de")).toBe("en");
    expect(resolveLocale(null)).toBe("en");
    expect(resolveLocale(undefined)).toBe("en");
  });

  it("maps locales to Intl tags", () => {
    expect(intlLocale("en")).toBe("en-US");
    expect(intlLocale("ru")).toBe("ru-RU");
  });
});
