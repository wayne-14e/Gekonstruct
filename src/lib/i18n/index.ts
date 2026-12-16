import { en, type Dictionary, type MessageKey } from "@/lib/i18n/en";
import { ru } from "@/lib/i18n/ru";
import { intlLocale, type Locale } from "@/lib/i18n/types";

export type { MessageKey } from "@/lib/i18n/en";
export type { Locale } from "@/lib/i18n/types";

const DICTIONARIES: Record<Locale, Dictionary> = { en, ru };

export type TranslateVars = Record<string, string | number>;
export type Translate = (key: MessageKey, vars?: TranslateVars) => string;

/** Keys that have `.one` / `.few` / `.many` variants. */
export type CountKey = MessageKey extends infer K
  ? K extends string
    ? K extends `${infer Base}.one`
      ? Base
      : never
    : never
  : never;

export type TranslateCount = (base: CountKey, count: number, vars?: TranslateVars) => string;

export type Translator = {
  lang: Locale;
  t: Translate;
  tCount: TranslateCount;
};

export function interpolate(template: string, vars?: TranslateVars): string {
  if (!vars) return template;

  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = vars[name];
    return value === undefined ? match : String(value);
  });
}

/** Pick the correct plural form for `count` in this locale. */
export function pluralKey(
  locale: Locale,
  base: string,
  count: number,
): `${string}.one` | `${string}.few` | `${string}.many` {
  const rule = new Intl.PluralRules(intlLocale(locale)).select(count);
  const suffix = rule === "one" ? "one" : rule === "few" ? "few" : "many";
  return `${base}.${suffix}` as `${string}.${typeof suffix}`;
}

export function getDictionary(locale: Locale): Translator {
  const dictionary = DICTIONARIES[locale] ?? en;

  const t: Translate = (key, vars) =>
    interpolate(dictionary[key] ?? en[key] ?? String(key), vars);

  const tCount: TranslateCount = (base, count, vars) => {
    const key = pluralKey(locale, base, count) as MessageKey;
    return t(key, { count, ...vars });
  };

  return { lang: locale, t, tCount };
}
