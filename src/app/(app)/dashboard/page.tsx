import type { Metadata } from "next";
import { ExternalLink, MessageSquare } from "lucide-react";
import { RecentActivityFeed } from "@/components/app/recent-activity-feed";
import { SupportLink } from "@/components/app/support-link";
import { XpBadge } from "@/components/app/xp-badge";
import { ConnectRepoForm } from "@/components/projects/connect-repo-form";
import { Button } from "@/components/ui/button";
import { getUserProfile } from "@/lib/auth/users";
import { requireUser } from "@/lib/auth/session";
import { listRecentActivity } from "@/lib/activity";
import { isRemixedProject } from "@/lib/domain/project";
import {
  effectivePlan,
  hasSupport,
  PLAN_LABELS,
  projectLimitForPlan,
} from "@/lib/domain/user";
import { listProjects } from "@/lib/projects";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default async function DashboardPage() {
  const user = await requireUser("/dashboard");
  const [profile, projects] = await Promise.all([
    getUserProfile(user.uid),
    listProjects(user.uid),
  ]);
  const activities = await listRecentActivity(projects);

  const totalXp = profile?.totalXp ?? 0;
  const ownProjectsCount = projects.filter((project) => !isRemixedProject(project)).length;
  const connectedCount = profile?.projectsCreatedCount ?? ownProjectsCount;
  const plan = effectivePlan(profile);
  const projectLimit = projectLimitForPlan(plan, profile?.extraProjectSlots ?? 0);
  const atLimit = connectedCount >= projectLimit;
  const displayName = profile?.displayName ?? user.displayName;
  const remixedCount = projects.length - ownProjectsCount;
  const latestProjectTitle = projects[0]?.title;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="label-mono">Workspace</p>
          <h1 className="mt-2 text-3xl sm:text-4xl">Hi, {displayName}</h1>
          <p className="mt-2 max-w-xl text-muted-foreground">
            {connectedCount === 0
              ? remixedCount > 0
                ? `No own repositories connected yet (${remixedCount} remixed ${remixedCount === 1 ? "project" : "projects"}). You can connect up to ${projectLimit} of your own on ${PLAN_LABELS[plan]}.`
                : `No repositories connected yet. You can connect up to ${projectLimit} on ${PLAN_LABELS[plan]}.`
              : `${connectedCount} of ${projectLimit} repositories connected on ${PLAN_LABELS[plan]}. See your latest learning activity below.`}
          </p>
        </div>
        <XpBadge totalXp={totalXp} />
      </div>

      <section
        aria-labelledby="connect-heading"
        className="mt-8 rounded-2xl border border-border bg-card p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="label-mono">Connect</p>
            <h2 id="connect-heading" className="mt-2 text-xl">
              Read a public repository
            </h2>
            <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted-foreground">
              Paste the repo root URL. Geko reads the tree once, keeps a snapshot of the
              files that matter, and never writes back.
            </p>
          </div>
          <span className="rounded-md border border-border bg-secondary px-2 py-1 font-mono text-[0.6875rem] tracking-[0.08em] text-muted-foreground tabular-nums uppercase">
            {connectedCount} / {projectLimit} connected
          </span>
        </div>

        <div className="mt-4">
          <ConnectRepoForm
            atLimit={atLimit}
            remaining={Math.max(0, projectLimit - connectedCount)}
            limit={projectLimit}
          />
        </div>
      </section>

      <section
        aria-labelledby="feedback-heading"
        className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] sm:p-6"
      >
        <div>
          <p className="label-mono">Feedback</p>
          <h2 id="feedback-heading" className="mt-2 text-lg font-semibold">
            Help shape Gekonstruct
          </h2>
          <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted-foreground">
            Share what clicked, what confused you, or what you want to see next.
          </p>
        </div>
        <Button asChild variant="outline">
          <a
            href="https://forms.gle/qkNyf2nFmjmijkD87"
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageSquare aria-hidden="true" />
            Open feedback form
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </a>
        </Button>
      </section>

      {hasSupport(plan) ? (
        <SupportLink projectTitle={latestProjectTitle} plan={plan === "builder" ? "builder" : "flex"} />
      ) : null}

      <section aria-labelledby="activity-heading" className="mt-10">
        <div>
          <p className="label-mono">Your journey</p>
          <h2 id="activity-heading" className="mt-2 text-2xl">
            Latest activity
          </h2>
        </div>
        <RecentActivityFeed activities={activities} />
      </section>
    </div>
  );
}
