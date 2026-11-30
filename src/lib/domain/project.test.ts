import { describe, expect, it } from "vitest";
import { ProjectStageSchema, canDeleteProject, stageLabel } from "@/lib/domain/project";

describe("canDeleteProject", () => {
  it("allows deletion only when stage is created (Queued)", () => {
    expect(stageLabel("created")).toBe("Queued");
    expect(canDeleteProject("created")).toBe(true);
  });

  it("blocks deletion for Ready, in-progress, and failed stages", () => {
    const nonQueued = ProjectStageSchema.options.filter((stage) => stage !== "created");
    expect(nonQueued.length).toBeGreaterThan(0);

    for (const stage of nonQueued) {
      expect(canDeleteProject(stage)).toBe(false);
    }
  });
});
