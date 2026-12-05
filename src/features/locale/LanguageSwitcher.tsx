"use client";

import { useState } from "react";
import { getDictionary } from "@/shared/i18n/dictionaries";
import { locales } from "@/shared/i18n/types";
import { useLocale } from "./LocaleProvider";
import styles from "./locale.module.css";

export function LanguageSwitcher() {
  const { dictionary, locale, setLocale } = useLocale();
  const [announcement, setAnnouncement] = useState("");

  function handleLocaleChange(nextLocale: (typeof locales)[number]) {
    if (nextLocale === locale) {
      return;
    }

    const nextDictionary = getDictionary(nextLocale);

    setAnnouncement(
      nextDictionary.languageSwitcher.announcement.replace(
        "{language}",
        nextDictionary.languages[nextLocale],
      ),
    );
    setLocale(nextLocale);
  }

  return (
    <div className={styles.switcher}>
      <span className={styles.label} id="language-switcher-label">
        {dictionary.languageSwitcher.label}
      </span>
      <div
        aria-labelledby="language-switcher-label"
        className={styles.controls}
        role="group"
      >
        {locales.map((availableLocale) => (
          <button
            aria-pressed={locale === availableLocale}
            className={styles.button}
            key={availableLocale}
            lang={availableLocale}
            onClick={() => handleLocaleChange(availableLocale)}
            type="button"
          >
            {availableLocale.toUpperCase()}
          </button>
        ))}
      </div>
      <p aria-live="polite" className={styles.announcement} role="status">
        {announcement}
      </p>
    </div>
  );
}
