import { describe, expect, it } from "vitest";
import type { SnapshotFile } from "@/lib/domain/project";
import {
  ARCHITECTURE_PROMPT_VERSION,
  DEBUG_PROMPT_VERSION,
  LESSONS_PROMPT_VERSION,
  ROAST_PROMPT_VERSION,
  architectureSystemPrompt,
  buildArchitectureUserPrompt,
  buildRoastUserPrompt,
  computeRoastFacts,
  debugSystemPrompt,
  lessonsSystemPrompt,
  roastSystemPrompt,
} from "@/lib/prompts";

const files: SnapshotFile[] = [
  {
    path: "src/app/page.tsx",
    size: 40,
    content: "export default function Page() { return null; }",
  },
  {
    path: "src/lib/data.ts",
    size: 30,
    content: "export const answer = 42;",
  },
];

describe("prompt versions", () => {
  it("tracks the language-aware prompt revisions", () => {
    expect(ARCHITECTURE_PROMPT_VERSION).toBe("architecture-v3");
    expect(LESSONS_PROMPT_VERSION).toBe("lessons-v3");
    expect(DEBUG_PROMPT_VERSION).toBe("debug-v5");
    expect(ROAST_PROMPT_VERSION).toBe("roast-v3");
  });
});

describe("Russian prompt voice", () => {
  it("asks for natural Russian in every system prompt", () => {
    for (const prompt of [
      architectureSystemPrompt("ru"),
      lessonsSystemPrompt("ru"),
      debugSystemPrompt("ru"),
      roastSystemPrompt("ru"),
    ]) {
      expect(prompt).toContain("Natural Russian");
      expect(prompt).toContain("OUTPUT LANGUAGE: Russian");
      expect(prompt).toContain("вебхук");
      expect(prompt).not.toContain("OUTPUT LANGUAGE: English");
    }
  });

  it("keeps English as the default voice", () => {
    for (const prompt of [
      architectureSystemPrompt(),
      lessonsSystemPrompt(),
      debugSystemPrompt(),
      roastSystemPrompt(),
    ]) {
      expect(prompt).toContain("Plain English");
      expect(prompt).not.toContain("Natural Russian");
    }
  });

  it("threads the Russian output rule into the architecture user prompt", () => {
    const { prompt } = buildArchitectureUserPrompt({
      owner: "owner",
      repo: "repo",
      stack: null,
      files,
      language: "ru",
    });

    expect(prompt).toContain("Write every human-readable value in natural Russian");
    expect(prompt).toContain("src/app/page.tsx");
  });

  it("threads the Russian output rule into the roast user prompt", () => {
    const { prompt } = buildRoastUserPrompt({
      owner: "owner",
      repo: "repo",
      stack: null,
      files,
      facts: computeRoastFacts(files),
      language: "ru",
    });

    expect(prompt).toContain("Write every human-readable value in natural Russian");
    expect(prompt).not.toContain("Write every human-readable value in English");
  });
});
