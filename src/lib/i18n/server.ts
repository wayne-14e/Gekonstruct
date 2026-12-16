import "server-only";

import { cookies } from "next/headers";
import { cache } from "react";
import { getDictionary, type Translator } from "@/lib/i18n";
import { LOCALE_COOKIE, resolveLocale, type Locale } from "@/lib/i18n/types";

/** Cookie-only locale for signed-out surfaces and as the signed-in fallback. */
export const getRequestLocale = cache(async (): Promise<Locale> => {
  const store = await cookies();
  return resolveLocale(store.get(LOCALE_COOKIE)?.value);
});

/** User preference wins over the cookie; both fall back to English. */
export async function getLocaleForUser(
  preferredLanguage: Locale | null | undefined,
): Promise<Locale> {
  if (preferredLanguage) return preferredLanguage;
  return getRequestLocale();
}

export async function getServerTranslator(): Promise<Translator> {
  return getDictionary(await getRequestLocale());
}
