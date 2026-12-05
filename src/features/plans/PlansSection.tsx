"use client";

import { useLocale } from "@/features/locale/LocaleProvider";
import { GoalCard } from "./GoalCard";
import { LoadGraph } from "./LoadGraph";
import styles from "./plans.module.css";

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function PlansSection() {
  const { dictionary } = useLocale();
  const { plans } = dictionary;

  return (
    <section
      id="plans"
      className={styles.plans}
      data-theme="light"
      data-tear=""
      aria-labelledby="plans-title"
    >
      <div className={`wrap ${styles.copy}`}>
        <h2 className={styles.title} id="plans-title">
          {plans.heading}
        </h2>
        <p className={styles.statement}>{plans.statement}</p>
        <p className={styles.detail}>{plans.detail}</p>
      </div>

      <ul className={`wrap ${styles.goals}`} aria-hidden="true">
        {plans.targets.map((name, index) => (
          <GoalCard
            key={name}
            label={`${plans.goalLabel} ${pad(index + 1)}`}
            name={name}
            delayMs={index * 150}
          />
        ))}
      </ul>

      <div className={styles.band} aria-hidden="true">
        <p className={`wrap ${styles.bandLabel}`}>
          <span>[ {plans.bandLabel} ]</span>
          <span className={styles.live}>
            <span className={styles.dot} />
            {plans.live}
          </span>
        </p>
        <LoadGraph />
      </div>
    </section>
  );
}
