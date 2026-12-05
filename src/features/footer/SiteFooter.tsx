"use client";

import Link from "next/link";
import { useLocale } from "@/features/locale/LocaleProvider";
import styles from "./site-footer.module.css";

type SiteFooterProps = {
  /** The home page links to the policy; the policy links back home. */
  variant: "home" | "policy";
};

export function SiteFooter({ variant }: Readonly<SiteFooterProps>) {
  const { dictionary } = useLocale();
  const { footer } = dictionary;

  return (
    <footer className={styles.footer} data-theme="dark">
      <div className={`wrap ${styles.row}`}>
        <span>{footer.copyright}</span>
        {variant === "home" ? (
          <>
            <Link href="/privacy">{footer.privacy}</Link>
            <a href="#main">{footer.top}</a>
          </>
        ) : (
          <Link href="/">{footer.home}</Link>
        )}
      </div>
    </footer>
  );
}
