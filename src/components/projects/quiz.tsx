"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowRight, Check, RotateCcw, X } from "lucide-react";
import { toast } from "sonner";
import { SpeechBubble } from "@/components/brand/speech-bubble";
import { Button } from "@/components/ui/button";
import { completeLesson, type CompleteLessonResult } from "@/app/actions/lessons";
import type { PublicQuizQuestion } from "@/lib/domain/lesson";
import { useTranslation } from "@/lib/i18n/client";
import { intlLocale } from "@/lib/i18n/types";
import { cn } from "@/lib/utils";

/**
 * Client quiz (BLUEPRINT §9). It only receives questions and options — never the correct
 * indexes. The server action re-grades the answers against the stored lesson.
 */
export function Quiz({
  projectId,
  lessonId,
  quiz,
  xp,
  alreadyPassed,
  nextLesson,
  onSubmit,
  skipRefresh = false,
}: {
  projectId: string;
  lessonId: string;
  quiz: PublicQuizQuestion[];
  xp: number;
  alreadyPassed: boolean;
  nextLesson: { id: string; title: string } | null;
  onSubmit?: (answers: number[]) => Promise<CompleteLessonResult>;
  skipRefresh?: boolean;
}) {
  const router = useRouter();
  const { lang, t, tCount } = useTranslation();
  const [answers, setAnswers] = useState<Array<number | null>>(() => quiz.map(() => null));
  const [result, setResult] = useState<CompleteLessonResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const answeredAll = answers.every((answer) => answer !== null);
  const locked = submitting || result?.ok === true;

  function choose(questionIndex: number, optionIndex: number) {
    if (locked) return;
    setAnswers((current) => current.map((value, index) => (index === questionIndex ? optionIndex : value)));
    setError(null);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked) return;
    if (!answeredAll) {
      setError(t("quiz.answerAll"));
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const payload = onSubmit
        ? await onSubmit(answers as number[])
        : await completeLesson({
            projectId,
            lessonId,
            answers: answers as number[],
          });
      setResult(payload);

      if (!payload.ok) {
        setError(payload.error);
        return;
      }

      if (payload.passed) {
        if (payload.xpAwarded > 0) {
          toast.success(t("quiz.toastXp", { xp: payload.xpAwarded }));
        } else if (payload.alreadyPassed) {
          toast.success(t("quiz.toastAlready"));
        } else {
          toast.success(t("quiz.toastPassed"));
        }
        if (payload.pathwayComplete && payload.bonusXp > 0) {
          toast.success(t("quiz.toastPathway", { xp: payload.bonusXp }));
        }
        if (payload.badgeAwarded) {
          toast.success(t("quiz.toastBadge"), {
            description: t("quiz.toastBadgeBody"),
          });
        }
      } else {
        toast.error(t("quiz.toastFail"));
      }
      if (!skipRefresh) {
        router.refresh();
      }
    } catch {
      setError(t("quiz.submitError"));
    } finally {
      setSubmitting(false);
    }
  }

  function retry() {
    setResult(null);
    setAnswers(quiz.map(() => null));
    setError(null);
  }

  const passed = result?.ok === true && result.passed;
  const outcome = result?.ok === true ? result : null;

  return (
    <section aria-labelledby="quiz-heading" className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="label-mono">{t("quiz.eyebrow")}</p>
          <h2 id="quiz-heading" className="mt-2 text-xl">
            {t("quiz.title", { count: tCount("common.questionsCount", quiz.length) })}
          </h2>
        </div>
        <span className="rounded-md border border-[#584211] bg-[#2b1f06] px-2 py-1 font-mono text-[0.6875rem] tracking-[0.06em] text-[#ffc53d] uppercase">
          {t("quiz.xpFirstPass", { xp })}
        </span>
      </div>

      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        {alreadyPassed ? t("quiz.alreadyPassed") : t("quiz.instructions")}
      </p>

      <form onSubmit={submit} className="mt-5 space-y-4">
        {quiz.map((question, questionIndex) => {
          const review = outcome && outcome.correct[questionIndex] !== undefined ? outcome : null;
          return (
            <fieldset
              key={`${question.question}-${questionIndex}`}
              className="min-w-0 rounded-2xl border border-border bg-card p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
            >
              <legend className="sr-only">
                {t("quiz.question", { number: questionIndex + 1 })}
              </legend>
              <p className="max-w-full text-sm font-semibold leading-relaxed text-foreground [overflow-wrap:anywhere]">
                {questionIndex + 1}. {question.question}
              </p>
              <div className="mt-4 space-y-2">
                {question.options.map((option, optionIndex) => {
                  const selected = answers[questionIndex] === optionIndex;
                  const isCorrect = review?.correctIndexes[questionIndex] === optionIndex;
                  const isChosenWrong = review?.correct[questionIndex] === false && selected;
                  return (
                    <label
                      key={`${option}-${optionIndex}`}
                      className={cn(
                        "flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 text-sm leading-relaxed transition-colors",
                        selected
                          ? "border-primary/60 bg-[#0e2a1c] text-foreground"
                          : "border-border bg-[#0e141b] text-card-foreground hover:border-[#3a4b61]",
                        isCorrect && "border-primary/70 bg-[#0e2a1c]",
                        isChosenWrong && "border-destructive/50 bg-destructive/10",
                        locked && "cursor-default",
                      )}
                    >
                      <input
                        type="radio"
                        name={`question-${questionIndex}`}
                        value={optionIndex}
                        checked={selected}
                        onChange={() => choose(questionIndex, optionIndex)}
                        disabled={locked}
                        className="mt-1 size-4 shrink-0 accent-[var(--primary)]"
                      />
                      <span className="min-w-0 flex-1">{option}</span>
                      {isCorrect ? (
                        <Check
                          className="mt-0.5 size-4 shrink-0 text-primary"
                          aria-label={t("quiz.correctAnswer")}
                        />
                      ) : isChosenWrong ? (
                        <X
                          className="mt-0.5 size-4 shrink-0 text-destructive"
                          aria-label={t("quiz.yourAnswer")}
                        />
                      ) : null}
                    </label>
                  );
                })}
              </div>
              {review ? (
                <p className="mt-3 rounded-lg border-l-2 border-primary/70 bg-[#0e141b] px-3 py-2 text-sm leading-relaxed text-[#a9bccb]">
                  <span className="font-mono text-[0.625rem] tracking-[0.12em] text-muted-foreground uppercase">
                    {t("quiz.why")}
                  </span>
                  <span className="mt-1 block">{review.why[questionIndex]}</span>
                </p>
              ) : null}
            </fieldset>
          );
        })}

        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p className="leading-relaxed">{error}</p>
          </div>
        ) : null}

        {outcome ? (
          <div aria-live="polite" className="rounded-2xl border border-border bg-card p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="label-mono">{t("quiz.result")}</p>
                <p className="mt-1 text-lg font-semibold text-foreground">
                  {t("quiz.score", {
                    correct: outcome.correctCount,
                    total: outcome.total,
                    percent: Math.round(outcome.score * 100),
                  })}
                </p>
              </div>
              <span
                className={cn(
                  "inline-flex h-7 items-center rounded-md border px-2 font-mono text-[0.6875rem] font-medium tracking-[0.06em] uppercase",
                  outcome.passed
                    ? "border-[#1e5033] bg-[#0e2a1c] text-[#8ce85f]"
                    : "border-destructive/30 bg-destructive/12 text-destructive",
                )}
              >
                {outcome.passed ? t("quiz.passed") : t("quiz.notYet")}
              </span>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
              <span>
                {outcome.xpAwarded > 0
                  ? t("quiz.xpSaved", { xp: outcome.xpAwarded })
                  : t("quiz.noXp")}
              </span>
              {outcome.bonusXp > 0 ? (
                <span>{t("quiz.pathwayBonus", { xp: outcome.bonusXp })}</span>
              ) : null}
              <span className="font-mono text-xs">
                {t("quiz.totalXp", {
                  xp: outcome.totalXp.toLocaleString(intlLocale(lang)),
                })}
              </span>
            </div>

            <SpeechBubble mood={outcome.passed ? "proud" : "encouraging"} className="mt-4" label="Geko">
              {outcome.gekoLine}
            </SpeechBubble>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              {outcome.passed ? (
                nextLesson ? (
                  <Button asChild>
                    <Link href={`/projects/${projectId}/learn/${nextLesson.id}`}>
                      {t("quiz.nextLesson", { title: nextLesson.title })}
                      <ArrowRight aria-hidden="true" />
                    </Link>
                  </Button>
                ) : (
                  <Button asChild>
                    <Link href={`/projects/${projectId}/learn`}>
                      {t("quiz.backToLessons")}
                      <ArrowRight aria-hidden="true" />
                    </Link>
                  </Button>
                )
              ) : (
                <Button type="button" onClick={retry}>
                  <RotateCcw aria-hidden="true" />
                  {t("quiz.tryAgain")}
                </Button>
              )}
              {outcome.passed ? (
                <Button type="button" variant="outline" onClick={retry}>
                  {t("quiz.retryReview")}
                </Button>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" size="lg" disabled={submitting}>
              {submitting
                ? t("quiz.checking")
                : passed
                  ? t("quiz.passed")
                  : t("quiz.submit")}
            </Button>
            <p className="font-mono text-[0.6875rem] tracking-[0.08em] text-muted-foreground uppercase">
              {t("quiz.footnote", {
                count: tCount("common.questionsCount", quiz.length),
              })}
            </p>
          </div>
        )}
      </form>
    </section>
  );
}
