import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CircleHelp,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { GekoAvatar } from "@/components/brand/geko-avatar";
import { SpeechBubble } from "@/components/brand/speech-bubble";
import { XpBadge } from "@/components/app/xp-badge";
import { ExportPdfButton } from "@/components/projects/export-pdf-button";
import { PathwayNav } from "@/components/projects/pathway-nav";
import { RemixedBadge } from "@/components/projects/remixed-badge";
import { StageBadge } from "@/components/projects/stage-badge";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";
import { getUserProfile } from "@/lib/auth/users";
import { LESSON_LIMITS, type LessonDoc } from "@/lib/domain/lesson";
import { isRemixedProject } from "@/lib/domain/project";
import { countPassedLessons, emptyProgressDoc } from "@/lib/domain/progress";
import { canExportPdf, effectivePlan } from "@/lib/domain/user";
import { getDictionary, type Translate, type TranslateCount } from "@/lib/i18n";
import { getLocaleForUser } from "@/lib/i18n/server";
import { getLessons, getProgress } from "@/lib/lessons";
import { getGuidebook, getProject } from "@/lib/projects";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Foundations",
};

export default async function LearnPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/projects/${id}/learn`);
  const project = await getProject(id, user.uid);
  if (!project) notFound();

  const [lessons, progress, profile, guidebook] = await Promise.all([
    getLessons(project.id),
    getProgress(project.id, user.uid),
    getUserProfile(user.uid),
    getGuidebook(project.id),
  ]);

  const lang = await getLocaleForUser(profile?.preferredLanguage);
  const { t, tCount } = getDictionary(lang);
  const safeProgress = progress ?? emptyProgressDoc();
  const passedCount = countPassedLessons(safeProgress, lessons);
  const allPassed = lessons.length > 0 && passedCount === lessons.length;
  const nextLesson = lessons.find((lesson) => safeProgress.lessons[lesson.id]?.passed !== true);
  const percent = lessons.length > 0 ? Math.round((passedCount / lessons.length) * 100) : 0;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
      <Link
        href={`/projects/${project.id}`}
        className="inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {project.title}
      </Link>

      <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="label-mono">{t("learn.eyebrow")}</p>
          <h1 className="mt-2 text-3xl sm:text-4xl">
            {t("learn.title", { name: project.title })}
          </h1>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <StageBadge stage={project.stage} />
            {project.remixedFrom ? (
              <RemixedBadge ownerName={project.remixedFrom.ownerName} />
            ) : null}
            <span className="path-chip">
              {project.owner}/{project.repo}
            </span>
            {lessons.length > 0 ? (
              <span className="font-mono text-[0.6875rem] text-muted-foreground">
                {t("learn.lessonsOrdered", { count: lessons.length })}
              </span>
            ) : null}
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          {canExportPdf(effectivePlan(profile)) ? (
            <ExportPdfButton projectId={project.id} kind="learn" />
          ) : null}
          <XpBadge totalXp={profile?.totalXp ?? 0} />
        </div>
      </div>

      <PathwayNav projectId={project.id} active="learn" isRemixed={isRemixedProject(project)} className="mt-6" />

      {lessons.length === 0 ? (
        <LessonsMissing
          projectId={project.id}
          stage={project.stage}
          stageError={project.stageError}
          t={t}
        />
      ) : (
        <>
          <SpeechBubble mood="encouraging" className="mt-6" label="Geko">
            {guidebook?.summary.gekoIntro ?? t("learn.gekoFallback")}
          </SpeechBubble>

          <section
            aria-labelledby="progress-heading"
            className="mt-6 rounded-2xl border border-border bg-card p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] sm:p-6"
          >
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="label-mono">{t("learn.progressEyebrow")}</p>
                <h2 id="progress-heading" className="mt-2 text-xl">
                  {t("learn.progressTitle", { passed: passedCount, total: lessons.length })}
                </h2>
              </div>
              <span className="font-mono text-2xl font-semibold text-foreground tabular-nums">
                {percent}%
              </span>
            </div>

            <div
              className="mt-4 h-2 w-full overflow-hidden rounded-full bg-secondary"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={lessons.length}
              aria-valuenow={passedCount}
              aria-label={t("learn.progressTitle", {
                passed: passedCount,
                total: lessons.length,
              })}
            >
              <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${percent}%` }} />
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="size-3.5 text-[#ffc53d]" aria-hidden="true" />
                {t("learn.xpEarned", { xp: safeProgress.xp })}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CircleHelp className="size-3.5" aria-hidden="true" />
                {t("learn.xpRule", {
                  xp: LESSON_LIMITS.xp,
                  bonus: LESSON_LIMITS.pathwayBonus,
                })}
              </span>
            </div>

            {nextLesson ? (
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <Button asChild size="lg">
                  <Link href={`/projects/${project.id}/learn/${nextLesson.id}`}>
                    {passedCount === 0 ? t("learn.startFirst") : t("learn.continue")}
                    <ArrowRight aria-hidden="true" />
                  </Link>
                </Button>
                <p className="text-xs text-muted-foreground">
                  {t("learn.next", { title: nextLesson.title })}
                </p>
              </div>
            ) : null}
          </section>

          {allPassed ? (
            <section className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#584211] bg-[#2b1f06] p-5">
              <div className="flex items-start gap-3">
                <GekoAvatar mood="proud" size="sm" />
                <div>
                  <p className="text-sm font-semibold text-[#ffd57a]">
                    {t("learn.completeTitle")}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-[#e3c98d]">
                    {safeProgress.pathwayBonusAwarded
                      ? t("learn.bonusInXp", { xp: LESSON_LIMITS.pathwayBonus })
                      : t("learn.bonusUnlock", { xp: LESSON_LIMITS.pathwayBonus })}
                  </p>
                </div>
              </div>
              <Button asChild variant="outline">
                <Link href={`/projects/${project.id}/overview`}>
                  {t("learn.reviewMap")}
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            </section>
          ) : null}

          <LessonPart
            title={t("learn.part1Title")}
            description={t("learn.part1Body")}
            lessons={lessons.filter((lesson) => lesson.part === 1)}
            projectId={project.id}
            progress={safeProgress}
            t={t}
            tCount={tCount}
          />
          <LessonPart
            title={t("learn.part2Title")}
            description={t("learn.part2Body")}
            lessons={lessons.filter((lesson) => lesson.part === 2)}
            projectId={project.id}
            progress={safeProgress}
            t={t}
            tCount={tCount}
          />

          <div className="mt-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-5">
            <p className="text-sm leading-relaxed text-muted-foreground">
              {t("learn.mapBridge")}
            </p>
            <Button asChild variant="outline" size="sm">
              <Link href={`/projects/${project.id}/overview`}>
                {t("learn.openMap")}
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function LessonPart({
  title,
  description,
  lessons,
  projectId,
  progress,
  t,
  tCount,
}: {
  title: string;
  description: string;
  lessons: LessonDoc[];
  projectId: string;
  progress: ReturnType<typeof emptyProgressDoc>;
  t: Translate;
  tCount: TranslateCount;
}) {
  if (lessons.length === 0) {
    return (
      <section className="mt-10">
        <h2 className="text-xl">{title}</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{description}</p>
        <div className="mt-4 rounded-xl border border-dashed border-border bg-card/70 p-5 text-sm text-muted-foreground">
          {t("learn.halfMissing")}
        </div>
      </section>
    );
  }

  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-xl">{title}</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        </div>
        <p className="font-mono text-[0.6875rem] tracking-[0.1em] text-muted-foreground uppercase">
          {tCount("common.lessonsCount", lessons.length)}
        </p>
      </div>

      <ol className="mt-4 space-y-3">
        {lessons.map((lesson) => {
          const passed = progress.lessons[lesson.id]?.passed === true;
          return (
            <li key={lesson.id}>
              <Link
                href={`/projects/${projectId}/learn/${lesson.id}`}
                className={cn(
                  "group flex items-start gap-4 rounded-2xl border bg-card p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] transition-colors sm:p-5",
                  passed
                    ? "border-[#1e5033] hover:border-[#2a6a45]"
                    : "border-border hover:border-[#3a4b61]",
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border font-mono text-xs font-semibold tabular-nums",
                    passed
                      ? "border-[#1e5033] bg-[#0e2a1c] text-primary"
                      : "border-border bg-[#0e141b] text-muted-foreground",
                  )}
                >
                  {passed ? <Check className="size-4" aria-label={t("learn.passed")} /> : String(lesson.order).padStart(2, "0")}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-semibold tracking-[-0.01em] text-foreground">
                      {lesson.title}
                    </span>
                    {passed ? (
                      <span className="inline-flex h-5 items-center rounded border border-[#1e5033] bg-[#0e2a1c] px-1.5 font-mono text-[0.625rem] tracking-[0.06em] text-[#8ce85f] uppercase">
                        Passed
                      </span>
                    ) : (
                      <span className="inline-flex h-5 items-center rounded border border-[#584211] bg-[#2b1f06] px-1.5 font-mono text-[0.625rem] tracking-[0.06em] text-[#ffc53d] uppercase">
                        +{lesson.xp} XP
                      </span>
                    )}
                  </span>
                  <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">
                    {lesson.goal}
                  </span>
                </span>
                <ArrowRight
                  className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                  aria-hidden="true"
                />
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function LessonsMissing({
  projectId,
  stage,
  stageError,
  t,
}: {
  projectId: string;
  stage: string;
  stageError: string | null;
  t: Translate;
}) {
  const failed = stage === "failed:lessons1" || stage === "failed:lessons2";

  return (
    <div className="mt-8 rounded-2xl border border-border bg-card p-6 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] sm:p-10">
      <div className="mx-auto w-fit">
        <GekoAvatar mood={failed ? "calm" : "encouraging"} size="lg" />
      </div>
      <h2 className="mt-4 text-2xl">
        {failed ? t("learn.missingFailedTitle") : t("learn.missingTitle")}
      </h2>
      <p
        className={cn(
          "mx-auto mt-3 max-w-md text-sm leading-relaxed",
          failed ? "text-destructive" : "text-muted-foreground",
        )}
      >
        {failed
          ? (stageError ?? t("learn.missingFailedBody"))
          : stage === "ready"
            ? t("learn.missingReadyBody")
            : t("learn.missingNotReadyBody")}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button asChild>
          <Link href={`/projects/${projectId}`}>
            <RotateCcw aria-hidden="true" />
            {failed ? t("learn.retryLessons") : t("learn.openProject")}
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/projects">
            <BookOpen aria-hidden="true" />
            {t("common.allProjects")}
          </Link>
        </Button>
      </div>
    </div>
  );
}
