import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Lightbulb,
  Sparkles,
} from "lucide-react";
import { GekoAvatar } from "@/components/brand/geko-avatar";
import { SpeechBubble } from "@/components/brand/speech-bubble";
import { XpBadge } from "@/components/app/xp-badge";
import { ExportPdfButton } from "@/components/projects/export-pdf-button";
import { FileChipList, InlineText } from "@/components/projects/guidebook-parts";
import { OverviewTracker } from "@/components/projects/overview-tracker";
import { ArchitectureExplorer } from "@/components/projects/architecture-explorer";
import { OverviewPager } from "@/components/projects/overview-pager";
import { PathwayNav } from "@/components/projects/pathway-nav";
import { RemixedBadge } from "@/components/projects/remixed-badge";
import { RequestFlow } from "@/components/projects/request-flow";
import { StageBadge } from "@/components/projects/stage-badge";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";
import { getUserProfile } from "@/lib/auth/users";
import { emptyProgressDoc } from "@/lib/domain/progress";
import { isRemixedProject } from "@/lib/domain/project";
import { canExportPdf, effectivePlan } from "@/lib/domain/user";
import { getDictionary } from "@/lib/i18n";
import { getLocaleForUser } from "@/lib/i18n/server";
import { intlLocale, type Locale } from "@/lib/i18n/types";
import { getProgress } from "@/lib/lessons";
import { getGuidebook, getProject, type ProjectRecord } from "@/lib/projects";

export const metadata: Metadata = {
  title: "Architecture map",
};

export default async function OverviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/projects/${id}/overview`);
  const [project, profile] = await Promise.all([
    getProject(id, user.uid),
    getUserProfile(user.uid),
  ]);

  if (!project) notFound();

  const lang = await getLocaleForUser(profile?.preferredLanguage);
  const { t, tCount } = getDictionary(lang);

  const [guidebook, progress] = await Promise.all([
    getGuidebook(project.id),
    getProgress(project.id, user.uid),
  ]);
  if (!guidebook) return <MapMissing project={project} lang={lang} />;

  const safeProgress = progress ?? emptyProgressDoc();
  const badgeEarned = safeProgress.badges.includes("map-reader");
  const { summary, architecture, concepts } = guidebook;
  const lessonsReady =
    project.stage === "lessons1" || project.stage === "lessons2" || project.stage === "ready";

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
          <p className="label-mono">{t("overview.eyebrow")}</p>
          <h1 className="mt-2 text-3xl sm:text-4xl">
            {t("overview.title", { name: project.title })}
          </h1>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <StageBadge stage={project.stage} />
            {project.remixedFrom ? (
              <RemixedBadge ownerName={project.remixedFrom.ownerName} />
            ) : null}
            <span className="path-chip">
              {project.owner}/{project.repo}
            </span>
            <span className="font-mono text-[0.6875rem] text-muted-foreground">
              {t("overview.mappedAt", { date: formatDate(guidebook.analyzedAt, lang) })}
            </span>
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          {canExportPdf(effectivePlan(profile)) ? (
            <ExportPdfButton projectId={project.id} kind="overview" />
          ) : null}
          <XpBadge totalXp={profile?.totalXp ?? 0} />
        </div>
      </div>

      <PathwayNav projectId={project.id} active="map" isRemixed={isRemixedProject(project)} className="mt-6" />

      <OverviewTracker
        projectId={project.id}
        initialViewed={safeProgress.overviewSections}
        initialBadgeEarned={badgeEarned}
      />

      <SpeechBubble mood="encouraging" className="mt-6" label="Geko">
        <InlineText text={summary.gekoIntro} />
      </SpeechBubble>

      <OverviewPager
        labels={[
          t("overview.tabWhat"),
          t("overview.tabSkillMap"),
          t("overview.tabRequest"),
          t("overview.tabConcepts"),
        ]}
      >
      <section
        aria-labelledby="summary-heading"
        data-overview-section="summary"
        className="mt-8"
      >
        <div className="flex items-center gap-2">
          <Sparkles className="size-4 text-primary" aria-hidden="true" />
          <h2 id="summary-heading" className="text-xl">
            {t("overview.whatTitle")}
          </h2>
        </div>
        <p className="mt-3 text-lg leading-relaxed text-foreground">
          <InlineText text={summary.whatItDoes} />
        </p>
        <div className="mt-4 rounded-2xl border border-border bg-card p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
          <p className="label-mono">{t("overview.inPlainWords")}</p>
          <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted-foreground">
            <InlineText text={summary.plainSummary} />
          </p>
        </div>
      </section>

      <ArchitectureExplorer guidebook={guidebook} repoUrl={project.repoUrl} />

      <RequestFlow
        projectId={project.id}
        steps={architecture.dataFlow}
        initialUnderstoodSteps={safeProgress.understoodRequestSteps}
      />

      <section
        aria-labelledby="concepts-heading"
        data-overview-section="concepts"
        className="mt-10"
      >
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div className="flex items-center gap-2">
            <Lightbulb className="size-4 text-primary" aria-hidden="true" />
            <h2 id="concepts-heading" className="text-xl">
              {t("overview.conceptsTitle")}
            </h2>
          </div>
          <p className="font-mono text-[0.6875rem] tracking-[0.1em] text-muted-foreground uppercase">
            {tCount("common.termsCount", concepts.length)}
          </p>
        </div>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          {t("overview.conceptsBody")}
        </p>

        <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {concepts.map((concept) => (
            <li
              key={concept.id}
              className="flex flex-col rounded-2xl border border-border bg-card p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
            >
              <p className="label-mono">{t("overview.concept")}</p>
              <h3 className="mt-1.5 text-lg tracking-[-0.02em]">{concept.term}</h3>
              <p className="mt-2 text-sm leading-relaxed text-card-foreground">
                <InlineText text={concept.plainDefinition} />
              </p>
              <div className="mt-3 rounded-xl border-l-2 border-primary/70 bg-[#0e141b] px-3 py-2.5">
                <p className="font-mono text-[0.625rem] tracking-[0.12em] text-muted-foreground uppercase">
                  {t("overview.whyHere")}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-[#a9bccb]">
                  <InlineText text={concept.whyItMatters} />
                </p>
              </div>
              <FileChipList
                files={concept.files}
                repoUrl={project.repoUrl}
                lang={lang}
                className="mt-3"
              />
            </li>
          ))}
        </ul>
      </section>
      </OverviewPager>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
        <div className="flex items-start gap-3">
          <GekoAvatar mood="proud" size="sm" />
          <div>
            <p className="text-sm font-semibold text-foreground">
              {t("overview.readyTitle")}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {lessonsReady
                ? t("overview.readyBodyLessons")
                : t("overview.readyBodyNoLessons")}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {lessonsReady ? (
            <Button asChild size="sm">
              <Link href={`/projects/${project.id}/learn`}>
                {t("overview.startLessons")}
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          ) : null}
          <Button asChild variant="outline" size="sm">
            <Link href={`/projects/${project.id}`}>
              {t("overview.backToProject")}
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

function MapMissing({ project, lang }: { project: ProjectRecord; lang: Locale }) {
  const { t } = getDictionary(lang);
  const failed = project.stage === "failed:architecture";
  const reason = failed
    ? project.stageError ?? t("overview.missingFailedBody")
    : t("overview.missingBody");

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
      <div className="mx-auto max-w-2xl rounded-2xl border border-border bg-card p-6 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] sm:p-10">
        <div className="mx-auto w-fit">
          <GekoAvatar mood="calm" size="lg" />
        </div>
        <h1 className="mt-4 text-2xl">
          {failed ? t("overview.missingFailedTitle") : t("overview.missingTitle")}
        </h1>
        <p
          className={
            failed
              ? "mx-auto mt-3 max-w-md text-sm leading-relaxed text-destructive"
              : "mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted-foreground"
          }
        >
          {reason}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild>
            <Link href={`/projects/${project.id}`}>
              <ArrowLeft aria-hidden="true" />
              {failed ? t("overview.retryMap") : t("overview.backToProject")}
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/projects">{t("common.allProjects")}</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

function formatDate(ms: number, lang: Locale): string {
  return new Intl.DateTimeFormat(intlLocale(lang), {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(ms));
}
