import { Sparkles } from "lucide-react";
import { PLAN_LABELS, type UserPlan } from "@/lib/domain/user";
import { cn } from "@/lib/utils";

const STYLES: Record<UserPlan, string> = {
  free: "border-border bg-secondary text-muted-foreground",
  flex: "border-[#155149] bg-[#0b2b2b] text-[#7ce7d8]",
  builder: "border-[#1e5033] bg-[#0e2a1c] text-[#8ce85f]",
};

export function PlanBadge({
  plan,
  className,
}: {
  plan: UserPlan;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[0.625rem] tracking-[0.1em] uppercase",
        STYLES[plan],
        className,
      )}
    >
      {plan === "builder" ? <Sparkles className="size-3" aria-hidden="true" /> : null}
      {PLAN_LABELS[plan]}
    </span>
  );
}
