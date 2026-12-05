"use client";

import { useEffect, useRef, useState } from "react";
import { scrambleText } from "./scrambleText";
import styles from "./plans.module.css";

type GoalCardProps = {
  label: string;
  name: string;
  /** Delay before the first scramble, so cards settle one after another. */
  delayMs: number;
};

const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function GoalCard({ label, name, delayMs }: Readonly<GoalCardProps>) {
  const [shown, setShown] = useState(name);
  const cardRef = useRef<HTMLLIElement>(null);
  const cancelRef = useRef<(() => void) | null>(null);
  const busyUntilRef = useRef(0);

  const play = (durationMs: number) => {
    if (reducedMotion()) return;
    cancelRef.current?.();
    cancelRef.current = scrambleText(name, durationMs, setShown);
  };

  // The name types itself the first time the card scrolls into view.
  useEffect(() => {
    const card = cardRef.current;
    if (!card || reducedMotion()) return;

    let timer = 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        timer = window.setTimeout(() => {
          cancelRef.current = scrambleText(name, 900, setShown);
        }, delayMs);
      },
      { rootMargin: "0px 0px -20% 0px" },
    );
    observer.observe(card);

    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
      cancelRef.current?.();
    };
  }, [delayMs, name]);

  return (
    <li
      ref={cardRef}
      className={styles.goal}
      onPointerEnter={() => {
        const now = performance.now();
        if (now < busyUntilRef.current) return;
        busyUntilRef.current = now + 700;
        play(600);
      }}
    >
      <span className={styles.goalLabel}>{label}</span>
      <span className={styles.goalName}>
        <span className={styles.bracket}>[</span>
        <span>{shown}</span>
        <span className={styles.bracket}>]</span>
      </span>
    </li>
  );
}
