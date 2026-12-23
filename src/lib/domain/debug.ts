import { z } from "zod";
import { QuizQuestionSchema } from "@/lib/domain/lesson";
import type { UserPlan } from "@/lib/domain/user";

/**
 * Debug pathway (BLUEPRINT §6, §7, §8).
 *
 * User inputs a symptom → Gekonstruct matches top-10 files, calls the model,
 * checks every evidence file against the snapshot, and stores a DebugSessionDoc.
 */
export const DEBUG_LIMITS = {
  likelyCauses: { min: 2, max: 3 },
  fixSteps: { min: 3, max: 7 },
  dataPath: { min: 3, max: 6, distinctFiles: 2 },
  quiz: { min: 1, max: 2 },
  options: { min: 3, max: 4 },
  xp: 30,
  passThreshold: 0.7,
  symptomMinChars: 10,
  symptomMaxChars: 2_000,
  freeSessionsPerProject: 2,
  flexSessionsPerProject: 5,
} as const;

/** `null` means unlimited. */
export function debugSessionsLimit(plan: UserPlan | null | undefined): number | null {
  if (plan === "builder") return null;
  if (plan === "flex") return DEBUG_LIMITS.flexSessionsPerProject;
  return DEBUG_LIMITS.freeSessionsPerProject;
}

/** Remaining sessions for a plan; `null` means unlimited. */
export function debugSessionsRemaining(
  used: number,
  plan: UserPlan | null | undefined,
): number | null {
  const limit = debugSessionsLimit(plan);
  return limit === null ? null : Math.max(0, limit - used);
}

/** Kept for older call sites and the Free-plan unit test. */
export function freeDebugSessionsRemaining(used: number): number {
  return Math.max(0, DEBUG_LIMITS.freeSessionsPerProject - used);
}

const TextSchema = (max: number) => z.string().trim().min(1).max(max);
const FilePathSchema = z.string().trim().min(1).max(300);

export const ConfidenceSchema = z.enum(["high", "medium", "low"]);
export type Confidence = z.infer<typeof ConfidenceSchema>;

export const LikelyCauseSchema = z.object({
  cause: TextSchema(1_000),
  evidenceFiles: z.array(FilePathSchema).min(1).max(6),
  confidence: ConfidenceSchema,
});

export type LikelyCause = z.infer<typeof LikelyCauseSchema>;

const CONFIDENCE_RANK: Record<Confidence, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

/** Suspects are ranked highest-confidence first, preserving model order on ties. */
export function rankCauses(causes: LikelyCause[]): LikelyCause[] {
  return causes
    .map((cause, index) => ({ cause, index }))
    .sort(
      (a, b) =>
        CONFIDENCE_RANK[a.cause.confidence] - CONFIDENCE_RANK[b.cause.confidence] ||
        a.index - b.index,
    )
    .map((entry) => entry.cause);
}

const DOC_EXTENSIONS = new Set(["md", "mdx", "markdown", "rst", "txt", "adoc"]);
const LEGAL_OR_DOC_SEGMENTS = new Set([
  "doc",
  "docs",
  "documentation",
  "legal",
  "privacy",
  "terms",
  "tos",
  "refund",
  "refunds",
  "policy",
  "policies",
  "cookies",
  "imprint",
  "eula",
  "dpa",
  "license",
  "licenses",
  "licence",
  "changelog",
]);
const LEGAL_OR_DOC_STEM =
  /^(readme|changelog|contributing|code[_-]of[_-]conduct|license|licence|privacy|terms|tos|refund|legal|policy|imprint|eula|dpa|acceptable[_-]use)(?:$|[-_.])/i;
const SYMPTOM_DOC_TOKENS = new Set([
  ...LEGAL_OR_DOC_SEGMENTS,
  ...DOC_EXTENSIONS,
  "readme",
  "markdown",
  "contributing",
  "conduct",
  "licence",
]);

function basename(path: string): string {
  const index = path.lastIndexOf("/");
  return index === -1 ? path : path.slice(index + 1);
}

/**
 * Legal/policy routes and documentation pages describe or market the app; they rarely
 * cause runtime bugs. They stay out of debug evidence unless the symptom explicitly
 * targets them.
 */
export function isLegalOrDocPath(path: string): boolean {
  const normalized = path.replace(/^\.\//, "").replace(/\\/g, "/");
  const parts = normalized.split("/").filter(Boolean);
  const name = basename(normalized).toLowerCase();
  const extension = name.includes(".") ? name.slice(name.lastIndexOf(".") + 1) : "";

  if (DOC_EXTENSIONS.has(extension)) return true;
  if (LEGAL_OR_DOC_STEM.test(name)) return true;

  return parts.some((segment) => {
    const cleaned = segment.replace(/^\(+|\)+$/g, "").toLowerCase();
    return LEGAL_OR_DOC_SEGMENTS.has(cleaned);
  });
}

/** True when the symptom explicitly names a legal/docs path, so it may be evidence. */
export function evidenceAllowedForSymptom(path: string, symptom = ""): boolean {
  if (!isLegalOrDocPath(path)) return true;
  const haystack = symptom.toLowerCase();
  if (!haystack.trim()) return false;

  const normalized = path.toLowerCase();
  if (haystack.includes(normalized)) return true;
  if (haystack.includes(basename(normalized))) return true;

  const tokens = normalized
    .replace(/\.[a-z0-9]+$/i, "")
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 3 && SYMPTOM_DOC_TOKENS.has(token));
  return tokens.some((token) =>
    new RegExp(`(^|[^a-z0-9])${token}([^a-z0-9]|$)`).test(haystack),
  );
}

export function filterEvidenceFiles(files: string[], symptom = ""): string[] {
  const seen = new Set<string>();
  const allowed: string[] = [];
  for (const file of files) {
    if (seen.has(file)) continue;
    if (!evidenceAllowedForSymptom(file, symptom)) continue;
    seen.add(file);
    allowed.push(file);
  }
  return allowed;
}

/**
 * Prepare stored/model suspects for display: rank by confidence, strip legal/docs
 * evidence that the symptom does not target, and drop any suspect left without evidence.
 */
export function prepareCauses(causes: LikelyCause[], symptom = ""): LikelyCause[] {
  return rankCauses(causes)
    .map((cause) => ({
      ...cause,
      evidenceFiles: filterEvidenceFiles(cause.evidenceFiles, symptom),
    }))
    .filter((cause) => cause.evidenceFiles.length > 0);
}

export const WhyItWorksSchema = z.object({
  concept: TextSchema(300),
  explanation: TextSchema(5_000),
});

export type WhyItWorks = z.infer<typeof WhyItWorksSchema>;

/**
 * One hop in the bug's data path: which component/module hands what to which one,
 * and the real snapshot file where that hop happens.
 */
export const DataPathStepSchema = z.object({
  from: TextSchema(160),
  to: TextSchema(160),
  file: FilePathSchema,
  whatHappens: TextSchema(900),
});

export type DataPathStep = z.infer<typeof DataPathStepSchema>;

/**
 * The trace a learner follows to see how data moves between components before the
 * symptom appears. `entry` is the trigger, `breaksAt` is where the reported symptom
 * shows up on this path.
 */
export const DataPathSchema = z.object({
  entry: TextSchema(200),
  steps: z.array(DataPathStepSchema).min(1).max(12),
  breaksAt: TextSchema(400),
});

export type DataPath = z.infer<typeof DataPathSchema>;

/** Loose schema for raw LLM JSON before validation and path auditing. */
export const DebugModelSchema = z.object({
  likelyCauses: z.array(LikelyCauseSchema).min(DEBUG_LIMITS.likelyCauses.min).max(6),
  fixSteps: z.array(TextSchema(1_000)).min(DEBUG_LIMITS.fixSteps.min).max(10),
  dataPath: DataPathSchema,
  quiz: z.array(QuizQuestionSchema).min(DEBUG_LIMITS.quiz.min).max(4),
  gekoTip: TextSchema(600),
});

export type DebugModel = z.infer<typeof DebugModelSchema>;

/** Stored content after path verification and XP assignment. */
export const DebugSessionContentSchema = z.object({
  likelyCauses: z
    .array(LikelyCauseSchema)
    .min(DEBUG_LIMITS.likelyCauses.min)
    .max(DEBUG_LIMITS.likelyCauses.max),
  fixSteps: z
    .array(TextSchema(1_000))
    .min(DEBUG_LIMITS.fixSteps.min)
    .max(DEBUG_LIMITS.fixSteps.max),
  dataPath: z.object({
    entry: TextSchema(200),
    steps: z
      .array(DataPathStepSchema)
      .min(DEBUG_LIMITS.dataPath.min)
      .max(DEBUG_LIMITS.dataPath.max),
    breaksAt: TextSchema(400),
  }),
  quiz: z
    .array(QuizQuestionSchema)
    .min(DEBUG_LIMITS.quiz.min)
    .max(DEBUG_LIMITS.quiz.max),
  gekoTip: TextSchema(600),
  xp: z.literal(DEBUG_LIMITS.xp),
});

export type DebugSessionContent = z.infer<typeof DebugSessionContentSchema>;

export const DebugSessionStatusSchema = z.enum(["pending", "done", "failed"]);
export type DebugSessionStatus = z.infer<typeof DebugSessionStatusSchema>;

export const DebugUsageDocSchema = z.object({
  projectId: z.string().min(1),
  sessionsUsed: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
});

/**
 * Full Firestore doc in `projects/{pid}/debugSessions/{sid}` (BLUEPRINT §7).
 */
export const DebugSessionDocSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  symptom: z.string().min(1),
  status: DebugSessionStatusSchema,
  error: z.string().nullable().optional(),
  likelyCauses: z.array(LikelyCauseSchema).optional(),
  fixSteps: z.array(z.string()).optional(),
  dataPath: DataPathSchema.optional(),
  whyItWorks: WhyItWorksSchema.optional(),
  quiz: z.array(QuizQuestionSchema).optional(),
  gekoTip: z.string().optional(),
  xp: z.number().int().optional(),
  createdAt: z.number().int().nonnegative(),
  analyzedAt: z.number().int().nonnegative().optional(),
  model: z.string().optional(),
  promptVersion: z.string().optional(),
});

export type DebugSessionDoc = z.infer<typeof DebugSessionDocSchema>;
