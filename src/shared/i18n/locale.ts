import { locales, type Locale } from "./types";

export const localeStorageKey = "personal-website.locale";

export function isLocale(value: string | null): value is Locale {
  return value !== null && locales.includes(value as Locale);
}

/** Short badge printed on the language buttons. */
export const localeBadge: Record<Locale, string> = {
  ru: "РУС",
  en: "ENG",
  kk: "ҚАЗ",
};
