import { describe, expect, it } from "vitest";
import {
  CONTEXT_MD_LIMITS,
  CONTEXT_MD_SECTIONS,
  normalizeContextMd,
} from "@/lib/domain/context-md";

const allowedPaths = ["src/lib/example.ts", "app/page.tsx", "package.json"];

function validMarkdown(extra = ""): string {
  return `# CONTEXT.md

## Project overview
This project teaches its builder how the code fits together. It reads a public repo and turns it into a guide.

## File structure
- \`src/lib/example.ts\` owns the shared helper logic.
- \`app/page.tsx\` renders the first screen.
- \`package.json\` lists the runtime dependencies.

## Key patterns and conventions
Server code lives in \`src/lib/example.ts\` and browser code in \`app/page.tsx\`. Keep new helpers next to the feature they serve.

## Architecture decisions
- The app uses a server-first rendering boundary.
- Shared logic is validated before it reaches the UI.
- Data is fetched once per request.

## Common pitfalls and gotchas
- Do not import server-only modules into \`app/page.tsx\`.
- Check \`package.json\` before adding a dependency.
- Re-run the pipeline after changing the schema.

${extra}`;
}

describe("normalizeContextMd", () => {
  it("accepts a structured CONTEXT.md that only cites real files", () => {
    const result = normalizeContextMd({ content: validMarkdown() }, allowedPaths);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.citedPaths).toContain("src/lib/example.ts");
      expect(result.citedPaths.length).toBeGreaterThanOrEqual(
        CONTEXT_MD_LIMITS.minRealPaths,
      );
    }
  });

  it("rejects invented file paths", () => {
    const result = normalizeContextMd(
      { content: validMarkdown("Read `src/lib/missing.ts` before editing.") },
      allowedPaths,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.problems.join(" ")).toContain("src/lib/missing.ts");
    }
  });

  it("requires every section heading", () => {
    const content = validMarkdown().replace("## Common pitfalls and gotchas", "## Notes");
    const result = normalizeContextMd({ content }, allowedPaths);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.problems.join(" ")).toContain("Common pitfalls and gotchas");
    }
  });

  it("rejects output over the token-budget character cap", () => {
    const result = normalizeContextMd(
      { content: validMarkdown("x".repeat(CONTEXT_MD_LIMITS.maxChars)) },
      allowedPaths,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.problems.join(" ")).toContain("characters");
    }
  });

  it("ignores backticked commands and prose that are not file paths", () => {
    const result = normalizeContextMd(
      { content: validMarkdown("Run `npm run build` and read `Next.js` docs.") },
      allowedPaths,
    );
    expect(result.ok).toBe(true);
  });

  it("lists all required sections in the prompt contract", () => {
    expect(CONTEXT_MD_SECTIONS).toHaveLength(5);
  });
});
