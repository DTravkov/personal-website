"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLocale } from "@/features/locale/LocaleProvider";
import {
  loadAsciiFont,
  mountAsciiScene,
  type AsciiSceneHandle,
} from "@/shared/ascii/mountAsciiScene";
import { drawCourseScene, type CourseSceneState } from "./courseScenes";
import styles from "./courses.module.css";

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function CoursesSection() {
  const { dictionary } = useLocale();
  const { courses } = dictionary;
  const [active, setActive] = useState(0);
  const activeRef = useRef(0);
  const listRef = useRef<HTMLOListElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<AsciiSceneHandle<CourseSceneState> | null>(null);
  const sceneStateRef = useRef<CourseSceneState>({
    index: 0,
    yes: courses.yes,
    no: courses.no,
  });

  const pick = useCallback((index: number) => {
    if (index === activeRef.current) return;
    activeRef.current = index;
    sceneRef.current?.glitch();
    setActive(index);
  }, []);

  useEffect(() => {
    sceneStateRef.current = { index: active, yes: courses.yes, no: courses.no };
    const scene = sceneRef.current;
    if (scene) {
      scene.state = sceneStateRef.current;
      scene.redraw();
    }
  }, [active, courses.yes, courses.no]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let disposed = false;

    void loadAsciiFont()
      .then((fontFamily) => {
        if (disposed) return;
        const scene = mountAsciiScene(canvas, {
          draw: drawCourseScene,
          fontFamily,
          fontSize: (width) => (width < 420 ? 8 : 10),
          fps: 24,
          initialState: sceneStateRef.current,
        });
        sceneRef.current = scene;
        scene.redraw();
      })
      .catch((error: unknown) => {
        if (!disposed) {
          console.error("Unable to initialize the Courses ASCII scene", error);
        }
      });

    return () => {
      disposed = true;
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, []);

  // The item crossing the middle of the viewport is the one the screen shows.
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;

    let frame = 0;
    const update = () => {
      frame = 0;
      const listRect = list.getBoundingClientRect();
      if (listRect.bottom < 0 || listRect.top > window.innerHeight) return;

      const middle = window.innerHeight * 0.5;
      let best = activeRef.current;
      let bestDistance = Infinity;
      Array.from(list.children).forEach((item, index) => {
        const rect = item.getBoundingClientRect();
        const distance = Math.abs(
          rect.top + Math.min(rect.height, 120) / 2 - middle,
        );
        if (distance < bestDistance) {
          bestDistance = distance;
          best = index;
        }
      });
      pick(best);
    };

    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [pick]);

  const current = courses.items[active];

  return (
    <section
      id="courses"
      className={styles.courses}
      data-theme="dark"
      aria-labelledby="courses-title"
    >
      <div className="wrap">
        <div className={styles.head}>
          <h2 className={styles.title} id="courses-title">
            {courses.heading}
          </h2>
          <p className={styles.intro}>{courses.intro}</p>
        </div>

        <div className={styles.split}>
          <ol ref={listRef} className={styles.list}>
            {courses.items.map((item, index) => (
              <li
                key={item.title}
                className={index === active ? styles.on : undefined}
                onPointerEnter={() => pick(index)}
              >
                <details
                  onToggle={(event) => {
                    if (event.currentTarget.open) pick(index);
                  }}
                >
                  <summary
                    className={styles.summary}
                    onFocus={() => pick(index)}
                  >
                    <span className={styles.num} aria-hidden="true">
                      {pad(index + 1)}
                    </span>
                    <span className={styles.name} lang="en">
                      {item.title}
                    </span>
                    <span className={styles.plus} aria-hidden="true">
                      +
                    </span>
                  </summary>
                  <p className={styles.description}>{item.description}</p>
                </details>
              </li>
            ))}
          </ol>

          <div className={styles.screen} aria-hidden="true">
            <span className={`${styles.tick} ${styles.tickTl}`}>+</span>
            <span className={`${styles.tick} ${styles.tickTr}`}>+</span>
            <span className={`${styles.tick} ${styles.tickBl}`}>+</span>
            <span className={`${styles.tick} ${styles.tickBr}`}>+</span>
            <p className={styles.screenHead}>
              <span>{current.title}</span>
              <span className={styles.screenCount}>
                {pad(active + 1)} / {pad(courses.items.length)}
              </span>
            </p>
            <canvas ref={canvasRef} className={styles.screenCanvas} />
            <p className={styles.screenFoot}>{current.description}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
