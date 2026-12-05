"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale } from "@/features/locale/LocaleProvider";
import styles from "./skills.module.css";

/** Shell-style folder names and commands, matched to dictionary categories by index. */
const FOLDERS = [
  { folder: "focus", command: "cat" },
  { folder: "languages", command: "ls" },
  { folder: "frameworks", command: "ls" },
  { folder: "infra", command: "ls" },
  { folder: "base", command: "cat" },
] as const;

const TYPING_INTERVAL_MS = 26;

type TermRowProps = {
  prompt: string;
  label: string;
  items: ReadonlyArray<string>;
  /** Increments each time the row should type itself; 0 means it has not been asked to. */
  run: number;
  highlighted: boolean;
  onTyped: () => void;
};

function TermRow({
  prompt,
  label,
  items,
  run,
  highlighted,
  onTyped,
}: Readonly<TermRowProps>) {
  const [progress, setProgress] = useState({ run: 0, count: 0 });
  const onTypedRef = useRef(onTyped);
  const text = `${prompt}${label}`;

  useEffect(() => {
    onTypedRef.current = onTyped;
  }, [onTyped]);

  useEffect(() => {
    if (run === 0) return;

    let count = 0;
    const timer = window.setInterval(() => {
      count += 1;
      setProgress({ run, count });
      if (count >= text.length) {
        window.clearInterval(timer);
        onTypedRef.current();
      }
    }, TYPING_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [run, text]);

  const typed =
    run === 0 ? text.length : progress.run === run ? progress.count : 0;
  const typing = run > 0 && typed < text.length;
  const className = [
    styles.row,
    run === 0 ? styles.wait : "",
    typing ? styles.typing : "",
    highlighted ? styles.hi : "",
  ].join(" ");

  return (
    <div className={className}>
      <dt>
        <span className={styles.prompt} aria-hidden="true">
          {text.slice(0, Math.min(typed, prompt.length))}
        </span>
        <span aria-hidden="true">{text.slice(prompt.length, typed)}</span>
        <span className={styles.srOnly}>{label}</span>
      </dt>
      <dd>
        <ul className={styles.ls}>
          {items.map((item) => (
            <li key={item} className={typing ? styles.off : undefined}>
              {item}
            </li>
          ))}
        </ul>
      </dd>
    </div>
  );
}

export function SkillsTerminal() {
  const { dictionary } = useLocale();
  const { skills } = dictionary;
  const [selected, setSelected] = useState<number | null>(null);
  const [runs, setRuns] = useState<number[]>(() => FOLDERS.map(() => 0));
  const terminalRef = useRef<HTMLDivElement>(null);
  const sequenceRef = useRef(false);

  const start = (index: number) => {
    setRuns((previous) =>
      previous.map((value, i) => (i === index ? value + 1 : value)),
    );
  };

  const reducedMotion = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Rows type themselves one after another the first time the terminal is in view.
  useEffect(() => {
    const terminal = terminalRef.current;
    if (!terminal || reducedMotion()) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        sequenceRef.current = true;
        start(0);
      },
      { threshold: 0.4 },
    );
    observer.observe(terminal);
    return () => observer.disconnect();
  }, []);

  const handleTyped = (index: number) => {
    if (sequenceRef.current && index + 1 < FOLDERS.length) start(index + 1);
  };

  const pick = (index: number) => {
    setSelected(index);
    sequenceRef.current = false;
    if (reducedMotion()) {
      setRuns((previous) => previous.map((value) => value || 1));
      return;
    }
    // Rows still waiting for their turn appear at once so the picked one is not alone.
    setRuns((previous) =>
      previous.map((value, i) => (i === index ? value + 1 : value || 1)),
    );
  };

  const itemCount = skills.categories.reduce(
    (total, category) => total + category.items.length,
    0,
  );
  const counts = skills.counts
    .replace("{folders}", String(skills.categories.length))
    .replace("{items}", String(itemCount));

  return (
    <div className={styles.skills}>
      <h3 className={styles.title} id="skills-title">
        {skills.heading}
      </h3>

      <div ref={terminalRef} className={styles.term}>
        <p className={styles.bar} aria-hidden="true">
          <span className={styles.dots}>● ● ●</span>
          <span>demid@kbtu: ~/skills</span>
        </p>

        <div className={styles.main}>
          <div className={styles.tree}>
            <p className={styles.root} aria-hidden="true">
              ~/skills/
            </p>
            <div
              role="group"
              aria-label={skills.folderLabel}
              className={styles.buttons}
            >
              {FOLDERS.map(({ folder }, index) => (
                <button
                  key={folder}
                  type="button"
                  aria-pressed={selected === index}
                  onClick={() => pick(index)}
                >
                  {folder}/
                </button>
              ))}
            </div>
          </div>

          <dl className={styles.out} aria-labelledby="skills-title">
            {skills.categories.map((category, index) => {
              const { folder, command } = FOLDERS[index];
              return (
                <TermRow
                  key={folder}
                  prompt={`$ ${command} ${folder}/ · `}
                  label={category.name}
                  items={category.items}
                  run={runs[index]}
                  highlighted={selected === index}
                  onTyped={() => handleTyped(index)}
                />
              );
            })}
          </dl>
        </div>

        <p className={styles.status} aria-hidden="true">
          <span className={styles.mode}>NORMAL</span>
          <span>~/skills</span>
          <span className={styles.sel}>
            {selected === null
              ? skills.allFolders
              : `${FOLDERS[selected].folder}/`}
          </span>
          <span className={styles.count}>{counts}</span>
        </p>
      </div>
    </div>
  );
}
