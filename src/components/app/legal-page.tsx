import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AppHeader, HeaderLink } from "@/components/app/app-header";
import { AppNav } from "@/components/app/app-nav";
import { SiteFooter } from "@/components/app/site-footer";
import { getCurrentUser } from "@/lib/auth/session";
import { getUserProfile } from "@/lib/auth/users";
import { effectivePlan } from "@/lib/domain/user";

export type LegalSection = {
  heading: string;
  paragraphs: string[];
};

export async function LegalPage({
  eyebrow,
  title,
  updatedAt,
  summary,
  sections,
}: {
  eyebrow: string;
  title: string;
  updatedAt: string;
  summary: string;
  sections: LegalSection[];
}) {
  const user = await getCurrentUser();
  const profile = user ? await getUserProfile(user.uid) : null;
  const plan = effectivePlan(profile);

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
              <HeaderLink href="/pricing">Pricing</HeaderLink>
            </>
          )
        }
        plan={plan}
      />

      <main id="main" className="flex-1">
        <article className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
          <p className="label-mono">{eyebrow}</p>
          <h1 className="mt-2 text-3xl tracking-[-0.035em] sm:text-4xl">{title}</h1>
          <p className="mt-2 font-mono text-xs text-muted-foreground">
            Last updated: {updatedAt}
          </p>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">
            {summary}
          </p>

          <div className="mt-8 space-y-6">
            {sections.map((section) => (
              <section
                key={section.heading}
                className="rounded-2xl border border-border bg-card p-5 sm:p-6"
              >
                <h2 className="text-lg font-semibold tracking-[-0.02em]">
                  {section.heading}
                </h2>
                <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted-foreground">
                  {section.paragraphs.map((paragraph, idx) => (
                    <p key={idx}>{paragraph}</p>
                  ))}
                </div>
              </section>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-border/70 pt-6 text-xs text-muted-foreground">
            <Link
              href={user ? "/dashboard" : "/"}
              className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              {user ? "Back to dashboard" : "Back to home"}
            </Link>
            <span>
              Questions? Email{" "}
              <a
                href="mailto:support@gekonstruct.dev"
                className="text-primary underline-offset-4 hover:underline"
              >
                support@gekonstruct.dev
              </a>
            </span>
          </div>
        </article>
      </main>

      <SiteFooter />
    </div>
  );
}
