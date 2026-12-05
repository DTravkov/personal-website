import en from "./locales/en.json";
import kk from "./locales/kk.json";
import ru from "./locales/ru.json";
import { validateDictionaryShape } from "./validateDictionary";
import type { Dictionary, Locale } from "./types";

const dictionaries = { en, ru, kk } satisfies Record<Locale, Dictionary>;

validateDictionaryShape(en, ru, "Russian");
validateDictionaryShape(en, kk, "Kazakh");

export const defaultLocale: Locale = "en";

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}
