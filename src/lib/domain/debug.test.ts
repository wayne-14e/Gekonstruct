import { describe, expect, it } from "vitest";
import {
  evidenceAllowedForSymptom,
  freeDebugSessionsRemaining,
  isLegalOrDocPath,
  prepareCauses,
  rankCauses,
  type LikelyCause,
} from "@/lib/domain/debug";

describe("freeDebugSessionsRemaining", () => {
  it.each([
    { used: 0, remaining: 2 },
    { used: 1, remaining: 1 },
    { used: 2, remaining: 0 },
    { used: 5, remaining: 0 },
  ])("returns $remaining when $used sessions are used", ({ used, remaining }) => {
    expect(freeDebugSessionsRemaining(used)).toBe(remaining);
  });
});

const sampleCauses: LikelyCause[] = [
  {
    cause: "Medium suspect first in model output.",
    evidenceFiles: ["src/lib/auth.ts", "src/app/privacy/page.tsx"],
    confidence: "medium",
  },
  {
    cause: "High suspect second in model output.",
    evidenceFiles: ["src/app/actions/auth.ts"],
    confidence: "high",
  },
  {
    cause: "Low suspect last.",
    evidenceFiles: ["README.md", "middleware.ts"],
    confidence: "low",
  },
];

describe("rankCauses", () => {
  it("orders high before medium before low while keeping ties stable", () => {
    expect(rankCauses(sampleCauses).map((cause) => cause.confidence)).toEqual([
      "high",
      "medium",
      "low",
    ]);
  });
});

describe("legal/docs evidence guard", () => {
  it("recognizes legal and documentation paths", () => {
    expect(isLegalOrDocPath("src/app/privacy/page.tsx")).toBe(true);
    expect(isLegalOrDocPath("src/app/terms/page.tsx")).toBe(true);
    expect(isLegalOrDocPath("docs/setup.md")).toBe(true);
    expect(isLegalOrDocPath("README.md")).toBe(true);
    expect(isLegalOrDocPath("src/lib/auth.ts")).toBe(false);
  });

  it("allows legal/docs evidence only when the symptom names the page", () => {
    expect(evidenceAllowedForSymptom("src/app/privacy/page.tsx", "Login redirect loops")).toBe(
      false,
    );
    expect(
      evidenceAllowedForSymptom(
        "src/app/privacy/page.tsx",
        "The privacy page crashes on load",
      ),
    ).toBe(true);
    expect(evidenceAllowedForSymptom("docs/setup.md", "Setup fails on Vercel")).toBe(
      false,
    );
    expect(evidenceAllowedForSymptom("docs/setup.md", "The docs page is outdated")).toBe(
      true,
    );
  });

  it("ranks suspects and strips legal/docs evidence unless the symptom targets it", () => {
    const prepared = prepareCauses(sampleCauses, "Login redirect loops");
    expect(prepared.map((cause) => cause.confidence)).toEqual(["high", "medium", "low"]);
    expect(prepared[1]?.evidenceFiles).toEqual(["src/lib/auth.ts"]);
    expect(prepared[2]?.evidenceFiles).toEqual(["middleware.ts"]);
  });
});
