"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  type ReactNode,
} from "react";
import { getDictionary, type Translator } from "@/lib/i18n";
import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/types";

const LocaleContext = createContext<Locale>(DEFAULT_LOCALE);

/**
 * Hydrated from a server layout. Client components read the same alphabet from here,
 * so no page has to thread a `language` prop through its component tree.
 */
export function LocaleProvider({ lang, children }: { lang: Locale; children: ReactNode }) {
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  return <LocaleContext.Provider value={lang}>{children}</LocaleContext.Provider>;
}

export function useLocale(): Locale {
  return useContext(LocaleContext);
}

export function useTranslation(): Translator {
  const lang = useLocale();
  return useMemo(() => getDictionary(lang), [lang]);
}
