"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale } from "@/features/locale/LocaleProvider";
import { BracketTag } from "@/shared/ui/BracketTag";
import { contactEmail, socialProfiles } from "./contactDetails";
import { SocialCard } from "./SocialCard";
import styles from "./contacts.module.css";

const COPIED_VISIBLE_MS = 2500;

export function ContactsSection() {
  const { dictionary } = useLocale();
  const { contacts } = dictionary;
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(contactEmail);
    } catch {
      return;
    }
    setCopied(true);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(
      () => setCopied(false),
      COPIED_VISIBLE_MS,
    );
  };

  return (
    <section
      id="contacts"
      data-tear=""
      className={styles.contacts}
      data-theme="dark"
      aria-labelledby="contacts-title"
    >
      <div className="wrap">
        <h2 className={styles.title} id="contacts-title">
          {contacts.heading}
        </h2>

        <div className={styles.mailTile}>
          <BracketTag>{contacts.tag}</BracketTag>
          <a className={styles.mail} href={`mailto:${contactEmail}`}>
            {contactEmail}
          </a>
          <div className={styles.actions}>
            <button
              className={styles.button}
              type="button"
              onClick={() => void copyEmail()}
            >
              {contacts.copy}
            </button>
            <a
              className={`${styles.button} ${styles.ghost}`}
              href={`mailto:${contactEmail}`}
            >
              {contacts.write}
            </a>
            <p className={styles.status} role="status">
              {copied ? contacts.copied : ""}
            </p>
          </div>
        </div>

        <ul className={styles.socials} aria-label={contacts.linksLabel}>
          {socialProfiles.map((profile) => (
            <li key={profile.id}>
              <SocialCard {...profile} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
