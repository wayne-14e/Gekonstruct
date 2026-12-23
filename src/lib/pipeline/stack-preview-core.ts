import type { SelectedFile } from "@/lib/pipeline/ingest";

const CONTENT_MANIFESTS = new Set([
  "package.json",
  "requirements.txt",
  "pyproject.toml",
  "pipfile",
  "setup.py",
  "go.mod",
  "cargo.toml",
]);

/**
 * Only these snapshot files affect `detectStack` through their contents. Everything else
 * contributes its path (extension or folder markers), so the hero preview can detect a
 * stack without downloading all 60 snapshot files.
 */
export function stackPreviewNeedsContent(path: string): boolean {
  const name = path.slice(path.lastIndexOf("/") + 1).toLowerCase();
  return CONTENT_MANIFESTS.has(name) || /\.(css|scss|sass|less)$/i.test(path);
}

export function stackPreviewPathsToFetch(selected: SelectedFile[]): string[] {
  return selected.map((entry) => entry.path).filter(stackPreviewNeedsContent);
}
