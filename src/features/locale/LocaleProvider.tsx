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

    const apply = () => {
      if (document.title !== title) document.title = title;
      document.querySelectorAll('meta[name="description"]').forEach((meta) => {
        if (meta.getAttribute("content") !== description) {
          meta.setAttribute("content", description);
        }
      });
    };
    apply();

    // The framework renders the English metadata during hydration and can
    // replace it after this effect ran; keep the translated values in place.
    const observer = new MutationObserver(apply);
    observer.observe(document.head, {
      attributes: true,
      characterData: true,
      childList: true,
      subtree: true,
    });
    return () => observer.disconnect();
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
