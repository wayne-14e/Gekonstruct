import { z } from "zod";

/**
 * `projects/{pid}/contextMd/main` — the Builder-plan CONTEXT.md generated from a
 * project's snapshot + guidebook. It is written only by the `generateContextMd`
 * server action and is downloadable from the project hub.
 */
export const CONTEXT_MD_LIMITS = {
  /** Keeps the generated file under the requested ~2,000-token output budget. */
  maxChars: 8_000,
  minChars: 500,
  /** The summary must point at real files, not read like a generic README. */
  minRealPaths: 3,
  maxBacktickedPaths: 80,
} as const;

export const CONTEXT_MD_SECTIONS = [
  "## Project overview",
  "## File structure",
  "## Key patterns and conventions",
  "## Architecture decisions",
  "## Common pitfalls and gotchas",
] as const;

/** Raw model shape: a single markdown string. */
export const ContextMdModelSchema = z.object({
  content: z.string().trim().min(1).max(20_000),
});

export type ContextMdModel = z.infer<typeof ContextMdModelSchema>;

/** Stored document, including provenance like the guidebook and debug sessions. */
export const ContextMdDocSchema = z.object({
  content: z.string().trim().min(CONTEXT_MD_LIMITS.minChars).max(CONTEXT_MD_LIMITS.maxChars),
  generatedAt: z.number().int().nonnegative(),
  model: z.string().min(1),
  promptVersion: z.string().min(1),
});

export type ContextMdDoc = z.infer<typeof ContextMdDocSchema>;

const CODE_EXTENSION_RE =
  /\.(?:[cm]?[jt]sx?|json|md|mdx|css|scss|sass|less|py|rb|go|rs|java|kt|kts|sql|ya?ml|toml|env|lock|txt|sh|bash|zsh|html|vue|svelte|astro|php|swift|cs|cpp|c|h|hpp|xml|graphql|gql|prisma)$/i;

function isPathLikeToken(rawToken: string): boolean {
  const token = rawToken.trim();
  if (!token || /\s/.test(token)) return false;
  if (/^(?:https?:|mailto:)/i.test(token)) return false;
  if (/^[.#@<>{}]/.test(token)) return false;

  const cleaned = token.replace(/^\.\//, "").replace(/[),.;:]+$/, "");
  if (!cleaned) return false;

  // Paths with a slash are always file-path claims. Bare filenames are only audited
  // when they look like a real code/config file (lowercase, with an extension); this
  // avoids flagging prose like `Next.js` or `TypeScript`.
  if (cleaned.includes("/")) return true;
  return /^[a-z0-9][\w.-]*$/.test(cleaned) && CODE_EXTENSION_RE.test(cleaned);
}

function cleanTokenPath(rawToken: string): string {
  return rawToken.trim().replace(/^\.\//, "").replace(/[),.;:]+$/, "");
}

/**
 * Validate the raw model answer against the real snapshot paths. Every backticked
 * file claim must exist, the requested sections must be present, and the file must
 * stay inside the output budget. Problems are fed back into the single repair retry.
 */
export function normalizeContextMd(
  raw: unknown,
  allowedPaths: readonly string[],
): { ok: true; value: string; citedPaths: string[] } | { ok: false; problems: string[] } {
  const parsed = ContextMdModelSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      problems: parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
    };
  }

  const content = parsed.data.content.trim();
  const problems: string[] = [];

  if (content.length > CONTEXT_MD_LIMITS.maxChars) {
    problems.push(
      `content is ${content.length} characters; keep the whole CONTEXT.md under ${CONTEXT_MD_LIMITS.maxChars}.`,
    );
  }
  if (content.length < CONTEXT_MD_LIMITS.minChars) {
    problems.push(
      `content is too short; write at least ${CONTEXT_MD_LIMITS.minChars} characters with all five sections.`,
    );
  }

  const lower = content.toLowerCase();
  const missingSections = CONTEXT_MD_SECTIONS.filter(
    (section) => !lower.includes(section.toLowerCase()),
  );
  if (missingSections.length > 0) {
    problems.push(`missing required section(s): ${missingSections.join(", ")}.`);
  }

  const allowed = new Set(allowedPaths);
  const cited = new Set<string>();
  const invented = new Set<string>();
  const tokenRe = /`([^`\n]+)`/g;
  let match: RegExpExecArray | null;
  let tokenCount = 0;

  while ((match = tokenRe.exec(content)) !== null) {
    const token = match[1] ?? "";
    tokenCount += 1;
    if (tokenCount > CONTEXT_MD_LIMITS.maxBacktickedPaths) break;
    if (!isPathLikeToken(token)) continue;

    const path = cleanTokenPath(token);
    if (allowed.has(path)) {
      cited.add(path);
    } else {
      invented.add(path);
    }
  }

  if (invented.size > 0) {
    problems.push(
      `these backticked paths do not exist in the snapshot: ${Array.from(invented).join(", ")}. Use only exact paths from ALLOWED FILE PATHS.`,
    );
  }

  if (cited.size < CONTEXT_MD_LIMITS.minRealPaths) {
    problems.push(
      `cite at least ${CONTEXT_MD_LIMITS.minRealPaths} distinct real file paths in backticks; found ${cited.size}.`,
    );
  }

  if (problems.length > 0) return { ok: false, problems };
  return { ok: true, value: content, citedPaths: Array.from(cited) };
}
