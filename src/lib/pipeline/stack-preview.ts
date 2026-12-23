import "server-only";

import type { Stack } from "@/lib/domain/project";
import { IngestError, fetchRepoFile, fetchRepoTree } from "@/lib/github";
import {
  normalizeRepoUrl,
  parseRepoUrl,
  selectSnapshotFiles,
} from "@/lib/pipeline/ingest";
import { detectStack, stackChips } from "@/lib/pipeline/stack";
import { stackPreviewPathsToFetch } from "@/lib/pipeline/stack-preview-core";

const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;
const FETCH_CONCURRENCY = 4;

export type StackPreview = {
  repoUrl: string;
  owner: string;
  repo: string;
  stack: Stack;
  chips: string[];
};

export type StackPreviewErrorCode =
  | "invalid-url"
  | "empty-snapshot"
  | "stack-not-recognized"
  | "repo-not-found"
  | "repo-empty"
  | "repo-unavailable"
  | "github-rate-limited"
  | "github-network"
  | "github-error";

export class StackPreviewError extends Error {
  constructor(
    readonly code: StackPreviewErrorCode,
    message: string,
    readonly httpStatus: number,
  ) {
    super(message);
    this.name = "StackPreviewError";
  }
}

type CacheEntry = { expiresAt: number; value: StackPreview };
const cache = new Map<string, CacheEntry>();

function cacheGet(key: string, now: number): StackPreview | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= now) {
    cache.delete(key);
    return null;
  }
  return entry.value;
}

function cacheSet(key: string, value: StackPreview, now: number): void {
  cache.delete(key);
  cache.set(key, { expiresAt: now + CACHE_TTL_MS, value });
  while (cache.size > MAX_CACHE_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (typeof oldest !== "string") break;
    cache.delete(oldest);
  }
}

async function mapLimit<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const index = nextIndex;
      nextIndex += 1;
      if (index >= items.length) return;
      const item = items[index];
      if (item === undefined) return;
      results[index] = await worker(item);
    }
  });

  await Promise.all(workers);
  return results;
}

const INGEST_ERROR_CODES = new Set<StackPreviewErrorCode>([
  "empty-snapshot",
  "stack-not-recognized",
  "repo-not-found",
  "repo-empty",
  "repo-unavailable",
  "github-rate-limited",
  "github-network",
  "github-error",
]);

function toPreviewError(error: unknown): StackPreviewError {
  if (error instanceof StackPreviewError) return error;
  if (error instanceof IngestError) {
    const code = INGEST_ERROR_CODES.has(error.code as StackPreviewErrorCode)
      ? (error.code as StackPreviewErrorCode)
      : "github-error";
    return new StackPreviewError(code, error.message, error.httpStatus);
  }
  return new StackPreviewError(
    "github-error",
    "We couldn't preview that repository right now.",
    502,
  );
}

/** Test seam: clear the short-lived preview cache. */
export function resetStackPreviewCacheForTests(): void {
  cache.clear();
}

/**
 * Deterministic public-repo preview for the landing hero. Reuses the ingestion tree
 * filter and stack detector, fetches only the files whose contents affect detection,
 * caches successes briefly, and never writes to Firestore or consumes project slots.
 */
export async function previewRepoStack(rawRepoUrl: string): Promise<StackPreview> {
  const repo = parseRepoUrl(rawRepoUrl);
  if (!repo) {
    throw new StackPreviewError(
      "invalid-url",
      "Use the repository root URL, like https://github.com/owner/repo.",
      400,
    );
  }

  const normalized = normalizeRepoUrl(repo);
  const cacheKey = normalized.toLowerCase();
  const cached = cacheGet(cacheKey, Date.now());
  if (cached) return cached;

  try {
    const tree = await fetchRepoTree(repo);
    const blobs = tree.tree.flatMap((entry) =>
      entry.type === "blob" ? [{ path: entry.path, size: entry.size ?? 0 }] : [],
    );
    const selected = selectSnapshotFiles(blobs);
    if (selected.length === 0) {
      throw new StackPreviewError(
        "empty-snapshot",
        "This repository has no files we can read.",
        422,
      );
    }

    const pathsToFetch = stackPreviewPathsToFetch(selected);
    const fetched = await mapLimit(pathsToFetch, FETCH_CONCURRENCY, async (path) => {
      const content = await fetchRepoFile(repo, path);
      return [path, content] as const;
    });
    const contentByPath = new Map(fetched);
    const stack = detectStack(
      selected.map((entry) => ({
        path: entry.path,
        content: contentByPath.get(entry.path) ?? "",
      })),
    );
    if (!stack) {
      throw new StackPreviewError(
        "stack-not-recognized",
        "We couldn't recognize the stack in that repository.",
        422,
      );
    }

    const value: StackPreview = {
      repoUrl: normalized,
      owner: repo.owner,
      repo: repo.repo,
      stack,
      chips: stackChips(stack),
    };
    cacheSet(cacheKey, value, Date.now());
    return value;
  } catch (error) {
    throw toPreviewError(error);
  }
}
