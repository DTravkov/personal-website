import { locales, type Locale } from "./types";

export const localeStorageKey = "personal-website.locale";

export function isLocale(value: string | null): value is Locale {
  return value !== null && locales.includes(value as Locale);
}
