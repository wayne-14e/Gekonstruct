import "server-only";

import type { GuidebookDoc } from "@/lib/domain/architecture";
import {
  ContextMdDocSchema,
  normalizeContextMd,
  type ContextMdDoc,
} from "@/lib/domain/context-md";
import type { SnapshotDoc, Stack } from "@/lib/domain/project";
import { requestStructured } from "@/lib/llm";
import {
  CONTEXT_MD_PROMPT_VERSION,
  CONTEXT_MD_SYSTEM_PROMPT,
  buildContextMdUserPrompt,
} from "@/lib/prompts";
import { projectDocRef } from "@/lib/projects";

export type ContextMdResult = {
  content: string;
  attempts: number;
  model: string;
  promptVersion: string;
  citedPaths: string[];
  includedFiles: number;
  includedChars: number;
};

/**
 * Generate CONTEXT.md from the stored snapshot + guidebook. No Firestore writes here:
 * the server action owns persistence so a failed generation never replaces a good file.
 */
export async function runContextMd(input: {
  owner: string;
  repo: string;
  stack: Stack | null;
  snapshot: SnapshotDoc;
  guidebook: GuidebookDoc;
}): Promise<ContextMdResult> {
  const allowedPaths = input.snapshot.files.map((file) => file.path);
  const { prompt, includedFiles, includedChars } = buildContextMdUserPrompt({
    owner: input.owner,
    repo: input.repo,
    stack: input.stack,
    guidebook: input.guidebook,
    files: input.snapshot.files,
  });

  const result = await requestStructured({
    label: "context-md",
    system: CONTEXT_MD_SYSTEM_PROMPT,
    user: prompt,
    invalidOutputMessage:
      "The AI couldn't produce a CONTEXT.md that matches this repository. Try again — a retry usually fixes it.",
    validate: (raw) => {
      const normalized = normalizeContextMd(raw, allowedPaths);
      if (!normalized.ok) return { ok: false, problems: normalized.problems };
      return {
        ok: true,
        value: { content: normalized.value, citedPaths: normalized.citedPaths },
      };
    },
  });

  return {
    content: result.value.content,
    attempts: result.attempts,
    model: result.model,
    promptVersion: CONTEXT_MD_PROMPT_VERSION,
    citedPaths: result.value.citedPaths,
    includedFiles,
    includedChars,
  };
}

/** `projects/{pid}/contextMd/main` — same singleton-document convention as other stages. */
export function contextMdDocRef(projectId: string) {
  return projectDocRef(projectId).collection("contextMd").doc("main");
}

export async function getStoredContextMd(projectId: string): Promise<ContextMdDoc | null> {
  const snap = await contextMdDocRef(projectId).get();
  if (!snap.exists) return null;
  const parsed = ContextMdDocSchema.safeParse(snap.data());
  return parsed.success ? parsed.data : null;
}

export async function storeContextMd(
  projectId: string,
  result: ContextMdResult,
): Promise<ContextMdDoc> {
  const doc: ContextMdDoc = {
    content: result.content,
    generatedAt: Date.now(),
    model: result.model,
    promptVersion: result.promptVersion,
  };
  await contextMdDocRef(projectId).set(doc);
  return doc;
}
