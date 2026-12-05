"use client";

import { useEffect, useRef } from "react";
import { KbtuThreeModel } from "@/features/kbtu-three/KbtuThreeModel";
import { useLocale } from "@/features/locale/LocaleProvider";
import { loadAsciiFont, mountAsciiScene } from "@/shared/ascii/mountAsciiScene";
import { BracketTag } from "@/shared/ui/BracketTag";
import { DefinitionList } from "@/shared/ui/DefinitionList";
import { drawDiploma, drawPathLine } from "./educationScenes";
import styles from "./education.module.css";

export function EducationSection() {
  const { dictionary } = useLocale();
  const { education } = dictionary;
  const diplomaRef = useRef<HTMLCanvasElement>(null);
  const pathLineRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let disposed = false;
    const cleanups: Array<() => void> = [];

    const mountAll = async () => {
      const fontFamily = await loadAsciiFont();
      if (disposed) return;

      if (diplomaRef.current) {
        cleanups.push(
          mountAsciiScene(diplomaRef.current, {
            draw: drawDiploma,
            fontFamily,
            fontSize: 6,
            fps: 10,
            initialState: undefined,
          }).dispose,
        );
      }

      if (pathLineRef.current) {
        cleanups.push(
          mountAsciiScene(pathLineRef.current, {
            draw: drawPathLine,
            fontFamily,
            fontSize: 12,
            initialState: undefined,
          }).dispose,
        );
      }
    };

    void mountAll().catch((error: unknown) => {
      if (!disposed) {
        console.error("Unable to initialize Education ASCII scenes", error);
      }
    });

    return () => {
      disposed = true;
      cleanups.forEach((cleanup) => cleanup());
    };
  }, []);

  return (
    <section
      id="education"
      data-tear=""
      className={styles.education}
      data-theme="dark"
      aria-labelledby="education-title"
    >
      <div className="wrap">
        <h2 className={styles.title} id="education-title">
          {education.heading}
        </h2>

        <article
          className={styles.university}
          aria-labelledby="education-university"
        >
          <div className={styles.universityHead}>
            <BracketTag>{education.university.tag}</BracketTag>
            <h3 id="education-university">{education.university.name}</h3>
          </div>

          <KbtuThreeModel />

          <DefinitionList
            className={styles.facts}
            items={education.university.facts}
          />
        </article>

        <div className={styles.path}>
          <article
            className={styles.pathNode}
            aria-labelledby="education-school"
          >
            <canvas
              ref={diplomaRef}
              className={styles.diploma}
              aria-hidden="true"
            />
            <div>
              <BracketTag>{education.school.tag}</BracketTag>
              <h3 id="education-school">{education.school.name}</h3>
              <p className={styles.pathNote}>{education.school.note}</p>
            </div>
          </article>

          <canvas
            ref={pathLineRef}
            className={styles.pathLine}
            aria-hidden="true"
          />

          <div
            className={`${styles.pathNode} ${styles.pathNow}`}
            aria-hidden="true"
          >
            <div>
              <p className={styles.nowTag}>
                <span className={styles.dot} />
                {education.now.tag}
              </p>
              <p className={styles.pathTitle}>{education.now.title}</p>
              <p className={styles.pathNote}>{education.now.note}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
