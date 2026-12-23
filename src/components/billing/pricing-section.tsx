"use client";

import Link from "next/link";
import { ArrowRight, Check, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FLEX_PACKS, formatUsd } from "@/lib/billing/catalog";
import { useTranslation } from "@/lib/i18n/client";
import { localizedPlanMarketing, localizedSavings } from "@/lib/i18n/plans";
import { cn } from "@/lib/utils";

export function PricingSection({ available }: { available: boolean }) {
  const translator = useTranslation();
  const { t, tCount } = translator;
  const plans = localizedPlanMarketing(translator);

  return (
    <section id="pricing" className="scroll-mt-20 border-b border-border/70 py-16 sm:py-20">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="label-mono">{t("pricing.eyebrow")}</p>
            <h2 className="mt-2 text-3xl tracking-[-0.035em] sm:text-4xl">
              {t("pricing.section.title")}
            </h2>
            <p className="mt-2 max-w-xl text-muted-foreground">
              {t("pricing.section.body")}
            </p>
          </div>
          <p className="font-mono text-[0.6875rem] tracking-[0.12em] text-muted-foreground uppercase">
            {available ? t("pricing.secure") : t("pricing.waitlistBadge")}
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-3">
          {plans.map((plan) => {
            const featured = plan.featured === true;
            return (
              <article
                key={plan.id}
                className={cn(
                  "flex flex-col rounded-2xl border bg-card p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]",
                  featured ? "border-[#1e5033]" : "border-border",
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold tracking-[-0.02em]">{plan.name}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                      {plan.tagline}
                    </p>
                  </div>
                  {featured ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded border border-[#1e5033] bg-[#0e2a1c] px-2 py-0.5 font-mono text-[0.625rem] tracking-[0.08em] text-[#8ce85f] uppercase">
                      <Sparkles className="size-3" aria-hidden="true" />
                      {t("pricing.bestValue")}
                    </span>
                  ) : null}
                </div>

                <div className="mt-4">
                  <p className="text-3xl font-semibold tracking-[-0.03em] text-foreground">
                    {plan.price}
                  </p>
                  <p className="text-xs text-muted-foreground">{plan.cadence}</p>
                  {plan.note ? (
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {plan.note}
                    </p>
                  ) : null}
                </div>

                {plan.id === "flex" ? (
                  <ul className="mt-4 space-y-1.5 rounded-xl border border-border/80 bg-[#0e141b] p-3 font-mono text-[0.6875rem] text-[#a9bccb]">
                    {FLEX_PACKS.map((pack) => (
                      <li key={pack.id} className="flex items-center justify-between gap-2">
                        <span>{tCount("pricing.repoSlots", pack.slots)}</span>
                        <span className="text-foreground">
                          {formatUsd(pack.amountCents)}
                          {pack.savings ? (
                            <span className="ml-1 text-primary">
                              ({localizedSavings(pack.savings, translator)})
                            </span>
                          ) : null}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}

                <ul className="mt-4 flex-1 space-y-2 text-sm text-card-foreground">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2">
                      <Check
                        className="mt-0.5 size-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      <span className="leading-relaxed">{feature}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-5">
                  <Button asChild size="sm" variant={featured ? "default" : "outline"} className="w-full">
                    <Link href={plan.id === "free" ? "/login" : "/pricing"}>
                      {plan.id === "free"
                        ? t("pricing.startFree")
                        : !available
                          ? t("pricing.joinWaitlist")
                          : plan.id === "flex"
                            ? t("pricing.chooseFlex")
                            : t("pricing.startBuilder")}
                      <ArrowRight aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              </article>
            );
          })}
        </div>

        <p className="mt-4 text-center text-xs text-muted-foreground">
          {t("pricing.pricesNote")}
        </p>
      </div>
    </section>
  );
}
