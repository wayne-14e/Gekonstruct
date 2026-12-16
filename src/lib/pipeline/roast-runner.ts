import "server-only";

import type { SnapshotDoc, Stack } from "@/lib/domain/project";
import { requestStructured } from "@/lib/llm";
import { normalizeRepoRoast, type RepoRoast } from "@/lib/pipeline/roast";
import {
  buildRoastUserPrompt,
  computeRoastFacts,
  ROAST_PROMPT_VERSION,
  roastSystemPrompt,
  type PromptLanguage,
} from "@/lib/prompts";

export async function runRepoRoast(input: {
  owner: string;
  repo: string;
  stack: Stack | null;
  snapshot: SnapshotDoc;
  language?: PromptLanguage;
}): Promise<{
  roast: RepoRoast;
  attempts: number;
  model: string;
  promptVersion: string;
}> {
  const allowedPaths = input.snapshot.files.map((file) => file.path);
  const language = input.language ?? "en";
  const facts = computeRoastFacts(input.snapshot.files);
  const { prompt } = buildRoastUserPrompt({
    owner: input.owner,
    repo: input.repo,
    stack: input.stack,
    files: input.snapshot.files,
    facts,
    language,
  });

  const result = await requestStructured({
    label: "repo-roast",
    system: roastSystemPrompt(language),
    user: prompt,
    invalidOutputMessage:
      "Geko couldn't verify a sharp roast against this snapshot. Try again in a moment.",
    validate: (raw) => normalizeRepoRoast(raw, allowedPaths),
  });

  return {
    roast: result.value,
    attempts: result.attempts,
    model: result.model,
    promptVersion: ROAST_PROMPT_VERSION,
  };
}
