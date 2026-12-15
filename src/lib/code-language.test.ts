import { describe, expect, it } from "vitest";
import { languageForPath } from "./code-language";

describe("languageForPath", () => {
  it("maps Apps Script files to JavaScript", () => {
    expect(languageForPath("Code.gs")).toBe("javascript");
    expect(languageForPath("src/lib/Helpers.GS")).toBe("javascript");
  });

  it("maps Apps Script manifests to JSON", () => {
    expect(languageForPath("appsscript.json")).toBe("json");
    expect(languageForPath(".clasp.json")).toBe("json");
  });

  it("keeps unknown extensions on text", () => {
    expect(languageForPath("data.xyz")).toBe("text");
  });
});
