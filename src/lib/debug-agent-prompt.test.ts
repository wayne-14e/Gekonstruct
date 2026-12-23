import { describe, expect, it } from "vitest";
import { buildDebugAgentPrompt, rankCauses } from "@/lib/debug-agent-prompt";
import type { LikelyCause } from "@/lib/domain/debug";

const causes: LikelyCause[] = [
  {
    cause: "The session cookie is set without httpOnly and is overwritten on redirect.",
    evidenceFiles: ["src/lib/auth/session.ts", "src/app/actions/auth.ts"],
    confidence: "medium",
  },
  {
    cause: "serveSession reads the cookie before the redirect response is committed.",
    evidenceFiles: ["src/lib/auth/session.ts"],
    confidence: "high",
  },
  {
    cause: "A stale middleware matcher drops the cookie on /dashboard.",
    evidenceFiles: ["middleware.ts"],
    confidence: "low",
  },
];

const baseInput = {
  owner: "vibe",
  repo: "my-app",
  repoUrl: "https://github.com/vibe/my-app",
  symptom: "Signing in works but refresh logs me out.",
  likelyCauses: causes,
  fixSteps: ["Read the cookie before responding.", "Set the cookie on the redirect response."],
  dataPath: {
    entry: "User clicks Sign in",
    steps: [
      {
        from: "LoginButton",
        to: "signInAction",
        file: "src/app/actions/auth.ts",
        whatHappens: "The ID token is sent to the server action.",
      },
      {
        from: "signInAction",
        to: "serveSession",
        file: "src/lib/auth/session.ts",
        whatHappens: "The session cookie is minted and attached.",
      },
    ],
    breaksAt: "The cookie is missing on the next request, so /dashboard redirects to /login.",
  },
};

describe("rankCauses", () => {
  it("orders high confidence first and keeps input order within a rank", () => {
    expect(rankCauses(causes).map((cause) => cause.confidence)).toEqual([
      "high",
      "medium",
      "low",
    ]);
  });
});

describe("buildDebugAgentPrompt", () => {
  const prompt = buildDebugAgentPrompt(baseInput);

  it("starts with the real repository and detected symptom", () => {
    expect(prompt).toContain("https://github.com/vibe/my-app (vibe/my-app)");
    expect(prompt).toContain('"Signing in works but refresh logs me out."');
  });

  it("ranks the highest-confidence suspect as Suspect 1", () => {
    const firstSuspect = prompt.indexOf("## Suspect 1 — HIGH confidence");
    const secondSuspect = prompt.indexOf("## Suspect 2 — MEDIUM confidence");

    expect(firstSuspect).toBeGreaterThan(-1);
    expect(secondSuspect).toBeGreaterThan(firstSuspect);
    expect(prompt).toContain("serveSession reads the cookie");
    expect(prompt).toContain("Fix Suspect 1 first.");
  });

  it("keeps legal/docs pages out of the agent hand-off evidence", () => {
    const withLegalPage = buildDebugAgentPrompt({
      ...baseInput,
      likelyCauses: [
        {
          ...causes[1]!,
          evidenceFiles: ["src/lib/auth/session.ts", "src/app/privacy/page.tsx"],
        },
        ...causes.slice(0, 1),
      ],
    });

    expect(withLegalPage).not.toContain("src/app/privacy/page.tsx");
    expect(withLegalPage).toContain("src/lib/auth/session.ts");
  });

  it("lists every evidence file once in the read-first section", () => {
    const section = prompt.slice(prompt.indexOf("# 5. Read these files"));
    const sessionPathMentions = section.split("- `src/lib/auth/session.ts`").length - 1;

    expect(section).toContain("- `src/lib/auth/session.ts`");
    expect(section).toContain("- `src/app/actions/auth.ts`");
    expect(section).toContain("- `middleware.ts`");
    expect(sessionPathMentions).toBe(1);
  });

  it("includes the audited data path with each hop file", () => {
    expect(prompt).toContain("# 3. How the data moves before it breaks");
    expect(prompt).toContain("LoginButton → signInAction (`src/app/actions/auth.ts`)");
    expect(prompt).toContain("Where it breaks: The cookie is missing");
  });

  it("includes the ordered fix plan", () => {
    const plan = prompt.slice(prompt.indexOf("# 4. Fix plan"));
    expect(plan.indexOf("1. Read the cookie before responding.")).toBeLessThan(
      plan.indexOf("2. Set the cookie on the redirect response."),
    );
  });

  it("keeps the agent inside the evidence and asks for verification", () => {
    expect(prompt).toContain("Do not add new dependencies.");
    expect(prompt).toContain("Make the smallest change");
    expect(prompt).toContain("type check, tests, build");
    expect(prompt).toContain("reproduce the original symptom");
  });

  it("omits the data-path section for older sessions without one", () => {
    const legacyPrompt = buildDebugAgentPrompt({ ...baseInput, dataPath: undefined });

    expect(legacyPrompt).not.toContain("# 3. How the data moves");
    expect(legacyPrompt).toContain("# 3. Fix plan (apply in this order)");
    expect(legacyPrompt).toContain("# 4. Read these files before editing");
  });

  it("falls back to investigating the evidence when no fix steps were stored", () => {
    const promptWithoutSteps = buildDebugAgentPrompt({ ...baseInput, fixSteps: [] });

    expect(promptWithoutSteps).toContain(
      "Read the evidence files, follow the trace above, and fix the highest-confidence suspect first.",
    );
  });

  it("adds the detected stack when present", () => {
    const stackPrompt = buildDebugAgentPrompt({
      ...baseInput,
      stack: {
        framework: "Next.js",
        language: "TypeScript",
        uiLib: "Tailwind CSS",
        backend: null,
        db: null,
        auth: null,
        hosting: "Vercel",
      },
    });

    expect(stackPrompt).toContain("Detected stack: TypeScript · Next.js · Tailwind CSS · Vercel");
  });
});
