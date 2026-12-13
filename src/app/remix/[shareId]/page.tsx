import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  ExternalLink,
  FolderGit2,
  GitFork,
  Layers,
  Map,
  Sparkles,
} from "lucide-react";
import { AppHeader } from "@/components/app/app-header";
import { AppNav } from "@/components/app/app-nav";
import { SiteFooter } from "@/components/app/site-footer";
import { GekoAvatar } from "@/components/brand/geko-avatar";
import { SpeechBubble } from "@/components/brand/speech-bubble";
import { RemixProjectButton } from "@/components/projects/remix-project-button";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/session";
import { getUserProfile } from "@/lib/auth/users";
import { canShareProject } from "@/lib/domain/project";
import { effectivePlan } from "@/lib/domain/user";
import { getLessons } from "@/lib/lessons";
import { stackChips } from "@/lib/pipeline/stack";
import {
  findRemixedProjectForUser,
  getGuidebook,
  getProjectByShareId,
} from "@/lib/projects";

export const metadata: Metadata = {
  title: "Remix project",
  description: "Remix a ready Gekonstruct guidebook into your own projects and start learning from scratch.",
};

export default async function RemixSharePage({
  params,
}: {
  params: Promise<{ shareId: string }>;
}) {
  const { shareId } = await params;
  const [sessionUser, sharedProject] = await Promise.all([
    getCurrentUser(),
    getProjectByShareId(shareId),
  ]);

  const profile = sessionUser ? await getUserProfile(sessionUser.uid) : null;
  const headerUser = sessionUser
    ? { ...sessionUser, displayName: profile?.displayName ?? sessionUser.displayName }
    : null;

  const validShared = sharedProject && canShareProject(sharedProject.stage) ? sharedProject : null;

  const [guidebook, lessons, ownerProfile, existingRemix] = validShared
    ? await Promise.all([
        getGuidebook(validShared.id),
        getLessons(validShared.id),
        getUserProfile(validShared.ownerUid),
        sessionUser
          ? findRemixedProjectForUser(sessionUser.uid, validShared.id, shareId)
          : Promise.resolve(null),
      ])
    : [null, [], null, null];

  const isAvailable = validShared !== null && guidebook !== null && lessons.length > 0;

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2 focus:text-sm focus:shadow"
      >
        Skip to content
      </a>
      <AppHeader
        user={headerUser}
        nav={headerUser ? <AppNav /> : undefined}
        plan={effectivePlan(profile)}
      />

      <main id="main" className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        {!isAvailable || !validShared || !guidebook ? (
          <div className="rounded-2xl border border-border bg-card p-6 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] sm:p-10">
            <div className="mx-auto w-fit">
              <GekoAvatar mood="calm" size="lg" />
            </div>
            <h1 className="mt-4 text-2xl sm:text-3xl">Share link unavailable</h1>
            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
              This project link is invalid, was removed, or isn&apos;t ready to remix anymore.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button asChild>
                <Link href={headerUser ? "/projects" : "/"}>
                  {headerUser ? "Go to your projects" : "Go to Gekonstruct"}
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>
        ) : (
          <RemixPreview
            shareId={shareId}
            projectTitle={validShared.title}
            projectId={validShared.id}
            ownerUid={validShared.ownerUid}
            ownerName={ownerProfile?.displayName.trim() || "A Gekonstruct builder"}
            repoOwner={validShared.owner}
            repoName={validShared.repo}
            repoUrl={validShared.repoUrl}
            chips={validShared.stack ? stackChips(validShared.stack) : []}
            whatItDoes={guidebook.summary.whatItDoes}
            layerCount={guidebook.architecture.layers.length}
            conceptCount={guidebook.concepts.length}
            lessonCount={lessons.length}
            signedInUserId={sessionUser?.uid ?? null}
            existingRemixId={existingRemix?.id ?? null}
          />
        )}
      </main>

      <SiteFooter />
    </div>
  );
}

function RemixPreview({
  shareId,
  projectTitle,
  projectId,
  ownerUid,
  ownerName,
  repoOwner,
  repoName,
  repoUrl,
  chips,
  whatItDoes,
  layerCount,
  conceptCount,
  lessonCount,
  signedInUserId,
  existingRemixId,
}: {
  shareId: string;
  projectTitle: string;
  projectId: string;
  ownerUid: string;
  ownerName: string;
  repoOwner: string;
  repoName: string;
  repoUrl: string;
  chips: string[];
  whatItDoes: string;
  layerCount: number;
  conceptCount: number;
  lessonCount: number;
  signedInUserId: string | null;
  existingRemixId: string | null;
}) {
  const isOwner = signedInUserId !== null && signedInUserId === ownerUid;
  const loginHref = `/login?next=${encodeURIComponent(`/remix/${shareId}`)}`;

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-border bg-card p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#155149] bg-[#0b2b2b] px-3 py-1 font-mono text-[0.6875rem] font-medium text-[#7ce7d8]">
            <GitFork className="size-3.5" aria-hidden="true" />
            Shared by {ownerName}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#1e5033] bg-[#0e2a1c] px-2.5 py-1 font-mono text-[0.6875rem] font-medium text-[#8ce85f]">
            <Sparkles className="size-3" aria-hidden="true" />
            Ready to learn · 0 credits
          </span>
        </div>

        <h1 className="mt-4 text-3xl font-semibold tracking-[-0.02em] sm:text-4xl">
          {projectTitle}
        </h1>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <a
            href={repoUrl}
            target="_blank"
            rel="noreferrer"
            className="path-chip hover:border-input"
          >
            {repoOwner}/{repoName}
            <ExternalLink className="ml-1.5 inline size-3" aria-hidden="true" />
          </a>
        </div>

        {chips.length > 0 ? (
          <ul className="mt-4 flex flex-wrap gap-1.5">
            {chips.slice(0, 6).map((chip) => (
              <li
                key={chip}
                className="rounded-md border border-border bg-[#0e141b] px-2 py-0.5 font-mono text-[0.6875rem] text-[#a9bccb]"
              >
                {chip}
              </li>
            ))}
          </ul>
        ) : null}

        <p className="mt-5 text-[0.9375rem] leading-relaxed text-muted-foreground">
          {whatItDoes}
        </p>

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-[#0e141b] p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-foreground">
              <Map className="size-4 text-primary" aria-hidden="true" />
              Architecture map
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {layerCount} layers &amp; {conceptCount} concepts ready to explore.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-[#0e141b] p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-foreground">
              <BookOpen className="size-4 text-primary" aria-hidden="true" />
              Foundations
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {lessonCount} ordered lessons with interactive quizzes.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-[#0e141b] p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-foreground">
              <Layers className="size-4 text-primary" aria-hidden="true" />
              Fresh start
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Starts at 0 progress and doesn&apos;t count toward your project limit.
            </p>
          </div>
        </div>

        <div className="mt-7 border-t border-border/70 pt-6">
          {!signedInUserId ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm text-muted-foreground">
                Sign in with Google to add this remix to your projects and start learning.
              </p>
              <Button asChild size="lg">
                <Link href={loginHref}>
                  Sign in to remix
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            </div>
          ) : isOwner ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm text-muted-foreground">
                This is your own shared project. Anyone else who opens this link can remix it.
              </p>
              <Button asChild variant="outline">
                <Link href={`/projects/${projectId}`}>
                  <FolderGit2 aria-hidden="true" />
                  Open project
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            </div>
          ) : existingRemixId ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm text-muted-foreground">
                You already remixed this project into your workspace.
              </p>
              <Button asChild size="lg">
                <Link href={`/projects/${existingRemixId}`}>
                  Open your remix
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm text-muted-foreground">
                Adds a <span className="text-foreground">Remixed from {ownerName}</span> copy to
                your projects at 0 progress. Debug &amp; Learn isn&apos;t included on remixes.
              </p>
              <RemixProjectButton shareId={shareId} />
            </div>
          )}
        </div>
      </section>

      <SpeechBubble mood="encouraging" label="Geko">
        No re-reading GitHub or spending ingestion credits — remixing copies the map and lessons
        straight into your workspace so you can start learning from scratch right away.
      </SpeechBubble>
    </div>
  );
}
