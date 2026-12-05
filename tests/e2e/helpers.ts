import type { Page } from "@playwright/test";
import en from "../../src/shared/i18n/locales/en.json";
import kk from "../../src/shared/i18n/locales/kk.json";
import ru from "../../src/shared/i18n/locales/ru.json";

export const dictionaries = { en, ru, kk };
export type LocaleCode = keyof typeof dictionaries;
export const localeCodes: LocaleCode[] = ["en", "ru", "kk"];

export const localeStorageKey = "personal-website.locale";

/** Opens a page with a chosen language already saved, as a returning visitor. */
export async function openInLocale(
  page: Page,
  path: string,
  locale: LocaleCode,
) {
  await page.addInitScript(
    ([key, value]) => window.localStorage.setItem(key, value),
    [localeStorageKey, locale],
  );
  await page.goto(path);
  await page.waitForFunction(
    (code) => document.documentElement.lang === code,
    locale,
  );
}

/** Switches the language through the visible buttons. */
export async function chooseLanguage(page: Page, locale: LocaleCode) {
  await page.locator(`header button[lang="${locale}"]`).click();
  await page.waitForFunction(
    (code) => document.documentElement.lang === code,
    locale,
  );
}

/** Collects uncaught page errors for the whole test. */
export function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}
