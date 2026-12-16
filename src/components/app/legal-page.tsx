import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AppHeader, HeaderLink } from "@/components/app/app-header";
import { AppNav } from "@/components/app/app-nav";
import { SiteFooter } from "@/components/app/site-footer";
import { getCurrentUser } from "@/lib/auth/session";
import { getUserProfile } from "@/lib/auth/users";
import { effectivePlan } from "@/lib/domain/user";
import { getDictionary } from "@/lib/i18n";
import { LocaleProvider } from "@/lib/i18n/client";
import { getLocaleForUser } from "@/lib/i18n/server";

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
  const lang = await getLocaleForUser(profile?.preferredLanguage);
  const { t } = getDictionary(lang);

  return (
    <LocaleProvider lang={lang}>
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2 focus:text-sm focus:shadow"
      >
        {t("common.skipToContent")}
      </a>

      <AppHeader
        user={user}
        nav={
          user ? (
            <AppNav />
          ) : (
            <>
              <HeaderLink href="/#pathways">{t("nav.pathways")}</HeaderLink>
              <HeaderLink href="/#how">{t("nav.howItWorks")}</HeaderLink>
              <HeaderLink href="/pricing">{t("nav.pricing")}</HeaderLink>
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
            {t("legal.updated", { date: updatedAt })}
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
              {user ? t("legal.backDashboard") : t("legal.backHome")}
            </Link>
            <span>
              {t("legal.questions")}{" "}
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
    </LocaleProvider>
  );
}
