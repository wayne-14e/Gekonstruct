"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  Loader2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PricingSurveyDialog } from "@/components/billing/pricing-survey-dialog";
import { PlanBadge } from "@/components/billing/plan-badge";
import {
  BUILDER_PLANS,
  FLEX_PACKS,
  PLAN_MARKETING,
  PRODUCTS,
  formatUsd,
  type FlexPackId,
  type ProductId,
} from "@/lib/billing/catalog";
import {
  PLAN_LABELS,
  type BuilderInterval,
  type UserPlan,
} from "@/lib/domain/user";
import { ensurePaddleInitialized, openPaddleCheckout } from "@/lib/paddle-client";
import { cn } from "@/lib/utils";

type CheckoutApiResponse =
  | { ok: true; transactionId: string }
  | { ok: false; error: string };

type Notice = { tone: "success" | "warning" | "error"; text: string } | null;

export function PricingCheckout({
  signedIn,
  currentPlan,
  currentPlanUntil,
  extraProjectSlots,
  paddleCustomerId,
  available,
  notice,
}: {
  signedIn: boolean;
  currentPlan: UserPlan;
  currentPlanUntil: number | null;
  extraProjectSlots: number;
  paddleCustomerId: string | null;
  available: boolean;
  notice: Notice;
}) {
  const router = useRouter();
  const [flexPackId, setFlexPackId] = useState<FlexPackId>("flex-1");
  const [builderInterval, setBuilderInterval] = useState<BuilderInterval>("annual");
  const [pendingProductId, setPendingProductId] = useState<ProductId | null>(null);
  const [surveyProductId, setSurveyProductId] = useState<ProductId | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!available || !paddleCustomerId) return;
    ensurePaddleInitialized(paddleCustomerId).catch(() => undefined);
  }, [available, paddleCustomerId]);

  const flexProduct = PRODUCTS[flexPackId];
  const builderProduct =
    builderInterval === "annual"
      ? PRODUCTS["builder-annual"]
      : PRODUCTS["builder-monthly"];

  async function start(productId: ProductId) {
    if (!available) {
      setError(null);
      setSurveyProductId(productId);
      return;
    }

    if (!signedIn) {
      router.push(`/login?next=${encodeURIComponent("/pricing")}`);
      return;
    }

    setPendingProductId(productId);
    setError(null);

    try {
      const response = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      });

      if (response.status === 401) {
        router.push(`/login?next=${encodeURIComponent("/pricing")}`);
        return;
      }

      const data = (await response.json()) as CheckoutApiResponse;
      if (!response.ok || !data.ok) {
        setError(
          data.ok
            ? "Checkout did not return a transaction. Please try again."
            : data.error,
        );
        return;
      }

      await openPaddleCheckout({
        transactionId: data.transactionId,
        successUrl: `${window.location.origin}/pricing?checkout=success`,
        paddleCustomerId,
      });
    } catch {
      setError("Checkout could not open. Please try again or contact support.");
    } finally {
      setPendingProductId(null);
    }
  }

  return (
    <div>
      {notice ? (
        <div
          role="status"
          className={cn(
            "mb-6 rounded-xl border px-4 py-3 text-sm",
            notice.tone === "success"
              ? "border-[#1e5033] bg-[#0e2a1c] text-[#c9f0b8]"
              : notice.tone === "warning"
                ? "border-[#584211] bg-[#2b1f06] text-[#ffd57a]"
                : "border-[#65302d] bg-[#211413] text-[#ffb4ad]",
          )}
        >
          {notice.text}
        </div>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="mb-6 rounded-xl border border-[#65302d] bg-[#211413] px-4 py-3 text-sm text-[#ffb4ad]"
        >
          {error}
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {PLAN_MARKETING.map((plan) => {
          const isCurrent = plan.id === currentPlan;
          const isIncluded = plan.id === "free" && currentPlan !== "free";
          const featured = plan.featured === true;
          const productId =
            plan.id === "flex"
              ? flexProduct.id
              : plan.id === "builder"
                ? builderProduct.id
                : null;
          const busy = productId !== null && pendingProductId === productId;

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
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold tracking-[-0.02em]">
                      {plan.name}
                    </h2>
                    {isCurrent ? <PlanBadge plan={plan.id} /> : null}
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    {plan.tagline}
                  </p>
                </div>
                {featured ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded border border-[#1e5033] bg-[#0e2a1c] px-2 py-0.5 font-mono text-[0.625rem] tracking-[0.08em] text-[#8ce85f] uppercase">
                    <Sparkles className="size-3" aria-hidden="true" />
                    Best value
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
                {isCurrent && currentPlanUntil ? (
                  <p className="mt-2 font-mono text-[0.6875rem] text-primary">
                    Active until {new Date(currentPlanUntil).toLocaleDateString()}
                  </p>
                ) : null}
              </div>

              {plan.id === "flex" ? (
                <div className="mt-4 rounded-xl border border-border/80 bg-[#0e141b] p-3">
                  <p className="font-mono text-[0.625rem] tracking-[0.1em] text-muted-foreground uppercase">
                    One-time pack
                  </p>
                  <div className="mt-2 grid grid-cols-3 gap-1.5">
                    {FLEX_PACKS.map((pack) => (
                      <button
                        key={pack.id}
                        type="button"
                        onClick={() => setFlexPackId(pack.id)}
                        aria-pressed={flexPackId === pack.id}
                        className={cn(
                          "rounded-lg border px-2 py-2 text-left transition-colors",
                          flexPackId === pack.id
                            ? "border-primary bg-[#142b1b]"
                            : "border-border bg-card hover:border-input",
                        )}
                      >
                        <span className="block text-xs font-semibold text-foreground">
                          {pack.slots} project{pack.slots === 1 ? "" : "s"}
                        </span>
                        <span className="mt-0.5 block font-mono text-[0.6875rem] text-muted-foreground">
                          {formatUsd(pack.amountCents)}
                        </span>
                        {pack.savings ? (
                          <span className="mt-0.5 block text-[0.625rem] text-primary">
                            {pack.savings}
                          </span>
                        ) : null}
                      </button>
                    ))}
                  </div>
                  {extraProjectSlots > 0 ? (
                    <p className="mt-2 font-mono text-[0.625rem] text-[#8db59c]">
                      You already own {extraProjectSlots} extra slot
                      {extraProjectSlots === 1 ? "" : "s"}.
                    </p>
                  ) : null}
                </div>
              ) : null}

              {plan.id === "builder" ? (
                <div className="mt-4 rounded-xl border border-border/80 bg-[#0e141b] p-3">
                  <p className="font-mono text-[0.625rem] tracking-[0.1em] text-muted-foreground uppercase">
                    Billing
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-1.5">
                    {BUILDER_PLANS.map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setBuilderInterval(option.interval)}
                        aria-pressed={builderInterval === option.interval}
                        className={cn(
                          "rounded-lg border px-2.5 py-2 text-left transition-colors",
                          builderInterval === option.interval
                            ? "border-primary bg-[#142b1b]"
                            : "border-border bg-card hover:border-input",
                        )}
                      >
                        <span className="block text-xs font-semibold text-foreground">
                          {option.interval === "monthly" ? "Monthly" : "Annual"}
                        </span>
                        <span className="mt-0.5 block font-mono text-[0.6875rem] text-muted-foreground">
                          {formatUsd(option.amountCents)}
                          {option.interval === "monthly" ? "/mo" : "/yr"}
                        </span>
                        {option.badge ? (
                          <span className="mt-0.5 block text-[0.625rem] text-primary">
                            {option.badge}
                          </span>
                        ) : null}
                      </button>
                    ))}
                  </div>
                </div>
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
                {plan.id === "free" ? (
                  <Button type="button" size="sm" variant="outline" className="w-full" disabled>
                    {isIncluded ? "Included in your plan" : isCurrent ? "Current plan" : "Free"}
                  </Button>
                ) : isCurrent && plan.id === "builder" ? (
                  <Button type="button" size="sm" variant="outline" className="w-full" disabled>
                    Current plan
                  </Button>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant={featured ? "default" : "outline"}
                    className="w-full"
                    disabled={pendingProductId !== null}
                    onClick={() => productId && start(productId)}
                  >
                    {busy ? (
                      <Loader2 className="animate-spin" aria-hidden="true" />
                    ) : (
                      <ShieldCheck aria-hidden="true" />
                    )}
                    {busy
                      ? "Opening checkout…"
                      : plan.id === "flex"
                        ? "Buy Flex pack"
                        : "Start Builder"}
                    {!busy ? <ArrowRight className="ml-auto" aria-hidden="true" /> : null}
                  </Button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      <div className="mt-5 flex flex-col gap-2 text-xs leading-relaxed text-muted-foreground">
        <p>
          Signed in as a <span className="text-foreground">{PLAN_LABELS[currentPlan]}</span>{" "}
          user. Flex is a one-time pack: extra project slots stay, Flex benefits last 30
          days. Builder renews monthly or annually until you cancel.
        </p>
        <p className="inline-flex items-start gap-2">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          <span>
            Checkout, taxes and receipts are handled by Paddle as merchant of record.
            Available payment methods depend on your region.
          </span>
        </p>
        {!available ? (
          <p className="text-[#ffd57a]">
            Early access beta — paid checkout opens soon. Click{" "}
            <span className="text-foreground">Buy Flex pack</span> or{" "}
            <span className="text-foreground">Start Builder</span> to share quick
            pricing feedback, or email{" "}
            <a
              href="mailto:support@gekonstruct.dev"
              className="text-primary underline-offset-4 hover:underline"
            >
              support@gekonstruct.dev
            </a>
            .
          </p>
        ) : null}
      </div>

      <PricingSurveyDialog
        productId={surveyProductId}
        signedIn={signedIn}
        onClose={() => setSurveyProductId(null)}
      />
    </div>
  );
}
