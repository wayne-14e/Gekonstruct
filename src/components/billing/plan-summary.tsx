import Link from "next/link";
import { ArrowUpRight, Check, Sparkles } from "lucide-react";
import { PlanBadge } from "@/components/billing/plan-badge";
import { Button } from "@/components/ui/button";
import {
  PLAN_MARKETING,
} from "@/lib/billing/catalog";
import {
  PLAN_LABELS,
  projectLimitForPlan,
  type UserPlan,
} from "@/lib/domain/user";

export function PlanSummary({
  plan,
  planUntil,
  extraProjectSlots,
  builderStatus,
}: {
  plan: UserPlan;
  planUntil: number | null;
  extraProjectSlots: number;
  builderStatus: string | null;
}) {
  const marketing = PLAN_MARKETING.find((entry) => entry.id === plan);
  const features = marketing?.features ?? [];
  const isFree = plan === "free";

  return (
    <section
      aria-labelledby="plan-heading"
      className="rounded-2xl border border-border bg-card p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="label-mono">Plan</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <h2 id="plan-heading" className="text-xl">
              {PLAN_LABELS[plan]}
            </h2>
            <PlanBadge plan={plan} />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {isFree
              ? "Free forever. Upgrade when you need more projects, PDFs or agent context."
              : planUntil
                ? `${plan === "builder" ? "Builder" : "Flex"} access is active until ${new Date(planUntil).toLocaleDateString()}.`
                : `${PLAN_LABELS[plan]} access is active.`}
          </p>
          {plan === "builder" && builderStatus && builderStatus !== "active" ? (
            <p className="mt-1 font-mono text-[0.6875rem] text-[#ffd57a]">
              Subscription status: {builderStatus.replace("_", " ")}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md border border-border bg-secondary px-2 py-1 font-mono text-[0.6875rem] tracking-[0.08em] text-muted-foreground uppercase">
            {projectLimitForPlan(plan, extraProjectSlots)} project slots
          </span>
          <Button asChild size="sm">
            <Link href="/pricing">
              <Sparkles aria-hidden="true" />
              {isFree ? "Upgrade" : "Manage plan"}
              <ArrowUpRight aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>

      {features.length > 0 ? (
        <ul className="mt-4 grid grid-cols-1 gap-2 text-sm text-card-foreground sm:grid-cols-2">
          {features.map((feature) => (
            <li key={feature} className="flex items-start gap-2">
              <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
              <span className="leading-relaxed">{feature}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {extraProjectSlots > 0 ? (
        <p className="mt-3 font-mono text-[0.6875rem] text-muted-foreground">
          Includes {extraProjectSlots} extra project slot
          {extraProjectSlots === 1 ? "" : "s"} from Flex packs.
        </p>
      ) : null}
    </section>
  );
}
