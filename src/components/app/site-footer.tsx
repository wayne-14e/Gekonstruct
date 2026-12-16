"use client";

import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { useTranslation } from "@/lib/i18n/client";

function TelegramIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className="size-5"
    >
      <path
        d="M21.7 3.4 18.5 20c-.24 1.08-1.19 1.35-2.06.85l-5.2-3.83-2.51 2.42c-.28.28-.51.51-1.05.51l.38-5.34 9.72-8.79c.42-.38-.09-.59-.65-.22L5.1 13.58.95 12.2c-1.04-.32-1.06-1.04.22-1.54L20.32 2.1c.87-.32 1.63.21 1.38 1.3Z"
        fill="currentColor"
      />
    </svg>
  );
}

function LinkedInIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className="size-5"
    >
      <path
        d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14Zm-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75ZM6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68Zm1.39 9.94v-8.37H5.5v8.37h2.77Z"
        fill="currentColor"
      />
    </svg>
  );
}

const SOCIAL_LINK_CLASS =
  "inline-flex min-h-10 items-center gap-2 rounded-lg border-2 border-[#5be000] bg-[#5be000] px-2 py-2 font-mono text-xs font-bold text-[#0b0f14] shadow-[3px_3px_0_rgba(91,224,0,0.22)] transition-transform hover:-translate-y-0.5 hover:bg-[#74ef18] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring";

export function SiteFooter() {
  const { t } = useTranslation();

  return (
    <footer className="mt-auto border-t border-border/70 py-8">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-center gap-3">
          <Logo showWordmark={false} />
          <span>{t("footer.tagline")}</span>
        </div>
        <div className="flex flex-col items-start gap-3 sm:items-end">
          <nav
            aria-label={t("footer.legal")}
            className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs"
          >
            <Link href="/pricing" className="transition-colors hover:text-foreground">
              {t("footer.pricing")}
            </Link>
            <Link href="/terms" className="transition-colors hover:text-foreground">
              {t("footer.terms")}
            </Link>
            <Link href="/privacy" className="transition-colors hover:text-foreground">
              {t("footer.privacy")}
            </Link>
            <Link href="/refund" className="transition-colors hover:text-foreground">
              {t("footer.refund")}
            </Link>
            <a
              href="mailto:support@gekonstruct.dev"
              className="text-primary underline-offset-4 hover:underline"
            >
              support@gekonstruct.dev
            </a>
          </nav>
          <nav aria-label={t("footer.social")} className="flex items-center gap-2">
            <a
              aria-label={t("footer.linkedin")}
              className={SOCIAL_LINK_CLASS}
              href="https://www.linkedin.com/company/gekonstruct/"
              target="_blank"
              rel="noopener noreferrer"
            >
              <LinkedInIcon />
            </a>
            <a
              aria-label={t("footer.telegram")}
              className={SOCIAL_LINK_CLASS}
              href="https://t.me/gekonstruct"
              target="_blank"
              rel="noopener noreferrer"
            >
              <TelegramIcon />
            </a>
          </nav>
        </div>
      </div>
    </footer>
  );
}
