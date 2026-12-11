import type { Confidence, DataPath, LikelyCause } from "@/lib/domain/debug";
import type { Stack } from "@/lib/domain/project";

/**
 * Builds the copy-paste "fix this bug" prompt shown before the Debug quiz.
 *
 * Debug & Learn's audience is vibe-coders who already work with a coding agent, so the
 * highest-value hand-off is a complete bug report in the agent's language: real repo,
 * reported symptom, ranked suspects, evidence file paths, the data trace, the fix plan and
 * hard rules that stop the agent from rewriting unrelated files.
 *
 * Pure and deterministic on purpose: the stored debug session already holds everything an
 * agent needs, so assembling it must never spend another model call or a debug reservation.
 */

const CONFIDENCE_RANK: Record<Confidence, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

const CONFIDENCE_LABEL: Record<Confidence, string> = {
  high: "HIGH",
  medium: "MEDIUM",
  low: "LOW",
};

export type DebugAgentPromptInput = {
  owner: string;
  repo: string;
  repoUrl: string;
  symptom: string;
  likelyCauses: LikelyCause[];
  fixSteps?: string[];
  dataPath?: DataPath;
  stack?: Stack | null;
};

function stackLine(stack: Stack | null | undefined): string | null {
  if (!stack) return null;

  const parts = [
    stack.language,
    stack.framework,
    stack.uiLib,
    stack.backend,
    stack.db,
    stack.auth,
    stack.hosting,
  ].filter((part): part is string => Boolean(part && part.trim()));

  return parts.length > 0 ? parts.join(" · ") : null;
}

function uniqueFiles(causes: LikelyCause[], dataPath: DataPath | undefined): string[] {
  const seen = new Set<string>();

  for (const cause of causes) {
    for (const file of cause.evidenceFiles) {
      const cleaned = file.trim();
      if (cleaned) seen.add(cleaned);
    }
  }

  for (const step of dataPath?.steps ?? []) {
    const cleaned = step.file.trim();
    if (cleaned) seen.add(cleaned);
  }

  return [...seen];
}

/** Suspects are ranked so the agent starts with the most trustworthy evidence. */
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

export function buildDebugAgentPrompt(input: DebugAgentPromptInput): string {
  const causes = rankCauses(input.likelyCauses);
  const fixSteps = (input.fixSteps ?? []).map((step) => step.trim()).filter(Boolean);
  const files = uniqueFiles(causes, input.dataPath);
  const detection = stackLine(input.stack);
  let sectionNumber = 0;
  const heading = (title: string) => `# ${++sectionNumber}. ${title}`;

  const lines: string[] = [
    "You are a senior engineer fixing a real bug in this repository.",
  ];

  if (detection) {
    lines.push(`Repository: ${input.repoUrl} (${input.owner}/${input.repo})`);
    lines.push(`Detected stack: ${detection}`);
  } else {
    lines.push(`Repository: ${input.repoUrl} (${input.owner}/${input.repo})`);
  }

  lines.push(
    "",
    "Work directly in the repo. Everything below was extracted from the real code, so do not ask for more context before investigating.",
    "",
    heading("The reported bug"),
    `"${input.symptom.trim()}"`,
    "",
    heading("Ranked suspects (highest confidence first)"),
  );

  causes.forEach((cause, index) => {
    lines.push(
      "",
      `## Suspect ${index + 1} — ${CONFIDENCE_LABEL[cause.confidence]} confidence`,
      cause.cause.trim(),
      `Evidence files: ${cause.evidenceFiles.map((file) => `\`${file}\``).join(", ")}`,
    );
  });

  if (input.dataPath) {
    lines.push(
      "",
      heading("How the data moves before it breaks"),
      `Trigger: ${input.dataPath.entry.trim()}`,
    );

    input.dataPath.steps.forEach((step, index) => {
      lines.push(
        `${index + 1}. ${step.from.trim()} → ${step.to.trim()} (\`${step.file}\`): ${step.whatHappens.trim()}`,
      );
    });

    lines.push(`Where it breaks: ${input.dataPath.breaksAt.trim()}`);
  }

  lines.push("", heading("Fix plan (apply in this order)"));

  if (fixSteps.length > 0) {
    fixSteps.forEach((step, index) => lines.push(`${index + 1}. ${step}`));
  } else {
    lines.push(
      "1. Read the evidence files, follow the trace above, and fix the highest-confidence suspect first.",
    );
  }

  let filesSectionNumber: number | null = null;
  if (files.length > 0) {
    filesSectionNumber = ++sectionNumber;
    lines.push(
      "",
      `# ${filesSectionNumber}. Read these files before editing`,
      ...files.map((file) => `- \`${file}\``),
    );
  }

  lines.push(
    "",
    heading("Rules for you, the coding agent"),
    filesSectionNumber
      ? `- Read every file listed in section ${filesSectionNumber} before changing anything. If a path does not exist, stop and tell me instead of inventing a replacement.`
      : "- Read every evidence file above before changing anything. If a path does not exist, stop and tell me instead of inventing a replacement.",
    "- Fix Suspect 1 first. Only touch a lower-confidence suspect if the evidence above clearly points there.",
    "- Make the smallest change that removes the symptom. Do not refactor, rename, reformat, or upgrade dependencies.",
    "- Preserve existing public APIs and function signatures unless the signature itself is the cause.",
    "- Do not add new dependencies. If one seems unavoidable, stop and explain why before installing anything.",
    "- Do not edit files outside the evidence list unless an import or call site leaves you no choice — and say exactly which file and why.",
    "- After editing, run the repo's own checks in this order: type check, tests, build. Find the exact scripts in package.json (for example `npm run typecheck`, `npm test`, `npm run build`). Fix only failures caused by your change.",
    "- If a check still fails in unrelated code, report it instead of fixing it.",
    "- Finish with: (a) each file you changed and why, (b) the root cause in one sentence, (c) exact steps for me to reproduce the original symptom and confirm it is gone.",
    "",
    "Do not speculate about files you have not read.",
  );

  return lines.join("\n");
}
