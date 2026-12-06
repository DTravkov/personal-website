"use client";

import { contactEmail } from "@/features/contacts/contactDetails";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale } from "@/features/locale/LocaleProvider";
import { loadAsciiFont } from "@/shared/ascii/mountAsciiScene";
import { PortraitThreeModel } from "@/features/portrait-three/PortraitThreeModel";
import { mountAboutAsciiScene, type AboutSceneName } from "./aboutScenes";
import styles from "./about.module.css";

const STEP_SCENES: ReadonlyArray<{
  key: "step1" | "step2" | "step3";
  scene: AboutSceneName;
  barLeft: string;
  barRight: string;
}> = [
  { key: "step1", scene: "unity", barLeft: "Game.unity", barRight: "▶ play" },
  { key: "step2", scene: "bug", barLeft: "Player.cs", barRight: "console" },
  { key: "step3", scene: "backend", barLeft: "backend", barRight: "load" },
];

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

export function AboutSection() {
  const { dictionary, locale } = useLocale();
  const [clockText, setClockText] = useState("--:--:--");
  const [litWordCount, setLitWordCount] = useState<number | null>(null);
  const statementRef = useRef<HTMLParagraphElement>(null);
  const sceneRefs = useRef<Array<HTMLCanvasElement | null>>([]);

  useEffect(() => {
    const formatter = new Intl.DateTimeFormat(locale, {
      timeZone: "Asia/Almaty",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });

    const updateClock = () => setClockText(formatter.format(new Date()));
    const raf = window.requestAnimationFrame(updateClock);
    const interval = window.setInterval(updateClock, 1000);

    return () => {
      window.cancelAnimationFrame(raf);
      window.clearInterval(interval);
    };
  }, [locale]);

  const statementTokens = useMemo(
    () => dictionary.about.statement.split(/(\s+)/).filter(Boolean),
    [dictionary.about.statement],
  );

  // Position of each word among the words only, or -1 for whitespace.
  const wordIndexes = useMemo(() => {
    let next = 0;
    return statementTokens.map((token) => (/^\s+$/.test(token) ? -1 : next++));
  }, [statementTokens]);
  const wordCount = wordIndexes.filter((index) => index >= 0).length;

  useEffect(() => {
    const element = statementRef.current;
    if (!element) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const updateScrub = () => {
      if (reducedMotion.matches) {
        setLitWordCount(wordCount);
        return;
      }
      const rect = element.getBoundingClientRect();
      if (rect.bottom < -100 || rect.top > window.innerHeight + 100) return;
      const progress = clamp01(
        (window.innerHeight * 0.85 - rect.top) /
          (rect.height + window.innerHeight * 0.45),
      );
      setLitWordCount(Math.round(progress * wordCount));
    };

    let raf = 0;
    const onScrollOrResize = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        updateScrub();
      });
    };

    const initRaf = window.requestAnimationFrame(updateScrub);
    window.addEventListener("scroll", onScrollOrResize, { passive: true });
    window.addEventListener("resize", onScrollOrResize, { passive: true });
    reducedMotion.addEventListener("change", updateScrub);

    return () => {
      window.cancelAnimationFrame(initRaf);
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScrollOrResize);
      window.removeEventListener("resize", onScrollOrResize);
      reducedMotion.removeEventListener("change", updateScrub);
    };
  }, [wordCount]);

  useEffect(() => {
    let disposed = false;
    const cleanups: Array<() => void> = [];

    const mountAll = async () => {
      const fontFamily = await loadAsciiFont();
      if (disposed) return;

      STEP_SCENES.forEach((step, index) => {
        const canvas = sceneRefs.current[index];
        if (!canvas) return;
        cleanups.push(mountAboutAsciiScene(canvas, step.scene, fontFamily));
      });
    };

    void mountAll().catch((error: unknown) => {
      if (!disposed) {
        console.error("Unable to initialize About ASCII scenes", error);
      }
    });

    return () => {
      disposed = true;
      cleanups.forEach((cleanup) => cleanup());
    };
  }, []);

  return (
    <>
      <section id="about" data-theme="dark" aria-labelledby="name">
        <PortraitThreeModel standalone={false} portraitLabel={"a"}>
          <div className={`${styles.hud} ${styles.hudTl}`}>
            <h1 id="name">{dictionary.about.hero.name}</h1>
            <p>{dictionary.about.hero.role}</p>
          </div>

          <div className={`${styles.hud} ${styles.hudTr}`} aria-hidden="true">
            <p>
              <span className={styles.dot} />t{" "}
              <span className={styles.clock}>{clockText}</span>
            </p>
            <p>{dictionary.about.hero.location}</p>
          </div>

          <div className={`${styles.hud} ${styles.hudBl}`}>
            <p>{dictionary.about.hero.studyPrimary}</p>
            <p>{dictionary.about.hero.studySecondary}</p>
          </div>

          <div className={`${styles.hud} ${styles.hudBr}`}>
            <a className={styles.hudLink} href={`mailto:${contactEmail}`}>
              {dictionary.about.hero.emailCta} <span aria-hidden="true">→</span>
            </a>
            <span className={styles.scrollHint} aria-hidden="true">
              {dictionary.about.hero.scrollHint}
            </span>
          </div>
        </PortraitThreeModel>
      </section>

      <section
        className={styles.aboutBlock}
        data-theme="light"
        data-tear=""
        aria-labelledby="about-title"
      >
        <div className={`wrap ${styles.aboutHead}`}>
          <h2 className={styles.titleQuiet} id="about-title">
            {dictionary.about.heading}
          </h2>
          <p
            ref={statementRef}
            className={`${styles.statementBig} ${
              litWordCount !== null ? styles.scrubbing : ""
            }`}
          >
            {statementTokens.map((token, index) => {
              if (/^\s+$/.test(token)) {
                return <span key={`ws-${index}`}>{token}</span>;
              }
              const wordIdx = wordIndexes[index];
              const isLit = litWordCount === null || wordIdx < litWordCount;
              return (
                <span
                  key={`w-${index}`}
                  className={`${styles.rw} ${isLit ? styles.lit : ""}`}
                >
                  {token}
                </span>
              );
            })}
          </p>
        </div>

        <div className={`wrap ${styles.story}`}>
          <ol className={styles.steps}>
            {STEP_SCENES.map((step, index) => {
              const copy = dictionary.about[step.key];
              return (
                <li key={step.key} className={styles.step}>
                  <div className={styles.stepScene} data-theme="dark">
                    <p className={styles.sceneBar} aria-hidden="true">
                      <span>{step.barLeft}</span>
                      <span>{step.barRight}</span>
                    </p>
                    <canvas
                      ref={(el) => {
                        sceneRefs.current[index] = el;
                      }}
                      className={styles.sceneCanvas}
                      aria-hidden="true"
                    />
                  </div>
                  <p className={styles.stepK}>{copy.kicker}</p>
                  <h3 className={styles.stepT}>{copy.title}</h3>
                  <p className={styles.stepD}>{copy.description}</p>
                </li>
              );
            })}
          </ol>
        </div>
      </section>
    </>
  );
}
