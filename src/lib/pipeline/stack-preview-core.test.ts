import { describe, expect, it } from "vitest";
import { detectStack } from "@/lib/pipeline/stack";
import {
  stackPreviewNeedsContent,
  stackPreviewPathsToFetch,
} from "@/lib/pipeline/stack-preview-core";

describe("stack preview content selection", () => {
  it("fetches manifests, dependency manifests and style files only", () => {
    expect(stackPreviewNeedsContent("package.json")).toBe(true);
    expect(stackPreviewNeedsContent("apps/web/package.json")).toBe(true);
    expect(stackPreviewNeedsContent("requirements.txt")).toBe(true);
    expect(stackPreviewNeedsContent("go.mod")).toBe(true);
    expect(stackPreviewNeedsContent("src/app/globals.css")).toBe(true);
    expect(stackPreviewNeedsContent("tsconfig.json")).toBe(false);
    expect(stackPreviewNeedsContent("app/page.tsx")).toBe(false);
  });

  it("keeps path markers in the selection while avoiding 60 raw downloads", () => {
    const selected = [
      { path: "package.json", size: 120 },
      { path: "tsconfig.json", size: 80 },
      { path: "app/page.tsx", size: 90 },
      { path: "src/app/globals.css", size: 60 },
    ];

    expect(stackPreviewPathsToFetch(selected)).toEqual([
      "package.json",
      "src/app/globals.css",
    ]);

    const contents = new Map([
      ["package.json", JSON.stringify({ dependencies: { next: "16.0.0" } })],
      ["src/app/globals.css", '@import "tailwindcss";'],
    ]);
    expect(
      detectStack(
        selected.map((entry) => ({
          path: entry.path,
          content: contents.get(entry.path) ?? "",
        })),
      ),
    ).toMatchObject({
      framework: "next",
      language: "typescript",
      uiLib: "tailwind",
      backend: "next-api",
    });
  });
});
