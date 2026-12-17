"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Award, Check, RotateCcw, X } from "lucide-react";
import { toast } from "sonner";
import { SpeechBubble } from "@/components/brand/speech-bubble";
import { Button } from "@/components/ui/button";
import { completeDebugSession, type CompleteDebugSessionResult } from "@/app/actions/debug";
import type { PublicQuizQuestion } from "@/lib/domain/lesson";
import { useTranslation } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/**
 * Client quiz for debug sessions (BLUEPRINT §8, §9).
 * Sends answers to server action `completeDebugSession` for validation.
 * Answers are never visible in the client DOM before submission.
 */
export function DebugQuiz({
  projectId,
  sessionId,
  quiz,
  xp,
  alreadyCompleted,
  onSubmit,
  skipRefresh = false,
}: {
  projectId: string;
  sessionId: string;
  quiz: PublicQuizQuestion[];
  xp: number;
  alreadyCompleted: boolean;
  onSubmit?: (answers: number[]) => Promise<CompleteDebugSessionResult>;
  skipRefresh?: boolean;
}) {
  const router = useRouter();
  const { t, tCount } = useTranslation();
  const [answers, setAnswers] = useState<Array<number | null>>(() => quiz.map(() => null));
  const [result, setResult] = useState<CompleteDebugSessionResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const answeredAll = answers.every((answer) => answer !== null);
  const locked = submitting || result?.ok === true;

  function choose(questionIndex: number, optionIndex: number) {
    if (locked) return;
    setAnswers((current) =>
      current.map((value, index) => (index === questionIndex ? optionIndex : value)),
    );
    setError(null);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked) return;
    if (!answeredAll) {
      setError(t("debugQuiz.answerAll"));
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const payload = onSubmit
        ? await onSubmit(answers as number[])
        : await completeDebugSession({
            projectId,
            sessionId,
            answers: answers as number[],
          });
      setResult(payload);

      if (!payload.ok) {
        setError(payload.error);
        return;
      }

      if (payload.passed) {
        if (payload.xpAwarded > 0) {
          toast.success(t("debugQuiz.toastXp", { xp: payload.xpAwarded }));
        } else if (payload.alreadyCompleted) {
          toast.success(t("debugQuiz.toastAlready"));
        } else {
          toast.success(t("debugQuiz.toastPassed"));
        }

        if (payload.badgeAwarded) {
          toast.success(t("debugQuiz.toastBadge"), {
            description: t("debugQuiz.toastBadgeBody"),
          });
        }
      } else {
        toast.error(t("debugQuiz.toastFail"));
      }
      if (!skipRefresh) {
        router.refresh();
      }
    } catch {
      setError(t("debugQuiz.submitError"));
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
    <section aria-labelledby="debug-quiz-heading" className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="label-mono">{t("debugQuiz.eyebrow")}</p>
          <h2 id="debug-quiz-heading" className="mt-2 text-xl">
            {t("debugQuiz.title", {
              count: tCount("common.questionsCount", quiz.length),
            })}
          </h2>
        </div>
        <span className="rounded-md border border-[#584211] bg-[#2b1f06] px-2 py-1 font-mono text-[0.6875rem] tracking-[0.06em] text-[#ffc53d] uppercase">
          {t("debugQuiz.xp", { xp })}
        </span>
      </div>

      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        {alreadyCompleted ? t("debugQuiz.already") : t("debugQuiz.instructions")}
      </p>

      <form onSubmit={submit} className="mt-6 space-y-6">
        {quiz.map((item, questionIndex) => {
          const selectedOption = answers[questionIndex];
          const isCorrectAnswer = outcome?.correct[questionIndex];
          const correctOptionIndex = outcome?.correctIndexes[questionIndex];

          return (
            <fieldset
              key={item.question}
              disabled={locked}
              className="rounded-2xl border border-border bg-card p-5 transition-colors sm:p-6"
            >
              <legend className="sr-only">
                {t("debugQuiz.question", { number: questionIndex + 1 })}
              </legend>
              <div className="flex items-start justify-between gap-3">
                <p className="label-mono text-muted-foreground">
                  {t("debugQuiz.question", { number: questionIndex + 1 })}
                </p>
                {outcome ? (
                  isCorrectAnswer ? (
                    <span className="inline-flex items-center gap-1 rounded-md border border-[#1e5033] bg-[#0e2a1c] px-2 py-0.5 font-mono text-[0.6875rem] text-primary">
                      <Check className="size-3" aria-hidden="true" />
                      {t("debugQuiz.correct")}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-md border border-[#5a1c1c] bg-[#2c0f0f] px-2 py-0.5 font-mono text-[0.6875rem] text-[#ff7a70]">
                      <X className="size-3" aria-hidden="true" />
                      {t("debugQuiz.incorrect")}
                    </span>
                  )
                ) : null}
              </div>

              <p className="mt-2 text-base font-medium text-foreground">{item.question}</p>

              <div className="mt-4 space-y-2">
                {item.options.map((option, optionIndex) => {
                  const isSelected = selectedOption === optionIndex;
                  const showAsCorrect = outcome && optionIndex === correctOptionIndex;
                  const showAsIncorrect = outcome && isSelected && !isCorrectAnswer;

                  return (
                    <button
                      type="button"
                      key={option}
                      onClick={() => choose(questionIndex, optionIndex)}
                      disabled={locked}
                      aria-pressed={isSelected}
                      className={cn(
                        "flex w-full items-start gap-3 rounded-xl border p-3.5 text-left text-sm transition-all",
                        isSelected
                          ? "border-primary bg-[#0e2a1c] text-foreground ring-1 ring-primary/40"
                          : "border-border bg-[#0e141b] text-muted-foreground hover:border-input hover:text-foreground",
                        showAsCorrect &&
                          "border-primary bg-[#0e2a1c] text-foreground ring-1 ring-primary",
                        showAsIncorrect && "border-[#ff7a70] bg-[#2c0f0f] text-[#ffb0a8]",
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border-2",
                          isSelected
                            ? "border-primary bg-[#0e2a1c]"
                            : "border-[#3a4b61] bg-card",
                          showAsCorrect && "border-primary bg-[#0e2a1c]",
                          showAsIncorrect && "border-[#ff7a70] bg-[#2c0f0f]",
                        )}
                        aria-hidden="true"
                      >
                        {isSelected || showAsCorrect ? (
                          <span
                            className={cn(
                              "size-1.5 rounded-full",
                              showAsIncorrect ? "bg-[#ff7a70]" : "bg-primary",
                            )}
                          />
                        ) : null}
                      </span>
                      <span className="flex-1 leading-relaxed">{option}</span>
                    </button>
                  );
                })}
              </div>

              {outcome ? (
                <div className="mt-4 rounded-xl border border-border/80 bg-[#0e141b] p-3 text-xs leading-relaxed text-muted-foreground">
                  <span className="font-semibold text-foreground">{t("debugQuiz.why")}</span>
                  {outcome.why[questionIndex]}
                </div>
              ) : null}
            </fieldset>
          );
        })}

        {error ? (
          <div className="flex items-center gap-2 rounded-xl border border-[#5a1c1c] bg-[#2c0f0f] p-3 text-sm text-[#ff7a70]">
            <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
            <p>{error}</p>
          </div>
        ) : null}

        {outcome ? (
          <div className="space-y-4 pt-2">
            <SpeechBubble mood={passed ? "proud" : "encouraging"}>
              <p>{outcome.gekoLine}</p>
            </SpeechBubble>

            {outcome.badgeAwarded ? (
              <div className="flex items-center gap-3 rounded-2xl border border-[#584211] bg-[#2b1f06] p-4 text-[#ffd57a]">
                <Award className="size-6 text-[#ffc53d]" aria-hidden="true" />
                <div>
                  <p className="font-semibold">{t("debugQuiz.badgeTitle")}</p>
                  <p className="text-xs text-[#e8c060]">{t("debugQuiz.badgeBody")}</p>
                </div>
              </div>
            ) : null}

            {!passed ? (
              <Button type="button" onClick={retry} variant="outline" className="gap-2">
                <RotateCcw className="size-4" aria-hidden="true" />
                {t("debugQuiz.tryAgain")}
              </Button>
            ) : null}
          </div>
        ) : (
          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={!answeredAll || submitting} size="lg">
              {submitting ? t("debugQuiz.checking") : t("debugQuiz.submit")}
            </Button>
          </div>
        )}
      </form>
    </section>
  );
}
