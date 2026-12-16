/**
 * Locale primitives shared by server and client code.
 *
 * Gekonstruct does not use `/[locale]` URL segments: auth redirects, Paddle checkout
 * return URLs and webhooks stay untouched. The active language is resolved from the
 * signed-in user's `preferredLanguage`, then the `geko_locale` cookie, then English.
 */
export const LOCALES = ["en", "ru"] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en";

export const LOCALE_COOKIE = "geko_locale";

/** One year: the cookie only mirrors the user's choice between signed-out visits. */
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/** Unknown or missing cookie values fall back to English instead of throwing. */
export function resolveLocale(value: string | null | undefined): Locale {
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

/** Locale-aware `Intl` tag for dates and numbers. */
export function intlLocale(locale: Locale): string {
  return locale === "ru" ? "ru-RU" : "en-US";
}

export const LOCALE_NAMES: Record<Locale, { english: string; native: string }> = {
  en: { english: "English", native: "English" },
  ru: { english: "Russian", native: "Русский" },
};
