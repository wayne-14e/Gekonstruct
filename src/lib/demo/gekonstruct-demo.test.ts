import { describe, expect, it } from "vitest";
import { isLegalOrDocPath, prepareCauses } from "@/lib/domain/debug";
import {
  collectDemoHighlightedPaths,
  getDemoLocaleBundle,
  getDemoProjectMeta,
  gradeDemoDebugQuiz,
  gradeDemoLessonQuiz,
  toPublicQuiz,
} from "./gekonstruct-demo";

describe("gekonstruct demo dataset", () => {
  it("exposes project metadata for wayne-14e/Gekonstruct", () => {
    const meta = getDemoProjectMeta();
    expect(meta.owner).toBe("wayne-14e");
    expect(meta.repo).toBe("Gekonstruct");
    expect(meta.snapshotFileCount).toBeGreaterThan(10);
  });

  it("provides valid EN and RU bundles with map, lessons, and debug session", () => {
    for (const lang of ["en", "ru"] as const) {
      const bundle = getDemoLocaleBundle(lang);
      expect(bundle.guidebook.architecture.layers.length).toBeGreaterThanOrEqual(3);
      expect(bundle.guidebook.architecture.dataFlow.length).toBeGreaterThanOrEqual(2);
      expect(bundle.lessons.length).toBeGreaterThanOrEqual(3);
      expect(bundle.debugSession.status).toBe("done");
      expect(bundle.debugSession.content?.likelyCauses.length).toBeGreaterThanOrEqual(2);
      expect(collectDemoHighlightedPaths(bundle).length).toBeGreaterThan(0);
    }
  });

  it("ranks demo suspects and hides legal/docs evidence without regenerating the dataset", () => {
    for (const lang of ["en", "ru"] as const) {
      const bundle = getDemoLocaleBundle(lang);
      const causes = prepareCauses(
        bundle.debugSession.content.likelyCauses,
        bundle.debugSession.symptom,
      );
      expect(causes.length).toBeGreaterThanOrEqual(2);

      const rank = { high: 0, medium: 1, low: 2 } as const;
      const ranks = causes.map((cause) => rank[cause.confidence]);
      expect(ranks).toEqual([...ranks].sort((a, b) => a - b));

      const evidence = causes.flatMap((cause) => cause.evidenceFiles);
      expect(evidence.filter(isLegalOrDocPath)).toEqual([]);
      expect(evidence).not.toContain("src/app/privacy/page.tsx");
      expect(collectDemoHighlightedPaths(bundle)).not.toContain(
        "src/app/privacy/page.tsx",
      );
    }
  });

  it("strips answer keys from public quiz questions", () => {
    const lesson = getDemoLocaleBundle("en").lessons[0]!;
    const pub = toPublicQuiz(lesson.quiz);
    expect(pub).toHaveLength(lesson.quiz.length);
    for (const q of pub) {
      expect("correctIndex" in q).toBe(false);
      expect("why" in q).toBe(false);
    }
  });

  it("grades demo lesson and debug quizzes locally", () => {
    const bundle = getDemoLocaleBundle("en");
    const lesson = bundle.lessons[0]!;
    const allRight = lesson.quiz.map((q) => q.correctIndex);
    const allWrong = lesson.quiz.map((q) => (q.correctIndex + 1) % q.options.length);

    const passRes = gradeDemoLessonQuiz(lesson.quiz, allRight, lesson.xp, false);
    expect(passRes.ok && passRes.passed).toBe(true);
    expect(passRes.ok && passRes.xpAwarded).toBe(lesson.xp);

    const failRes = gradeDemoLessonQuiz(lesson.quiz, allWrong, lesson.xp, false);
    expect(failRes.ok && failRes.passed).toBe(false);
    expect(failRes.ok && failRes.xpAwarded).toBe(0);

    const debugQuiz = bundle.debugSession.content!.quiz;
    const debugRight = debugQuiz.map((q) => q.correctIndex);
    const debugPass = gradeDemoDebugQuiz(debugQuiz, debugRight, 30, false);
    expect(debugPass.ok && debugPass.passed).toBe(true);
    expect(debugPass.ok && debugPass.xpAwarded).toBe(30);
  });
});
