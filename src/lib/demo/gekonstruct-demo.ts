import { codeToHtml, type BundledLanguage } from "shiki";
import type { CompleteDebugSessionResult } from "@/app/actions/debug";
import type { CompleteLessonResult } from "@/app/actions/lessons";
import { languageForPath } from "@/lib/code-language";
import type { GuidebookDoc } from "@/lib/domain/architecture";
import { prepareCauses, type DebugSessionContent } from "@/lib/domain/debug";
import { LESSON_LIMITS, type LessonDoc, type PublicQuizQuestion } from "@/lib/domain/lesson";
import type { Stack } from "@/lib/domain/project";
import type { Locale } from "@/lib/i18n/types";
import { gekoLineForScore, gradeQuiz } from "@/lib/quiz";
import rawDemo from "./gekonstruct-demo.json";

const THEME = "github-dark-default";
const MAX_DISPLAY_CHARS = 6_000;

export type HighlightedDemoFile = {
  path: string;
  language: string;
  html: string;
};

export type DemoDebugSession = {
  id: string;
  projectId: string;
  symptom: string;
  status: "done";
  matchedFiles: string[];
  content: DebugSessionContent;
  error: null;
  model: string;
  promptVersion: string;
  createdAt: number;
};

export type DemoLocaleBundle = {
  guidebook: GuidebookDoc;
  lessons: LessonDoc[];
  debugSession: DemoDebugSession;
};

export type DemoProjectMeta = {
  id: string;
  owner: string;
  repo: string;
  title: string;
  repoUrl: string;
  stack: Stack | null;
  snapshotFileCount: number;
  snapshotTotalChars: number;
};

type RawDemoDataset = {
  project: DemoProjectMeta;
  files: Record<string, string>;
  locales: Record<Locale, DemoLocaleBundle>;
};

const demoDataset = rawDemo as unknown as RawDemoDataset;

export function getDemoProjectMeta(): DemoProjectMeta {
  return demoDataset.project;
}

export function getDemoLocaleBundle(lang: Locale): DemoLocaleBundle {
  return demoDataset.locales[lang] ?? demoDataset.locales.en;
}

export function toPublicQuiz(quiz: LessonDoc["quiz"]): PublicQuizQuestion[] {
  return quiz.map(({ question, options }) => ({ question, options }));
}

/**
 * Server-side Shiki highlighting for all snapshot files referenced in the demo bundle.
 * Keeps `shiki` out of the client bundle while letting demo tabs switch files instantly.
 */
export async function highlightDemoFiles(paths: string[]): Promise<Record<string, HighlightedDemoFile>> {
  const uniquePaths = Array.from(new Set(paths)).filter((p) => p in demoDataset.files);
  const entries = await Promise.all(
    uniquePaths.map(async (filePath) => {
      const content = demoDataset.files[filePath] ?? "";
      const clipped =
        content.length > MAX_DISPLAY_CHARS
          ? `${content.slice(0, MAX_DISPLAY_CHARS)}\n\n// ... [truncated for this demo — open the file on GitHub for the rest] ...`
          : content;
      const language = languageForPath(filePath);
      let html: string;
      try {
        html = await codeToHtml(clipped, {
          lang: language as BundledLanguage,
          theme: THEME,
        });
      } catch {
        html = await codeToHtml(clipped, { lang: "text", theme: THEME });
      }
      return [filePath, { path: filePath, language, html }] as const;
    }),
  );
  return Object.fromEntries(entries);
}

/** Collect all file paths referenced by lessons and debug evidence for a locale. */
export function collectDemoHighlightedPaths(bundle: DemoLocaleBundle): string[] {
  const paths: string[] = [];
  for (const lesson of bundle.lessons) {
    for (const ref of lesson.codeRefs) paths.push(ref.file);
  }
  if (bundle.debugSession.content) {
    const causes = prepareCauses(
      bundle.debugSession.content.likelyCauses,
      bundle.debugSession.symptom,
    );
    for (const cause of causes) {
      for (const file of cause.evidenceFiles) paths.push(file);
    }
  }
  return paths;
}

/** Client-safe pure grader for demo Foundations quizzes (mirrors completeLesson without Firestore). */
export function gradeDemoLessonQuiz(
  quiz: LessonDoc["quiz"],
  answers: number[],
  xp: number,
  alreadyPassed: boolean,
): CompleteLessonResult {
  const grade = gradeQuiz(quiz, answers);
  const xpAwarded = grade.passed && !alreadyPassed ? xp : 0;
  return {
    ok: true,
    passed: grade.passed,
    alreadyPassed,
    score: grade.score,
    correctCount: grade.correctCount,
    total: grade.total,
    correct: grade.correct,
    correctIndexes: quiz.map((q) => q.correctIndex),
    why: quiz.map((q) => q.why),
    xpAwarded,
    bonusXp: 0,
    pathwayComplete: false,
    badgeAwarded: false,
    totalXp: xpAwarded,
    gekoLine: gekoLineForScore(grade.score),
  };
}

/** Client-safe pure grader for demo Debug & Learn quizzes (mirrors completeDebugSession without Firestore). */
export function gradeDemoDebugQuiz(
  quiz: LessonDoc["quiz"],
  answers: number[],
  xp: number,
  alreadyCompleted: boolean,
): CompleteDebugSessionResult {
  const grade = gradeQuiz(quiz, answers);
  const xpAwarded = grade.passed && !alreadyCompleted ? xp : 0;
  return {
    ok: true,
    passed: grade.passed,
    alreadyCompleted,
    score: grade.score,
    correctCount: grade.correctCount,
    total: grade.total,
    correct: grade.correct,
    correctIndexes: quiz.map((q) => q.correctIndex),
    why: quiz.map((q) => q.why),
    xpAwarded,
    badgeAwarded: false,
    totalXp: xpAwarded,
    gekoLine:
      grade.passed && grade.score >= LESSON_LIMITS.passThreshold
        ? gekoLineForScore(grade.score)
        : gekoLineForScore(0),
  };
}
