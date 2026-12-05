import type { ReactNode } from "react";
import styles from "./bracket-tag.module.css";

/** Small uppercase label wrapped in accent-colored brackets. */
export function BracketTag({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <p className={styles.tag}>
      <span className={styles.bracket} aria-hidden="true">
        [
      </span>{" "}
      {children}{" "}
      <span className={styles.bracket} aria-hidden="true">
        ]
      </span>
    </p>
  );
}
