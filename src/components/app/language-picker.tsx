"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { setPreferredLanguageAction } from "@/app/actions/profile";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useTranslation } from "@/lib/i18n/client";
import type { Locale } from "@/lib/i18n/types";
import { cn } from "@/lib/utils";

const OPTIONS: Array<{ locale: Locale; titleKey: "language.english" | "language.russian"; descriptionKey: "language.englishDescription" | "language.russianDescription" }> = [
  {
    locale: "en",
    titleKey: "language.english",
    descriptionKey: "language.englishDescription",
  },
  {
    locale: "ru",
    titleKey: "language.russian",
    descriptionKey: "language.russianDescription",
  },
];

/**
 * Non-dismissible first-login language picker (BLUEPRINT: no English-only onboarding).
 * It stays open until `users/{uid}.preferredLanguage` is written, then the layout
 * re-renders without it.
 */
export function LanguagePicker() {
  const { t } = useTranslation();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useState<Locale | null>(null);
  const [error, setError] = useState<string | null>(null);

  function choose(locale: Locale) {
    if (pending) return;
    setSelected(locale);
    setError(null);

    startTransition(async () => {
      const result = await setPreferredLanguageAction(locale);
      if (!result.ok) {
        setSelected(null);
        setError(t("language.saveFailed"));
        return;
      }
      router.refresh();
    });
  }

  return (
    <Dialog open>
      <DialogContent
        showCloseButton={false}
        onEscapeKeyDown={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
        className="sm:max-w-md"
      >
        <DialogHeader>
          <p className="label-mono">{t("language.modalHint")}</p>
          <DialogTitle className="text-xl">{t("language.modalTitle")}</DialogTitle>
          <DialogDescription className="leading-relaxed">
            {t("language.modalBody")}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-2">
          {OPTIONS.map((option) => {
            const active = selected === option.locale;
            return (
              <button
                key={option.locale}
                type="button"
                lang={option.locale}
                disabled={pending}
                onClick={() => choose(option.locale)}
                className={cn(
                  "flex items-start justify-between gap-3 rounded-xl border p-4 text-left transition-colors",
                  active
                    ? "border-primary/60 bg-primary/10"
                    : "border-border bg-secondary/40 hover:border-primary/40 hover:bg-secondary",
                )}
              >
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-foreground">
                    {t(option.titleKey)}
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                    {t(option.descriptionKey)}
                  </span>
                </span>
                <span
                  className={cn(
                    "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border",
                    active
                      ? "border-primary bg-primary text-[#0b0f14]"
                      : "border-border text-transparent",
                  )}
                  aria-hidden="true"
                >
                  <Check className="size-3" />
                </span>
              </button>
            );
          })}
        </div>

        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
