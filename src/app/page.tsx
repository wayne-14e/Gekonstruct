import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, BookOpenCheck, Bug, Check, Network } from "lucide-react";
import { AppHeader, HeaderLink } from "@/components/app/app-header";
import { SiteFooter } from "@/components/app/site-footer";
import { PricingSection } from "@/components/billing/pricing-section";
import { GekoAvatar } from "@/components/brand/geko-avatar";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/session";
import { getDictionary } from "@/lib/i18n";
import { LocaleProvider } from "@/lib/i18n/client";
import { getRequestLocale } from "@/lib/i18n/server";

const PATHWAYS = [
  {
    icon: BookOpenCheck,
    key: "foundations",
    meta: ["meta1", "meta2", "meta3"],
    tone: {
      tile: "border-[#1e5033] bg-[#0e2a1c] text-[#5be000]",
      chip: "border-[#1e5033] bg-[#0e2a1c] text-[#8ce85f]",
    },
  },
  {
    icon: Bug,
    key: "debug",
    meta: ["meta1", "meta2", "meta3"],
    tone: {
      tile: "border-[#584211] bg-[#2b1f06] text-[#ffc53d]",
      chip: "border-[#584211] bg-[#2b1f06] text-[#ffd57a]",
    },
  },
  {
    icon: Network,
    key: "map",
    meta: ["meta1", "meta2", "meta3"],
    tone: {
      tile: "border-[#155149] bg-[#0b2b2b] text-[#2dd4bf]",
      chip: "border-[#155149] bg-[#0b2b2b] text-[#7ce7d8]",
    },
  },
] as const;

const STEP_KEYS = ["step1", "step2", "step3", "step4"] as const;

// The IndieTools and Fazier badges ship without frames, so both sit on the same elevated
// plate to stay legible against the page background. The Product Hunt badge is light-themed
// with its own white card and coral border, so it renders directly instead of on a plate.
const BADGE_LINK_CLASS =
  "inline-flex rounded-xl border border-[#2e3d52] bg-[#1a2230] p-1.5 shadow-[0_14px_28px_-22px_rgba(0,0,0,0.95)] transition-transform hover:-translate-y-0.5 hover:border-[#3f5570] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring";

const LIGHT_BADGE_LINK_CLASS =
  "inline-flex overflow-hidden rounded-[10px] shadow-[0_14px_28px_-22px_rgba(0,0,0,0.95)] transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring";

export default async function LandingPage() {
  const user = await getCurrentUser();

  // Signed-in visitors only ever see their dashboard; the landing page is a signed-out
  // surface, and "Back to the landing page" from /login only works after signing out.
  if (user) redirect("/dashboard");

  const lang = await getRequestLocale();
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
            <>
              <HeaderLink href="#pathways">{t("nav.pathways")}</HeaderLink>
              <HeaderLink href="#how">{t("nav.howItWorks")}</HeaderLink>
              <HeaderLink href="#pricing">{t("nav.pricing")}</HeaderLink>
            </>
          }
        />

        <main id="main" className="flex-1">
          {/* Hero */}
          <section className="relative overflow-hidden border-b border-border/70">
            <div className="field-grid absolute inset-0 -z-20 opacity-70 [mask-image:radial-gradient(ellipse_at_top,black,transparent_78%)]" />
            <div
              className="absolute inset-0 -z-10 bg-[radial-gradient(720px_420px_at_12%_-15%,rgba(91,224,0,0.16),transparent_70%),radial-gradient(600px_380px_at_92%_110%,rgba(45,212,191,0.10),transparent_70%)]"
              aria-hidden="true"
            />

            <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
              <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
                <p className="animate-rise inline-flex items-center gap-2 rounded-full border border-border bg-secondary/80 px-3 py-1">
                  <span className="relative flex size-1.5">
                    <span className="absolute inline-flex size-full rounded-full bg-primary opacity-60" />
                    <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
                  </span>
                  <span className="label-mono !text-[#a9bccb]">{t("landing.hero.badge")}</span>
                </p>

                <h1 className="animate-rise mt-5 text-[clamp(2.35rem,8.2vw,5.4rem)] leading-[0.94] tracking-[-0.045em] [animation-delay:60ms]">
                  <span className="block">{t("landing.hero.title1")}</span>
                  <span className="relative mx-auto mt-1 block w-fit">
                    {t("landing.hero.title2")}
                    <span
                      className="skin-gradient absolute inset-x-0 -bottom-1.5 h-2 rounded-full opacity-90"
                      aria-hidden="true"
                    />
                  </span>
                </h1>

                <p className="animate-rise mt-6 max-w-xl text-[1.0625rem] leading-relaxed text-muted-foreground [animation-delay:120ms]">
                  {t("landing.hero.body")}
                </p>

                <div className="animate-rise mt-8 flex flex-col gap-3 sm:flex-row [animation-delay:180ms]">
                  <Button asChild size="lg">
                    <Link href="/login">
                      {t("landing.hero.cta")}
                      <ArrowRight aria-hidden="true" />
                    </Link>
                  </Button>
                  <Button asChild size="lg" variant="outline">
                    <Link href="#pathways">{t("landing.hero.secondary")}</Link>
                  </Button>
                </div>

                <p className="animate-rise mt-6 font-mono text-[0.6875rem] leading-relaxed text-[#7a8a99] tracking-[0.04em] sm:text-xs [animation-delay:240ms]">
                  {t("landing.hero.footnote")}
                </p>
              </div>

              <div className="mt-12 sm:mt-14">
                <HeroTerminal lang={lang} />
              </div>
            </div>
          </section>

          {/* Pathways */}
          <section
            id="pathways"
            className="scroll-mt-20 border-b border-border/70 py-16 sm:py-20"
          >
            <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="label-mono">{t("landing.pathways.eyebrow")}</p>
                  <h2 className="mt-2 text-3xl tracking-[-0.035em] sm:text-4xl">
                    {t("landing.pathways.title")}
                  </h2>
                  <p className="mt-2 max-w-lg text-muted-foreground">
                    {t("landing.pathways.body")}
                  </p>
                </div>
                <p className="font-mono text-[0.6875rem] tracking-[0.12em] text-muted-foreground uppercase">
                  {t("landing.pathways.note")}
                </p>
              </div>

              <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
                {PATHWAYS.map((p) => {
                  const name = t(`landing.pathway.${p.key}.name`);
                  return (
                    <article
                      key={p.key}
                      className="group relative flex flex-col rounded-2xl border border-border bg-card p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#3a4b61] hover:shadow-[0_24px_44px_-32px_rgba(91,224,0,0.45)]"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`grid size-9 place-items-center rounded-lg border ${p.tone.tile}`}
                        >
                          <p.icon className="size-[18px]" aria-hidden="true" />
                        </span>
                        <h3 className="text-lg font-semibold tracking-[-0.02em]">{name}</h3>
                      </div>
                      <p className="mt-4 text-sm font-semibold text-foreground">
                        {t(`landing.pathway.${p.key}.line`)}
                      </p>
                      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                        {t(`landing.pathway.${p.key}.detail`)}
                      </p>
                      <ul className="mt-auto flex flex-wrap gap-1.5 border-t border-border/70 pt-4">
                        {p.meta.map((meta) => {
                          const label = t(`landing.pathway.${p.key}.${meta}`);
                          return (
                            <li
                              key={meta}
                              className={`rounded-md border px-2 py-0.5 font-mono text-[0.6875rem] ${p.tone.chip}`}
                            >
                              {label}
                            </li>
                          );
                        })}
                      </ul>
                    </article>
                  );
                })}
              </div>
            </div>
          </section>

          {/* How it works */}
          <section id="how" className="scroll-mt-20 py-16 sm:py-20">
            <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-[0.8fr_1.2fr]">
              <div>
                <p className="label-mono">{t("landing.how.eyebrow")}</p>
                <h2 className="mt-2 text-3xl tracking-[-0.035em] sm:text-4xl">
                  {t("landing.how.title")}
                </h2>
                <p className="mt-2 max-w-sm text-muted-foreground">
                  {t("landing.how.body")}
                </p>
                <div className="mt-6 rounded-xl border border-border bg-[#0e141b] p-4">
                  <p className="label-mono">{t("landing.how.limits")}</p>
                  <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                    {[
                      t("landing.how.limit1"),
                      t("landing.how.limit2"),
                      t("landing.how.limit3"),
                    ].map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <Check
                          className="mt-0.5 size-4 shrink-0 text-primary"
                          aria-hidden="true"
                        />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {STEP_KEYS.map((step, index) => (
                  <li
                    key={step}
                    className="rounded-xl border border-border bg-card p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] transition-colors hover:border-[#3a4b61]"
                  >
                    <span className="font-mono text-xs font-semibold text-primary">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <h3 className="mt-2 text-base font-semibold tracking-[-0.02em]">
                      {t(`landing.${step}.title`)}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                      {t(`landing.${step}.body`)}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          </section>

          {/* Pricing */}
          <PricingSection />

          {/* Closing CTA */}
          <section className="py-16 sm:py-20">
            <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
              <div className="relative overflow-hidden rounded-2xl border border-[#1e5033] bg-[#0c1a12] p-6 sm:p-8">
                <div
                  className="absolute inset-0 -z-10 bg-[radial-gradient(560px_280px_at_8%_0%,rgba(91,224,0,0.18),transparent_70%)]"
                  aria-hidden="true"
                />
                <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-4">
                    <GekoAvatar mood="calm" size="lg" />
                    <div>
                      <h2 className="text-2xl tracking-[-0.03em]">
                        {t("landing.closing.title")}
                      </h2>
                      <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-muted-foreground">
                        {t("landing.closing.body")}
                      </p>
                    </div>
                  </div>
                  <Button asChild size="lg">
                    <Link href="/login">
                      {t("landing.closing.cta")}
                      <ArrowRight aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              </div>

              {/* The IndieTools PNG is borderless black and would vanish into the page, so the
                  two dark badges share one elevated plate. Product Hunt is light-themed and
                  carries its own white card, so it sits directly on the background. */}
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3 sm:mt-8">
                {/* eslint-disable @next/next/no-img-element -- third-party static badge images; not worth remote-pattern config or image optimisation */}
                <a
                  href="https://www.producthunt.com/products/gekonstruct?embed=true&utm_source=badge-featured&utm_medium=badge&utm_campaign=badge-gekonstruct"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={LIGHT_BADGE_LINK_CLASS}
                >
                  <img
                    src="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1340034&theme=light&t=1797480132579"
                    alt={t("landing.badge.producthunt")}
                    width={250}
                    height={54}
                    loading="lazy"
                    decoding="async"
                    className="block h-auto w-[250px]"
                  />
                </a>
                <a
                  href="https://www.indietools.app/products/gekonstruct"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={BADGE_LINK_CLASS}
                >
                  <img
                    src="https://www.indietools.app/badges/listed-on-indietools-dark.png"
                    alt={t("landing.badge.indie")}
                    width={176}
                    height={56}
                    loading="lazy"
                    decoding="async"
                    className="block h-14 w-auto rounded-lg"
                  />
                </a>
                <a
                  href="https://fazier.com/launches/gekonstruct.dev"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={BADGE_LINK_CLASS}
                >
                  <img
                    src="https://fazier.com/api/v1//public/badges/launch_badges.svg?badge_type=featured&theme=dark"
                    alt={t("landing.badge.fazier")}
                    width={250}
                    height={59}
                    loading="lazy"
                    decoding="async"
                    className="block h-auto w-[250px]"
                  />
                </a>
                {/* eslint-enable @next/next/no-img-element */}
              </div>
            </div>
          </section>
        </main>

        <SiteFooter />
      </div>
    </LocaleProvider>
  );
}

const PIPELINE_ROWS = [
  { label: "ingest", value: "landing.terminal.ingest" },
  { label: "stack", value: "landing.terminal.stack" },
  { label: "architecture", value: "landing.terminal.architecture" },
  { label: "lessons", value: "landing.terminal.lessons" },
] as const;

function HeroTerminal({ lang }: { lang: "en" | "ru" }) {
  const { t } = getDictionary(lang);

  return (
    <div className="animate-rise relative [animation-delay:150ms]">
      <div className="overflow-hidden rounded-2xl border border-border bg-[#0c1219] shadow-[0_40px_90px_-50px_rgba(0,0,0,1)]">
        <div className="flex items-center gap-2 border-b border-border bg-[#101821] px-4 py-3">
          <span className="flex gap-1.5" aria-hidden="true">
            <span className="size-3 rounded-full border border-black/20 bg-[#ff5f57]" />
            <span className="size-3 rounded-full border border-black/20 bg-[#febc2e]" />
            <span className="size-3 rounded-full border border-black/20 bg-[#28c840]" />
          </span>
          <span className="ml-2 font-mono text-xs text-muted-foreground">
            geko — pipeline
          </span>
          <span className="path-chip ml-auto">you/your-app</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="px-4 py-5 font-mono text-[0.8125rem] leading-7 sm:px-6 sm:py-6 sm:text-sm">
            <p className="text-[#7a8a99]">
              <span className="text-primary">$</span> {t("landing.terminal.command")}
            </p>
            <ul className="mt-2 space-y-1">
              {PIPELINE_ROWS.map((row) => (
                <li key={row.label} className="flex items-start gap-2">
                  <Check
                    className="mt-1.5 size-3.5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span className="text-[#a9bccb]">
                    <span className="text-foreground">{row.label}</span>
                    <span className="text-[#4d5b6b]"> · </span>
                    {t(row.value)}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[#7a8a99]">
              <span className="text-primary">→</span> {t("landing.terminal.ready")}
            </p>
          </div>

          <div className="flex items-start gap-3 border-t border-border bg-card px-4 py-5 sm:px-6 lg:items-center lg:border-t-0 lg:border-l">
            <GekoAvatar mood="encouraging" size="sm" />
            <p className="text-sm leading-relaxed">
              <span className="font-mono text-[0.625rem] tracking-[0.14em] text-muted-foreground uppercase">
                geko
              </span>
              <span className="mt-1 block">{t("landing.terminal.geko")}</span>
            </p>
          </div>
        </div>
      </div>

      <p className="mt-3 text-center font-mono text-[0.6875rem] tracking-[0.1em] text-[#5c6b7a] uppercase">
        {t("landing.terminal.sample")}
      </p>
    </div>
  );
}
