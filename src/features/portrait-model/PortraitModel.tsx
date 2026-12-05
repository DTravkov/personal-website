"use client";

import { useEffect, useRef } from "react";
import styles from "./portrait-model.module.css";

export function PortraitModel() {
  const sceneRef = useRef<HTMLElement>(null);

  useEffect(() => {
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

    document.documentElement.dataset.intro = "full";
    void appendScript("/preview/data/portrait.js", "portrait-data").then(() =>
      appendScript("/portrait/renderer.js", "portrait-renderer"),
    );
  }, []);

  return (
    <main className={styles.main}>
      <link rel="stylesheet" href="/preview/fonts/fonts.css" />
      <section
        ref={sceneRef}
        className={`${styles.hero} hero`}
        data-theme="dark"
        aria-labelledby="portrait-title"
      >
        <canvas className="hero-canvas" aria-hidden="true" />
        <canvas className="hero-gl" aria-hidden="true" />
        <figure className={`${styles.portrait} portrait`}>
          <div
            className="portrait-box"
            role="img"
            aria-label="Animated ASCII portrait of Demid Travkov"
          >
            <span className={`${styles.tick} t1`} aria-hidden="true">
              +
            </span>
            <span className={`${styles.tick} t2`} aria-hidden="true">
              +
            </span>
            <span className={`${styles.tick} t3`} aria-hidden="true">
              +
            </span>
            <span className={`${styles.tick} t4`} aria-hidden="true">
              +
            </span>
          </div>
        </figure>
      </section>
    </main>
  );
}
