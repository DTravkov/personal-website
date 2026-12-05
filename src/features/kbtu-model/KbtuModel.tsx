"use client";

import { useEffect } from "react";
import styles from "./kbtu-model.module.css";

declare global {
  interface Window {
    KBTU?: unknown;
    PROTO?: unknown;
  }
}

const appendScript = (source: string, id: string) =>
  new Promise<void>((resolve, reject) => {
    if (document.getElementById(id)) {
      resolve();
      return;
    }

    const script = document.createElement("script");
    script.id = id;
    script.src = source;
    script.async = false;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Unable to load ${source}`));
    document.body.append(script);
  });

export function KbtuModel() {
  useEffect(() => {
    void appendScript("/preview/data/kbtu.js", "kbtu-data")
      .then(() =>
        window.PROTO ? undefined : appendScript("/ascii-runtime.js", "ascii-runtime"),
      )
      .then(() => appendScript("/kbtu/renderer.js", "kbtu-renderer"));
  }, []);

  return (
    <section className={`${styles.stage} uni-stage`} aria-label="Animated KBTU building model">
      <canvas className="uni-field" aria-hidden="true" />
      <div className={styles.model} data-kbtu-model aria-hidden="true" />
    </section>
  );
}
