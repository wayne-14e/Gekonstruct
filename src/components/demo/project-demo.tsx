"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  Bug,
  ExternalLink,
  Network,
  Wrench,
} from "lucide-react";
import { SpeechBubble } from "@/components/brand/speech-bubble";
import { ArchitectureExplorer } from "@/components/projects/architecture-explorer";
import { DebugDataPath } from "@/components/projects/debug-data-path";
import { DebugDetective } from "@/components/projects/debug-detective";
import { DebugQuiz } from "@/components/projects/debug-quiz";
import { fileUrl, InlineText } from "@/components/projects/guidebook-parts";
import { LessonMarkdown } from "@/components/projects/lesson-markdown";
import { Quiz } from "@/components/projects/quiz";
import { RequestFlow } from "@/components/projects/request-flow";
import { Button } from "@/components/ui/button";
import {
  gradeDemoDebugQuiz,
  gradeDemoLessonQuiz,
  toPublicQuiz,
  type DemoLocaleBundle,
  type DemoProjectMeta,
  type HighlightedDemoFile,
} from "@/lib/demo/gekonstruct-demo";
import { prepareCauses } from "@/lib/domain/debug";
import { useTranslation } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

type DemoTab = "map" | "learn" | "debug";
type MapSection = "skillMap" | "what" | "request" | "concepts";

const TAB_TONE: Record<DemoTab, string> = {
  map: "border-[#155149] bg-[#0b2b2b] text-[#7ce7d8]",
  learn: "border-[#1e5033] bg-[#0e2a1c] text-[#8ce85f]",
  debug: "border-[#584211] bg-[#2b1f06] text-[#ffd57a]",
};

function DemoCodeCard({
  file,
  repoUrl,
  note,
  open = false,
}: {
  file: HighlightedDemoFile;
  repoUrl: string;
  note?: string;
  open?: boolean;
}) {
  const { t } = useTranslation();

  return (
    <details
      open={open}
      className="group overflow-hidden rounded-xl border border-border bg-[#0e141b]"
    >
      <summary className="flex cursor-pointer list-none items-start gap-3 px-4 py-3 outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
        <span className="path-chip mt-0.5 min-w-0 truncate">{file.path}</span>
        {note ? (
          <span className="min-w-0 flex-1 text-xs leading-relaxed text-muted-foreground">
            {note}
          </span>
        ) : (
          <span className="flex-1" />
        )}
        <span className="mt-1 shrink-0 font-mono text-[0.625rem] tracking-[0.08em] text-muted-foreground uppercase">
          {t("code.label")}
        </span>
      </summary>
      <div className="border-t border-border/70">
        <div className="flex items-center justify-between gap-3 px-4 py-2">
          <span className="font-mono text-[0.625rem] tracking-[0.08em] text-muted-foreground uppercase">
            {file.language}
          </span>
          <a
            href={fileUrl(repoUrl, file.path)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-md text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            {t("code.openGithub")}
            <ExternalLink className="size-3" aria-hidden="true" />
          </a>
        </div>
        <div
          className="max-h-[24rem] overflow-auto text-[0.8125rem] [&_pre]:m-0 [&_pre]:min-w-full [&_pre]:p-4"
          dangerouslySetInnerHTML={{ __html: file.html }}
        />
      </div>
    </details>
  );
}

export function ProjectDemo({
  project,
  bundle,
  highlightedFiles,
  compact = false,
}: {
  project: DemoProjectMeta;
  bundle: DemoLocaleBundle;
  highlightedFiles: Record<string, HighlightedDemoFile>;
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const windowTopRef = useRef<HTMLDivElement>(null);

  const [activeTab, setActiveTab] = useState<DemoTab>("map");
  const [mapSection, setMapSection] = useState<MapSection>("what");
  const [selectedLessonIndex, setSelectedLessonIndex] = useState(0);
  const [passedLessonIds, setPassedLessonIds] = useState<Record<string, boolean>>({});
  const [understoodSteps, setUnderstoodSteps] = useState<number[]>([]);
  const [debugCompleted, setDebugCompleted] = useState(false);

  const lessons = bundle.lessons;
  const activeLesson = lessons[selectedLessonIndex] ?? lessons[0];
  const debugContent = bundle.debugSession.content;
  const debugCauses = debugContent
    ? prepareCauses(debugContent.likelyCauses, bundle.debugSession.symptom)
    : [];

  const tabs: Array<{ id: DemoTab; label: string; icon: typeof Network }> = [
    { id: "map", label: t("demo.tab.map"), icon: Network },
    { id: "learn", label: t("demo.tab.learn"), icon: BookOpenCheck },
    { id: "debug", label: t("demo.tab.debug"), icon: Bug },
  ];

  const mapSections: Array<{ id: MapSection; label: string }> = [
    { id: "what", label: t("overview.tabWhat") },
    { id: "skillMap", label: t("overview.tabSkillMap") },
    { id: "request", label: t("overview.tabRequest") },
    { id: "concepts", label: t("overview.tabConcepts") },
  ];

  const mapSectionIndex = mapSections.findIndex((s) => s.id === mapSection);

  function scrollContentToTop() {
    if (compact && scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    windowTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function switchTab(nextTab: DemoTab) {
    setActiveTab(nextTab);
    scrollContentToTop();
  }

  function selectMapSection(nextSection: MapSection) {
    setMapSection(nextSection);
    scrollContentToTop();
  }

  function selectLesson(nextIndex: number) {
    const clamped = Math.max(0, Math.min(lessons.length - 1, nextIndex));
    setSelectedLessonIndex(clamped);
    scrollContentToTop();
  }

  return (
    <div
      ref={windowTopRef}
      className={cn(
        "scroll-mt-20",
        compact && "mx-auto w-full max-w-6xl",
        compact && "animate-rise relative [animation-delay:150ms]",
      )}
    >
      <div className="overflow-hidden rounded-2xl border border-border bg-[#0c1219] shadow-[0_40px_90px_-50px_rgba(0,0,0,1)]">
        {/* Window chrome */}
        <div className="flex flex-wrap items-center gap-2 border-b border-border bg-[#101821] px-4 py-3">
          <span className="flex gap-1.5" aria-hidden="true">
            <span className="size-3 rounded-full border border-black/20 bg-[#ff5f57]" />
            <span className="size-3 rounded-full border border-black/20 bg-[#febc2e]" />
            <span className="size-3 rounded-full border border-black/20 bg-[#28c840]" />
          </span>
          <a
            href={project.repoUrl}
            target="_blank"
            rel="noreferrer"
            className="path-chip inline-flex items-center gap-1 hover:border-input"
          >
            {project.title}
            <ExternalLink className="size-3 opacity-70" aria-hidden="true" />
          </a>

          <div className="ml-auto flex items-center gap-2">
            <span className="hidden rounded-md border border-[#1e5033] bg-[#0e2a1c] px-2 py-0.5 font-mono text-[0.625rem] tracking-[0.06em] text-[#8ce85f] uppercase sm:inline-flex">
              {t("demo.badge")}
            </span>
          </div>
        </div>

        {/* Pathway tabs */}
        <div
          role="tablist"
          aria-label={t("demo.eyebrow")}
          className="flex flex-wrap items-center gap-2 border-b border-border bg-[#0e141b] px-4 py-3 sm:px-6"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => switchTab(tab.id)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors sm:text-sm",
                  selected
                    ? TAB_TONE[tab.id]
                    : "border-border bg-card text-muted-foreground hover:border-input hover:text-foreground",
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Scrollable / paged content */}
        <div
          ref={scrollContainerRef}
          className={cn(
            "p-4 sm:p-6",
            compact && "max-h-[600px] overflow-y-auto lg:h-[600px]",
          )}
        >
          {activeTab === "map" ? (
            <div className="space-y-5">
              {/* Sub-section switcher for instant 1-click navigation */}
              <div className="flex flex-wrap items-center gap-2">
                {mapSections.map((section, index) => {
                  const active = mapSection === section.id;
                  return (
                    <button
                      key={section.id}
                      type="button"
                      onClick={() => selectMapSection(section.id)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm",
                        active
                          ? "border-[#155149] bg-[#0b2b2b] text-[#7ce7d8]"
                          : "border-border bg-card text-muted-foreground hover:border-input hover:text-foreground",
                      )}
                    >
                      <span className="font-mono text-[0.6875rem] opacity-75">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      {section.label}
                    </button>
                  );
                })}
              </div>

              {mapSection === "skillMap" ? (
                <div className="[&>section]:mt-0">
                  <ArchitectureExplorer guidebook={bundle.guidebook} repoUrl={project.repoUrl} />
                </div>
              ) : null}

              {mapSection === "request" ? (
                <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
                  <RequestFlow
                    projectId={project.id}
                    steps={bundle.guidebook.architecture.dataFlow}
                    initialUnderstoodSteps={understoodSteps}
                    onMarkUnderstood={async (stepIndex) => {
                      const next = Array.from(new Set([...understoodSteps, stepIndex])).sort(
                        (a, b) => a - b,
                      );
                      setUnderstoodSteps(next);
                      return next;
                    }}
                  />
                </div>
              ) : null}

              {mapSection === "what" ? (
                <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
                  <p className="label-mono">{t("overview.whatTitle")}</p>
                  <p className="mt-2 text-sm leading-relaxed text-foreground sm:text-base">
                    {bundle.guidebook.summary.whatItDoes}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    {bundle.guidebook.summary.plainSummary}
                  </p>
                  <SpeechBubble
                    mood="calm"
                    className="mt-4"
                    label="Geko"
                    iconColor="var(--teal)"
                  >
                    {bundle.guidebook.summary.gekoIntro}
                  </SpeechBubble>
                </div>
              ) : null}

              {mapSection === "concepts" ? (
                <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
                  <p className="label-mono">{t("overview.tabConcepts")}</p>
                  <h2 className="mt-1 text-xl">{t("overview.conceptsTitle")}</h2>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {bundle.guidebook.concepts.map((concept) => (
                      <div
                        key={concept.id}
                        className="rounded-xl border border-border bg-[#0e141b] p-4"
                      >
                        <p className="text-sm font-semibold text-foreground">{concept.term}</p>
                        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                          <InlineText text={concept.plainDefinition} />
                        </p>
                        <p className="mt-2 text-xs text-[#8ce85f]">
                          <InlineText text={concept.whyItMatters} />
                        </p>
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {concept.files.map((file) => (
                            <a
                              key={file}
                              href={fileUrl(project.repoUrl, file)}
                              target="_blank"
                              rel="noreferrer"
                              className="path-chip hover:border-input"
                            >
                              {file}
                            </a>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              ) : null}
            </div>
          ) : null}

          {activeTab === "learn" && activeLesson ? (
            <div className="space-y-6">
              {/* Top lesson switcher */}
              <div className="flex flex-wrap gap-2">
                {lessons.map((lesson, index) => {
                  const active = index === selectedLessonIndex;
                  const passed = Boolean(passedLessonIds[lesson.id]);
                  return (
                    <button
                      key={lesson.id}
                      type="button"
                      onClick={() => selectLesson(index)}
                      className={cn(
                        "inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors sm:text-sm",
                        active
                          ? "border-primary/60 bg-[#0e2a1c] text-foreground"
                          : "border-border bg-card text-muted-foreground hover:border-input hover:text-foreground",
                      )}
                    >
                      <span className="font-mono text-[0.6875rem] text-primary">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="max-w-[220px] truncate">{lesson.title}</span>
                      {passed ? (
                        <span className="rounded bg-primary/20 px-1.5 py-0.5 font-mono text-[0.625rem] text-primary">
                          ✓
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              <div className="rounded-xl border border-border bg-card p-5">
                <p className="label-mono">
                  {t("demo.lessonLabel")} {activeLesson.order} · +{activeLesson.xp} XP
                </p>
                <h2 className="mt-1.5 text-xl font-semibold text-foreground sm:text-2xl">
                  {activeLesson.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {activeLesson.goal}
                </p>

                <div className="mt-5 space-y-3">
                  {activeLesson.codeRefs.map((ref, index) => {
                    const highlighted = highlightedFiles[ref.file];
                    if (!highlighted) return null;
                    return (
                      <DemoCodeCard
                        key={`${ref.file}-${index}`}
                        file={highlighted}
                        repoUrl={project.repoUrl}
                        note={ref.note}
                        open={index === 0}
                      />
                    );
                  })}
                </div>

                <div className="mt-6">
                  <LessonMarkdown text={activeLesson.explain} />
                </div>

                <SpeechBubble
                  mood="encouraging"
                  className="mt-6"
                  label="Geko"
                  iconColor="var(--primary)"
                >
                  {activeLesson.gekoTip}
                </SpeechBubble>
              </div>

              <Quiz
                key={activeLesson.id}
                projectId={project.id}
                lessonId={activeLesson.id}
                quiz={toPublicQuiz(activeLesson.quiz)}
                xp={activeLesson.xp}
                alreadyPassed={Boolean(passedLessonIds[activeLesson.id])}
                nextLesson={null}
                skipRefresh
                onSubmit={async (answers) => {
                  const res = gradeDemoLessonQuiz(
                    activeLesson.quiz,
                    answers,
                    activeLesson.xp,
                    Boolean(passedLessonIds[activeLesson.id]),
                  );
                  if (res.ok && res.passed) {
                    setPassedLessonIds((prev) => ({ ...prev, [activeLesson.id]: true }));
                  }
                  return res;
                }}
              />
            </div>
          ) : null}

          {activeTab === "debug" && debugContent ? (
            <div className="space-y-6">
              <div className="rounded-xl border border-[#584211] bg-[#2b1f06]/40 p-4 sm:p-5">
                <p className="label-mono text-[#ffd57a]">{t("demo.symptomLabel")}</p>
                <p className="mt-1.5 font-mono text-sm leading-relaxed text-foreground">
                  &ldquo;{bundle.debugSession.symptom}&rdquo;
                </p>
              </div>

              <div className="[&>section]:mt-0">
                <DebugDataPath dataPath={debugContent.dataPath} repoUrl={project.repoUrl} />
              </div>

              <div className="[&>section]:mt-0">
                <DebugDetective
                  symptom={bundle.debugSession.symptom}
                  causes={debugCauses}
                />
              </div>

              {/* Evidence code snippets */}
              <section className="rounded-xl border border-border bg-card p-5">
                <p className="label-mono">{t("demo.evidenceLabel")}</p>
                <div className="mt-3 space-y-3">
                  {Array.from(
                    new Set(debugCauses.flatMap((c) => c.evidenceFiles)),
                  )
                    .slice(0, 3)
                    .map((filePath, index) => {
                      const highlighted = highlightedFiles[filePath];
                      if (!highlighted) return null;
                      return (
                        <DemoCodeCard
                          key={filePath}
                          file={highlighted}
                          repoUrl={project.repoUrl}
                          open={index === 0}
                        />
                      );
                    })}
                </div>
              </section>

              {/* Fix steps */}
              <section className="rounded-xl border border-border bg-card p-5">
                <div className="flex items-center gap-2">
                  <Wrench className="size-4 text-primary" aria-hidden="true" />
                  <h2 className="text-lg font-semibold">
                    {t("debug.session.fixTitle", { count: debugContent.fixSteps.length })}
                  </h2>
                </div>
                <ol className="mt-4 space-y-2.5">
                  {debugContent.fixSteps.map((step, index) => (
                    <li
                      key={index}
                      className="flex items-start gap-3 rounded-xl border border-border bg-[#0e141b] p-3.5 text-sm leading-relaxed"
                    >
                      <span className="grid size-6 shrink-0 place-items-center rounded-full border border-primary/40 bg-[#0e2a1c] font-mono text-xs text-primary">
                        {index + 1}
                      </span>
                      <span className="text-muted-foreground">
                        <InlineText text={step} />
                      </span>
                    </li>
                  ))}
                </ol>
                <SpeechBubble
                  mood="calm"
                  className="mt-5"
                  label="Geko"
                  iconColor="var(--skin-3)"
                >
                  {debugContent.gekoTip}
                </SpeechBubble>
              </section>

              <DebugQuiz
                key={bundle.debugSession.id}
                projectId={project.id}
                sessionId={bundle.debugSession.id}
                quiz={toPublicQuiz(debugContent.quiz)}
                xp={30}
                alreadyCompleted={debugCompleted}
                skipRefresh
                onSubmit={async (answers) => {
                  const res = gradeDemoDebugQuiz(
                    debugContent.quiz,
                    answers,
                    30,
                    debugCompleted,
                  );
                  if (res.ok && res.passed) {
                    setDebugCompleted(true);
                  }
                  return res;
                }}
              />
            </div>
          ) : null}
        </div>

        {/* Persistent bottom navigation bar for fast 1-click navigation */}
        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-3 border-t border-border bg-[#101821] px-4 py-3 sm:px-6",
            !compact && "sticky bottom-0 z-20",
          )}
        >
          {activeTab === "map" ? (
            <>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={mapSectionIndex <= 0}
                onClick={() => {
                  const prev = mapSections[mapSectionIndex - 1];
                  if (prev) selectMapSection(prev.id);
                }}
              >
                <ArrowLeft aria-hidden="true" />
                {t("common.previous")}
              </Button>

              <div className="flex flex-wrap items-center gap-1.5">
                {mapSections.map((section, index) => (
                  <button
                    key={section.id}
                    type="button"
                    onClick={() => selectMapSection(section.id)}
                    aria-label={section.label}
                    className={cn(
                      "rounded-md border px-2 py-1 font-mono text-xs transition-colors",
                      mapSection === section.id
                        ? "border-[#155149] bg-[#0b2b2b] text-[#7ce7d8]"
                        : "border-border bg-card text-muted-foreground hover:border-input hover:text-foreground",
                    )}
                  >
                    {String(index + 1).padStart(2, "0")}
                  </button>
                ))}
              </div>

              {mapSectionIndex < mapSections.length - 1 ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    const next = mapSections[mapSectionIndex + 1];
                    if (next) selectMapSection(next.id);
                  }}
                >
                  {mapSections[mapSectionIndex + 1]?.label ?? t("common.next")}
                  <ArrowRight aria-hidden="true" />
                </Button>
              ) : (
                <Button type="button" size="sm" onClick={() => switchTab("learn")}>
                  {t("demo.tab.learn")}
                  <ArrowRight aria-hidden="true" />
                </Button>
              )}
            </>
          ) : null}

          {activeTab === "learn" ? (
            <>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={selectedLessonIndex <= 0}
                onClick={() => selectLesson(selectedLessonIndex - 1)}
              >
                <ArrowLeft aria-hidden="true" />
                {t("lesson.previous")}
              </Button>

              <div className="flex flex-wrap items-center gap-1.5">
                {lessons.map((lesson, index) => {
                  const active = index === selectedLessonIndex;
                  const passed = Boolean(passedLessonIds[lesson.id]);
                  return (
                    <button
                      key={lesson.id}
                      type="button"
                      onClick={() => selectLesson(index)}
                      aria-label={`${t("demo.lessonLabel")} ${index + 1}: ${lesson.title}`}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-mono text-xs transition-colors",
                        active
                          ? "border-primary/60 bg-[#0e2a1c] text-primary"
                          : passed
                            ? "border-[#1e5033] bg-[#0e2a1c]/50 text-[#8ce85f]"
                            : "border-border bg-card text-muted-foreground hover:border-input hover:text-foreground",
                      )}
                    >
                      {String(index + 1).padStart(2, "0")}
                      {passed ? " ✓" : ""}
                    </button>
                  );
                })}
              </div>

              {selectedLessonIndex < lessons.length - 1 ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => selectLesson(selectedLessonIndex + 1)}
                >
                  {t("lesson.next")}
                  <ArrowRight aria-hidden="true" />
                </Button>
              ) : (
                <Button type="button" size="sm" onClick={() => switchTab("debug")}>
                  {t("demo.tab.debug")}
                  <ArrowRight aria-hidden="true" />
                </Button>
              )}
            </>
          ) : null}

          {activeTab === "debug" ? (
            <>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => switchTab("learn")}
              >
                <ArrowLeft aria-hidden="true" />
                {t("demo.tab.learn")}
              </Button>

              <span className="font-mono text-xs text-muted-foreground">
                {debugCompleted ? "✓ +30 XP" : t("demo.tab.debug")}
              </span>

              <Button asChild size="sm">
                <Link href="/login">
                  {t("demo.connectOwn")}
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            </>
          ) : null}
        </div>
      </div>

      {/* {compact ? (
        <div className="mt-3 px-1">
          <p className="font-mono text-[0.6875rem] tracking-[0.06em] text-[#7a8a99] uppercase">
            {t("demo.caption")}
          </p>
        </div>
      ) : null} */}
    </div>
  );
}
