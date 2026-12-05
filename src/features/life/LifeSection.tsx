"use client";

import { Fragment, useEffect, useRef } from "react";
import { useLocale } from "@/features/locale/LocaleProvider";
import { loadAsciiFont, mountAsciiScene } from "@/shared/ascii/mountAsciiScene";
import { isLifeSceneId, lifeScenes, type LifeSceneId } from "./lifeScenes";
import styles from "./life.module.css";

type TileLayout = {
  fps: number;
  fontSize: number | ((width: number) => number);
  className?: string;
};

// Several small tiles are visible at once, so they run at a lower frame rate.
const SMALL_TILE: TileLayout = {
  fps: 12,
  fontSize: (width) => (width < 260 ? 7 : 9),
};

const TILE_LAYOUT: Record<LifeSceneId, TileLayout> = {
  calisthenics: { fps: 20, fontSize: 11, className: styles.big },
  nature: {
    fps: 20,
    fontSize: (width) => (width < 320 ? 8 : 9),
    className: styles.wide,
  },
  friends: SMALL_TILE,
  pet: SMALL_TILE,
  books: SMALL_TILE,
  orbits: SMALL_TILE,
  gamepad: SMALL_TILE,
  guitar: SMALL_TILE,
};

export function LifeSection() {
  const { dictionary } = useLocale();
  const { life } = dictionary;
  const tiles = life.tiles.flatMap((tile) =>
    isLifeSceneId(tile.scene) ? [{ ...tile, scene: tile.scene }] : [],
  );
  const canvasRefs = useRef<Array<HTMLCanvasElement | null>>([]);

  useEffect(() => {
    let disposed = false;
    const cleanups: Array<() => void> = [];

    const mountAll = async () => {
      const fontFamily = await loadAsciiFont();
      if (disposed) return;

      tiles.forEach((tile, index) => {
        const canvas = canvasRefs.current[index];
        if (!canvas) return;
        const layout = TILE_LAYOUT[tile.scene];
        cleanups.push(
          mountAsciiScene(canvas, {
            draw: lifeScenes[tile.scene],
            fontFamily,
            fontSize: layout.fontSize,
            fps: layout.fps,
            initialState: undefined,
          }).dispose,
        );
      });
    };

    void mountAll().catch((error: unknown) => {
      if (!disposed) {
        console.error("Unable to initialize Outside class ASCII scenes", error);
      }
    });

    return () => {
      disposed = true;
      cleanups.forEach((cleanup) => cleanup());
    };
    // The tile order is identical in every locale, so scenes mount only once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section
      id="life"
      className={styles.life}
      data-theme="light"
      aria-labelledby="life-title"
    >
      <div className="wrap">
        <h2 className={styles.title} id="life-title">
          {life.heading}
        </h2>

        <ul className={styles.bento}>
          {tiles.map((tile, index) => (
            <Fragment key={tile.scene}>
              <li
                className={`${styles.tile} ${TILE_LAYOUT[tile.scene].className ?? ""}`}
                data-theme="dark"
              >
                <canvas
                  ref={(element) => {
                    canvasRefs.current[index] = element;
                  }}
                  className={styles.canvas}
                  aria-hidden="true"
                />
                <span className={styles.label}>{tile.label}</span>
              </li>
              {index === 0 && (
                <li className={styles.summary}>
                  <p>{life.summary}</p>
                </li>
              )}
            </Fragment>
          ))}
        </ul>
      </div>
    </section>
  );
}
