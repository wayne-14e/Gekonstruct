"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { setGuestLanguageAction } from "@/app/actions/locale";
import { setPreferredLanguageAction } from "@/app/actions/profile";
import { useTranslation } from "@/lib/i18n/client";
import { LOCALES, type Locale } from "@/lib/i18n/types";
import { cn } from "@/lib/utils";

const LABELS: Record<Locale, string> = { en: "EN", ru: "RU" };

/**
 * Compact `EN | RU` segmented control. Signed-in users persist `preferredLanguage` on
 * `users/{uid}`; signed-out visitors only get the `geko_locale` cookie.
 */
export function LanguageToggle({
  signedIn = false,
  className,
}: {
  signedIn?: boolean;
  className?: string;
}) {
  const { lang, t } = useTranslation();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function choose(next: Locale) {
    if (next === lang || pending) return;

    startTransition(async () => {
      const result = signedIn
        ? await setPreferredLanguageAction(next)
        : await setGuestLanguageAction(next);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div
      role="group"
      aria-label={t("common.language")}
      className={cn(
        "inline-flex h-8 items-center rounded-md border border-border bg-secondary/70 p-0.5",
        className,
      )}
    >
      {LOCALES.map((locale) => {
        const active = locale === lang;
        return (
          <button
            key={locale}
            type="button"
            lang={locale}
            aria-pressed={active}
            aria-label={t("language.switchTo", {
              language: locale === "en" ? t("language.english") : t("language.russian"),
            })}
            disabled={pending}
            onClick={() => choose(locale)}
            className={cn(
              "h-7 rounded px-2 font-mono text-[0.6875rem] font-semibold tracking-[0.06em] transition-colors disabled:opacity-60",
              active
                ? "bg-card text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {LABELS[locale]}
          </button>
        );
      })}
    </div>
  );
}
