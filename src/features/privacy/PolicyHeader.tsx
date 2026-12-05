"use client";

import Link from "next/link";
import { useState } from "react";
import { useLocale } from "@/features/locale/LocaleProvider";
import { localeBadge } from "@/shared/i18n/locale";
import { getDictionary } from "@/shared/i18n/dictionaries";
import { locales, type Locale } from "@/shared/i18n/types";
import styles from "./privacy.module.css";

export function PolicyHeader() {
  const { dictionary, locale, setLocale } = useLocale();
  const [announcement, setAnnouncement] = useState("");

  const changeLocale = (nextLocale: Locale) => {
    if (nextLocale === locale) return;
    const next = getDictionary(nextLocale);
    setAnnouncement(
      next.languageSwitcher.announcement.replace(
        "{language}",
        next.languages[nextLocale],
      ),
    );
    setLocale(nextLocale);
  };

  return (
    <>
      <a className={styles.skipLink} href="#main">
        {dictionary.nav.skipToContent}
      </a>
      <header className={styles.header}>
        <div className={styles.bar}>
          <Link
            className={styles.mark}
            href="/"
            aria-label={`${dictionary.nav.brand}, ${dictionary.privacy.homeLabel}`}
          >
            {dictionary.nav.brand}
          </Link>
          <div
            className={styles.langs}
            role="group"
            aria-label={dictionary.languageSwitcher.label}
          >
            {locales.map((available) => (
              <button
                key={available}
                type="button"
                lang={available}
                aria-label={dictionary.languages[available]}
                aria-pressed={available === locale}
                onClick={() => changeLocale(available)}
              >
                {localeBadge[available]}
              </button>
            ))}
          </div>
          <Link className={styles.back} href="/">
            <span aria-hidden="true">← </span>
            {dictionary.footer.home}
          </Link>
        </div>
      </header>
      <p aria-live="polite" className="visually-hidden" role="status">
        {announcement}
      </p>
    </>
  );
}
