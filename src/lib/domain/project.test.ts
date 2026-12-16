import { describe, expect, it } from "vitest";
import {
  ProjectDocSchema,
  ProjectStageSchema,
  canDeleteProject,
  canShareProject,
  isRemixedProject,
  stageLabel,
} from "@/lib/domain/project";

describe("canDeleteProject", () => {
  it("allows deletion only when stage is created (Queued) for owned projects", () => {
    expect(stageLabel("created")).toBe("Queued");
    expect(canDeleteProject("created")).toBe(true);
  });

  it("blocks deletion for Ready, in-progress, and failed stages on connected projects", () => {
    const nonQueued = ProjectStageSchema.options.filter((stage) => stage !== "created");
    expect(nonQueued.length).toBeGreaterThan(0);

    for (const stage of nonQueued) {
      expect(canDeleteProject(stage)).toBe(false);
    }
  });

  it("allows deletion for remixed projects regardless of stage", () => {
    for (const stage of ProjectStageSchema.options) {
      expect(canDeleteProject(stage, true)).toBe(true);
    }
  });
});

describe("canShareProject", () => {
  it("allows sharing only when stage is ready", () => {
    expect(canShareProject("ready")).toBe(true);
    for (const stage of ProjectStageSchema.options.filter((s) => s !== "ready")) {
      expect(canShareProject(stage)).toBe(false);
    }
  });
});

describe("ProjectDocSchema backwards compatibility", () => {
  it("defaults shareId and remixedFrom to null on legacy project documents", () => {
    const parsed = ProjectDocSchema.parse({
      ownerUid: "user-1",
      repoUrl: "https://github.com/owner/repo",
      owner: "owner",
      repo: "repo",
      title: "repo",
      stage: "ready",
      stageError: null,
      stack: null,
      createdAt: 1000,
      updatedAt: 2000,
      lessonCount: 6,
    });

    expect(parsed.shareId).toBeNull();
    expect(parsed.remixedFrom).toBeNull();
    expect(isRemixedProject(parsed)).toBe(false);
  });

  it("defaults language to English on legacy project documents", () => {
    const parsed = ProjectDocSchema.parse({
      ownerUid: "user-1",
      repoUrl: "https://github.com/owner/repo",
      owner: "owner",
      repo: "repo",
      title: "repo",
      stage: "ready",
      stageError: null,
      stack: null,
      createdAt: 1000,
      updatedAt: 2000,
      lessonCount: 6,
    });

    expect(parsed.language).toBe("en");
  });

  it("accepts Russian project language", () => {
    const parsed = ProjectDocSchema.parse({
      ownerUid: "user-1",
      repoUrl: "https://github.com/owner/repo",
      owner: "owner",
      repo: "repo",
      title: "repo",
      stage: "ready",
      stageError: null,
      stack: null,
      createdAt: 1000,
      updatedAt: 2000,
      lessonCount: 6,
      language: "ru",
    });

    expect(parsed.language).toBe("ru");
  });
});
