import { describe, expect, it } from "vitest";
import { sanitizePdfText, wrapText } from "@/lib/pdf-text";

describe("sanitizePdfText", () => {
  it("converts smart punctuation and arrows to standard-font safe ASCII", () => {
    expect(sanitizePdfText("“Geko’s map” → data")).toBe('"Geko\'s map" -> data');
  });

  it("preserves accented Latin characters", () => {
    expect(sanitizePdfText("café — naïve")).toBe("café - naïve");
  });

  it("preserves Cyrillic text and the numero sign", () => {
    expect(sanitizePdfText("Привет, мир! № 5")).toBe("Привет, мир! № 5");
  });

  it("replaces emoji the bundled font cannot draw", () => {
    expect(sanitizePdfText("ok🚀")).toBe("ok ");
  });

  it("keeps newlines", () => {
    expect(sanitizePdfText("one\ntwo")).toBe("one\ntwo");
  });
});

describe("wrapText", () => {
  const measure = (value: string) => value.length;

  it("wraps words to the requested width", () => {
    expect(wrapText("one two three four", 9, measure)).toEqual([
      "one two",
      "three",
      "four",
    ]);
  });

  it("respects explicit newlines", () => {
    expect(wrapText("one\ntwo", 20, measure)).toEqual(["one", "two"]);
  });

  it("hard-splits a word longer than the width", () => {
    expect(wrapText("abcdefghij", 4, measure)).toEqual(["abcd", "efgh", "ij"]);
  });
});
