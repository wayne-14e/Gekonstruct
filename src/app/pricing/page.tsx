import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { AppHeader, HeaderLink } from "@/components/app/app-header";
import { AppNav } from "@/components/app/app-nav";
import { SiteFooter } from "@/components/app/site-footer";
import { PricingCheckout } from "@/components/billing/pricing-checkout";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/session";
import { getUserProfile } from "@/lib/auth/users";
import { isPaddleConfigured } from "@/lib/billing/providers";
import { effectivePlan, planUntil } from "@/lib/domain/user";

export const metadata: Metadata = {
  title: "Plans and pricing",
  description:
    "Gekonstruct plans: Free, Flex one-time project packs and Builder for AI agents. Secure checkout by Paddle.",
};

type Notice = { tone: "success" | "warning" | "error"; text: string } | null;

function noticeFor(checkout: string | undefined): Notice {
  if (!checkout) return null;

  switch (checkout) {
    case "success":
      return {
        tone: "success",
        text: "Checkout complete. Paddle is confirming the payment; your plan updates as soon as the webhook is processed — refresh in a moment if the badge still shows the old plan.",
      };
    case "cancelled":
      return {
        tone: "warning",
        text: "Checkout was cancelled. No charge was made.",
      };
    case "error":
      return {
        tone: "error",
        text: "Checkout could not be confirmed. If you were charged, contact support and we will fix it.",
      };
    default:
      return null;
  }
}

export default async function PricingPage({
  searchParams,
}: {
  searchParams: Promise<{ checkout?: string }>;
}) {
  const [user, params] = await Promise.all([getCurrentUser(), searchParams]);
  const profile = user ? await getUserProfile(user.uid) : null;
  const plan = effectivePlan(profile);
  const until = planUntil(profile);

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2 focus:text-sm focus:shadow"
      >
        Skip to content
      </a>

      <AppHeader
        user={user}
        nav={
          user ? (
            <AppNav />
          ) : (
            <>
              <HeaderLink href="/#pathways">Pathways</HeaderLink>
              <HeaderLink href="/#how">How it works</HeaderLink>
              <HeaderLink href="/pricing" active>
                Pricing
              </HeaderLink>
            </>
          )
        }
        plan={plan}
      />

      <main id="main" className="flex-1">
        <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="label-mono">Plans</p>
              <h1 className="mt-2 text-3xl sm:text-4xl">
                Pick the depth that fits the repo.
              </h1>
              <p className="mt-2 max-w-2xl text-muted-foreground">
                Flex is a one-time project pack with 30 days of benefits. Builder is a
                subscription for people who want the map, the lessons and a CONTEXT.md for
                their coding agent.
              </p>
            </div>
            <span className="inline-flex items-center gap-2 rounded-md border border-border bg-secondary px-2.5 py-1.5 font-mono text-[0.6875rem] tracking-[0.08em] text-muted-foreground uppercase">
              <ShieldCheck className="size-3.5 text-primary" aria-hidden="true" />
              secure checkout by Paddle
            </span>
          </div>

          <div className="mt-8">
            <PricingCheckout
              signedIn={Boolean(user)}
              currentPlan={plan}
              currentPlanUntil={until}
              extraProjectSlots={profile?.extraProjectSlots ?? 0}
              paddleCustomerId={profile?.paddleCustomerId ?? null}
              available={isPaddleConfigured()}
              notice={noticeFor(params.checkout)}
            />
          </div>

          {!user ? (
            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5">
              <p className="text-sm text-muted-foreground">
                Sign in to buy a plan — checkout is tied to your Gekonstruct account.
              </p>
              <Button asChild>
                <Link href={`/login?next=${encodeURIComponent("/pricing")}`}>
                  Sign in to continue
                </Link>
              </Button>
            </div>
          ) : null}

          <div className="mt-6 flex flex-wrap gap-4 text-xs text-muted-foreground">
            <Link
              href={user ? "/dashboard" : "/"}
              className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              {user ? "Back to dashboard" : "Back to home"}
            </Link>
            <span>
              Questions about a charge? Email{" "}
              <a
                href="mailto:support@gekonstruct.dev"
                className="text-primary underline-offset-4 hover:underline"
              >
                support@gekonstruct.dev
              </a>
              .
            </span>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
