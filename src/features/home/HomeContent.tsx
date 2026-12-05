"use client";

import { LanguageSwitcher } from "@/features/locale/LanguageSwitcher";
import { useLocale } from "@/features/locale/LocaleProvider";
import styles from "./home.module.css";

export function HomeContent() {
  const { dictionary } = useLocale();

  return (
    <main className={styles.main}>
      <div className={styles.content}>
        <h1>{dictionary.home.title}</h1>
        <p>{dictionary.home.summary}</p>
        <LanguageSwitcher />
      </div>
    </main>
  );
}
