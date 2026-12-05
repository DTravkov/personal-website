"use client";

import { useLocale } from "@/features/locale/LocaleProvider";
import { SiteFooter } from "@/features/footer/SiteFooter";
import { contactEmail } from "@/features/contacts/contactDetails";
import { BracketTag } from "@/shared/ui/BracketTag";
import { PolicyField } from "./PolicyField";
import { PolicyHeader } from "./PolicyHeader";
import styles from "./privacy.module.css";

/** Index of the section that is followed by the browser-storage table. */
const STORAGE_SECTION = 2;
const CONTACT_SECTION = 8;

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function PrivacyPage() {
  const { dictionary } = useLocale();
  const { privacy } = dictionary;
  const { storage } = privacy;

  return (
    <>
      <PolicyHeader />
      <main id="main" tabIndex={-1} className={styles.policy} data-theme="dark">
        <div className={`wrap ${styles.hero}`}>
          <PolicyField />
          <BracketTag>{privacy.tag}</BracketTag>
          <h1>{privacy.heading}</h1>
          <p className={styles.lead}>{privacy.lead}</p>
        </div>

        <div className={`wrap ${styles.body}`}>
          <nav className={styles.toc} aria-label={privacy.tocLabel}>
            <ol>
              {privacy.sections.map((section, index) => (
                <li key={section.title}>
                  <a href={`#pp-${index + 1}`}>
                    <span className={styles.num} aria-hidden="true">
                      {pad(index + 1)}
                    </span>
                    {section.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <div className={styles.text}>
            {privacy.sections.map((section, index) => (
              <section key={section.title} aria-labelledby={`pp-${index + 1}`}>
                <h2 id={`pp-${index + 1}`}>
                  <span className={styles.num} aria-hidden="true">
                    {pad(index + 1)}
                  </span>
                  {section.title}
                </h2>
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}

                {index === STORAGE_SECTION && (
                  <>
                    <div
                      className={styles.table}
                      role="region"
                      aria-label={storage.label}
                      tabIndex={0}
                    >
                      <table>
                        <thead>
                          <tr>
                            {storage.columns.map((column) => (
                              <th key={column} scope="col">
                                {column}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {storage.rows.map((row) => (
                            <tr key={row.name}>
                              <td>
                                <code>{row.name}</code>
                              </td>
                              <td>{row.where}</td>
                              <td>{row.purpose}</td>
                              <td>{row.lifetime}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p>{storage.closing}</p>
                  </>
                )}

                {index === CONTACT_SECTION && (
                  <p>
                    {privacy.contact.before}{" "}
                    <a href={`mailto:${contactEmail}`}>{contactEmail}</a>
                    {/^[.,;:]/.test(privacy.contact.after) ? "" : " "}
                    {privacy.contact.after}
                  </p>
                )}
              </section>
            ))}
          </div>
        </div>
      </main>
      <SiteFooter variant="policy" />
    </>
  );
}
