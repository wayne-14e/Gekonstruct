"use client";

import { Clock, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { UserPlan } from "@/lib/domain/user";
import { useTranslation } from "@/lib/i18n/client";

const SUPPORT_EMAIL = "support@gekonstruct.dev";

export function SupportLink({
  projectTitle,
  className,
  plan = "builder",
}: {
  projectTitle?: string;
  className?: string;
  plan?: Extract<UserPlan, "flex" | "builder">;
}) {
  const { t } = useTranslation();
  const subject = `Support Request - ${projectTitle?.trim() || "Gekonstruct"}`;
  const href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}`;
  const priority = plan === "builder";

  return (
    <section
      aria-labelledby="priority-support-heading"
      className={
        className ??
        "mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#1e5033] bg-[#0e2a1c] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] sm:p-6"
      }
    >
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-[#1e5033] bg-[#0a2117] text-primary">
          <Mail className="size-[18px]" aria-hidden="true" />
        </span>
        <div>
          <p className="label-mono text-primary">
            {priority ? t("support.builderPlan") : t("support.flexPlan")}
          </p>
          <h2 id="priority-support-heading" className="mt-1 text-lg font-semibold text-foreground">
            {priority ? t("support.builderTitle") : t("support.flexTitle")}
          </h2>
          <p className="mt-1 max-w-xl text-sm leading-relaxed text-[#a9cbb8]">
            {priority ? t("support.builderBody") : t("support.flexBody")}
          </p>
          <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-[#8db59c]">
            <Clock className="size-3.5" aria-hidden="true" />
            {t("support.prefilled")}
          </p>
        </div>
      </div>
      <Button asChild>
        <a href={href}>
          <Mail aria-hidden="true" />
          {priority ? t("support.builderTitle") : t("support.flexTitle")}
        </a>
      </Button>
    </section>
  );
}
