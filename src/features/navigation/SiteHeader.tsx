"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { localeBadge } from "@/shared/i18n/locale";
import { getDictionary } from "@/shared/i18n/dictionaries";
import { locales, type Locale } from "@/shared/i18n/types";
import { useLocale } from "@/features/locale/LocaleProvider";
import {
  TRANSITION_FRAME_EVENT,
  getTransitionEdge,
  transitionsActive,
} from "@/features/transitions/tearController";
import styles from "./site-header.module.css";

type SectionId =
  | "about"
  | "education"
  | "courses"
  | "life"
  | "projects"
  | "plans"
  | "contacts";

const SECTION_IDS: readonly SectionId[] = [
  "about",
  "education",
  "courses",
  "life",
  "projects",
  "plans",
  "contacts",
];

const SCRAMBLE_POOL = "#%@&$*+=/<>01";

function hashCell(x: number, y: number): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export function SiteHeader() {
  const { dictionary, locale, setLocale } = useLocale();
  const headerRef = useRef<HTMLElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const markTextRef = useRef<HTMLSpanElement>(null);
  const scrambleRafRef = useRef(0);
  const scrambleBusyUntilRef = useRef(0);

  const [solid, setSolid] = useState(false);
  const [headerTheme, setHeaderTheme] = useState<"dark" | "light">("dark");
  const [activeSection, setActiveSection] = useState<SectionId>("about");
  const [menuOpen, setMenuOpen] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    const updateOnScroll = () => {
      const headerHeight = headerRef.current?.offsetHeight ?? 56;
      const hero = document.getElementById("about");
      // While transitions pin the first screen, the header turns solid once the
      // edge has travelled 40% of the viewport.
      const pinned =
        transitionsActive() && !window.matchMedia("(pointer: coarse)").matches;
      const edge = pinned
        ? window.innerHeight * 0.4
        : hero
          ? hero.offsetHeight - 64
          : 200;
      setSolid(window.scrollY > edge);

      const probeY = headerHeight / 2;
      const themedElements = document.querySelectorAll<HTMLElement>(
        "main [data-theme], footer[data-theme]",
      );
      let nextTheme: "dark" | "light" = "dark";
      themedElements.forEach((element) => {
        const rect = element.getBoundingClientRect();
        if (rect.top > probeY || rect.bottom <= probeY) return;
        // A section still below the ragged edge is not under the header yet.
        const edge = getTransitionEdge(element);
        if (edge !== null && 1 - probeY / window.innerHeight >= edge) return;
        nextTheme = element.dataset.theme === "light" ? "light" : "dark";
      });
      setHeaderTheme(nextTheme);

      const anchorLine = Math.max(headerHeight + 24, window.innerHeight * 0.32);
      let current: SectionId = "about";
      for (const id of SECTION_IDS) {
        const section = document.getElementById(id);
        if (!section) continue;
        const rect = section.getBoundingClientRect();
        if (rect.top <= anchorLine) {
          current = id;
        }
      }
      setActiveSection(current);
    };

    let raf = 0;
    const onScrollOrResize = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        updateOnScroll();
      });
    };

    updateOnScroll();
    window.addEventListener("scroll", onScrollOrResize, { passive: true });
    window.addEventListener("resize", onScrollOrResize, { passive: true });
    window.addEventListener(TRANSITION_FRAME_EVENT, onScrollOrResize);

    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScrollOrResize);
      window.removeEventListener("resize", onScrollOrResize);
      window.removeEventListener(TRANSITION_FRAME_EVENT, onScrollOrResize);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (scrambleRafRef.current) {
        window.cancelAnimationFrame(scrambleRafRef.current);
      }
    };
  }, []);

  const triggerMarkScramble = useCallback(() => {
    const el = markTextRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const now = performance.now();
    if (now < scrambleBusyUntilRef.current) return;
    scrambleBusyUntilRef.current = now + 800;

    const targetWord = dictionary.nav.brand;
    const duration = 500;
    const start = now;

    if (scrambleRafRef.current) {
      window.cancelAnimationFrame(scrambleRafRef.current);
    }

    const tick = (frameNow: number) => {
      const progress = (frameNow - start) / duration;
      if (progress >= 1) {
        el.textContent = targetWord;
        scrambleRafRef.current = 0;
        return;
      }

      const keep = Math.floor(progress * targetWord.length);
      const tail = [...targetWord.slice(keep)]
        .map((_, idx) => {
          const poolIndex = Math.floor(
            hashCell(idx + keep, Math.floor(frameNow / 40)) *
              SCRAMBLE_POOL.length,
          );
          return SCRAMBLE_POOL[poolIndex];
        })
        .join("");

      el.textContent = targetWord.slice(0, keep) + tail;
      scrambleRafRef.current = window.requestAnimationFrame(tick);
    };

    scrambleRafRef.current = window.requestAnimationFrame(tick);
  }, [dictionary.nav.brand]);

  const handleLocaleChange = useCallback(
    (nextLocale: Locale) => {
      if (nextLocale === locale) return;
      const nextDictionary = getDictionary(nextLocale);
      setAnnouncement(
        nextDictionary.languageSwitcher.announcement.replace(
          "{language}",
          nextDictionary.languages[nextLocale],
        ),
      );
      setLocale(nextLocale);
    },
    [locale, setLocale],
  );

  const openMenu = useCallback(() => {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    setMenuOpen(true);
  }, []);

  const closeMenu = useCallback(() => {
    const dialog = dialogRef.current;
    if (!dialog || !dialog.open) return;
    dialog.close();
    setMenuOpen(false);
    menuBtnRef.current?.focus();
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const onClose = () => setMenuOpen(false);
    const onCancel = (event: Event) => {
      event.preventDefault();
      closeMenu();
    };

    dialog.addEventListener("close", onClose);
    dialog.addEventListener("cancel", onCancel);
    return () => {
      dialog.removeEventListener("close", onClose);
      dialog.removeEventListener("cancel", onCancel);
    };
  }, [closeMenu]);

  const renderLanguageButtons = (groupClassName: string) => (
    <div
      className={groupClassName}
      role="group"
      aria-label={dictionary.languageSwitcher.label}
    >
      {locales.map((availableLocale) => {
        const isCurrent = locale === availableLocale;
        return (
          <button
            key={availableLocale}
            type="button"
            lang={availableLocale}
            aria-label={dictionary.languages[availableLocale]}
            aria-pressed={isCurrent}
            className={styles.langBtn}
            onClick={() => handleLocaleChange(availableLocale)}
          >
            {localeBadge[availableLocale]}
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      <a className={styles.skipLink} href="#main">
        {dictionary.nav.skipToContent}
      </a>

      <header
        ref={headerRef}
        className={styles.siteHeader}
        data-solid={solid ? "" : undefined}
        data-theme={headerTheme}
      >
        <div className={styles.bar}>
          <div className={styles.barStart}>
            <a
              className={styles.mark}
              href="#about"
              aria-label={`${dictionary.nav.brand}${dictionary.nav.backToTop}`}
              onPointerEnter={triggerMarkScramble}
              onFocus={triggerMarkScramble}
            >
              <span ref={markTextRef} className={styles.markText}>
                {dictionary.nav.brand}
              </span>
              <span className="visually-hidden">
                {dictionary.nav.backToTop}
              </span>
            </a>
          </div>

          <nav className={styles.nav} aria-label={dictionary.nav.sectionsLabel}>
            <ul>
              {SECTION_IDS.map((id) => (
                <li key={id}>
                  <a
                    href={`#${id}`}
                    aria-current={activeSection === id ? "location" : undefined}
                  >
                    {dictionary.nav.sections[id]}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className={styles.barEnd}>
            {renderLanguageButtons(styles.langs)}
          </div>
        </div>
      </header>

      <button
        ref={menuBtnRef}
        className={styles.menuBtn}
        type="button"
        aria-haspopup="dialog"
        aria-controls="menu-sheet"
        aria-expanded={menuOpen}
        onClick={openMenu}
      >
        <span aria-hidden="true">[=]</span>
        {dictionary.nav.menuButton}
      </button>

      <dialog
        ref={dialogRef}
        className={styles.sheet}
        id="menu-sheet"
        aria-labelledby="sheet-title"
        data-theme="dark"
        data-anim={menuOpen ? "" : undefined}
        onClick={(event) => {
          if (event.target === dialogRef.current) {
            closeMenu();
          }
        }}
      >
        <div className={styles.sheetInner}>
          <div className={styles.sheetHead}>
            <div className={styles.sheetStart}>
              <span className={styles.sheetBrand} aria-hidden="true">
                {dictionary.nav.brand}
              </span>
            </div>
            <h2 id="sheet-title" className="visually-hidden">
              {dictionary.nav.menuTitle}
            </h2>
            <button
              className={styles.sheetClose}
              type="button"
              aria-label={dictionary.nav.closeMenuLabel}
              onClick={closeMenu}
            >
              {dictionary.nav.closeMenu}
            </button>
          </div>

          <nav aria-label={dictionary.nav.sectionsLabel}>
            <ul>
              {SECTION_IDS.map((id, index) => (
                <li key={id} style={{ "--i": index } as CSSProperties}>
                  <a
                    href={`#${id}`}
                    aria-current={activeSection === id ? "location" : undefined}
                    onClick={() => {
                      const dialog = dialogRef.current;
                      if (dialog?.open) {
                        dialog.close();
                        setMenuOpen(false);
                      }
                    }}
                  >
                    <span className={styles.sheetNum} aria-hidden="true">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    {dictionary.nav.sections[id]}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className={styles.sheetFoot}>
            {renderLanguageButtons(`${styles.langs} ${styles.sheetLangs}`)}
          </div>
        </div>
      </dialog>

      <p aria-live="polite" className="visually-hidden" role="status">
        {announcement}
      </p>
    </>
  );
}
