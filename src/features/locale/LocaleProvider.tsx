"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { defaultLocale, getDictionary } from "@/shared/i18n/dictionaries";
import { isLocale, localeStorageKey } from "@/shared/i18n/locale";
import type { Dictionary, Locale } from "@/shared/i18n/types";

type LocaleContextValue = {
  dictionary: Dictionary;
  locale: Locale;
  setLocale: (locale: Locale) => void;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({
  children,
}: Readonly<{ children: ReactNode }>) {
  const [locale, updateLocale] = useState<Locale>(defaultLocale);

  useEffect(() => {
    const animationFrame = window.requestAnimationFrame(() => {
      const storedLocale = window.localStorage.getItem(localeStorageKey);

      if (isLocale(storedLocale)) {
        updateLocale(storedLocale);
      }
    });

    return () => window.cancelAnimationFrame(animationFrame);
  }, []);

  const dictionary = getDictionary(locale);
  const pathname = usePathname();
  const { title, description } = pathname.startsWith("/privacy")
    ? dictionary.privacy.metadata
    : dictionary.metadata;

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = title;

    document
      .querySelector('meta[name="description"]')
      ?.setAttribute("content", description);
  }, [description, locale, title]);

  const setLocale = useCallback((nextLocale: Locale) => {
    window.localStorage.setItem(localeStorageKey, nextLocale);
    updateLocale(nextLocale);
  }, []);

  const value = useMemo(
    () => ({ dictionary, locale, setLocale }),
    [dictionary, locale, setLocale],
  );

  return (
    <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
  );
}

export function useLocale(): LocaleContextValue {
  const context = useContext(LocaleContext);

  if (context === null) {
    throw new Error("useLocale must be used within LocaleProvider.");
  }

  return context;
}
