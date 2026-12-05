"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { useLocale } from "@/features/locale/LocaleProvider";
import { loadAsciiFont, mountAsciiScene } from "@/shared/ascii/mountAsciiScene";
import { isLifeSceneId, lifeScenes, type LifeSceneId } from "./lifeScenes";
import styles from "./life.module.css";

const TILE_FPS = 15;

// Text-based scenes read better with larger glyphs than drawn ones.
const SCENE_FONT_SIZE: Partial<Record<LifeSceneId, (width: number) => number>> =
  {
    gamepad: (width) => (width < 260 ? 9 : 12),
  };

function tileFontSize(width: number): number {
  if (width < 260) return 7;
  return width < 400 ? 9 : 10;
}

export function LifeSection() {
  const { dictionary } = useLocale();
  const { life } = dictionary;
  const canvases = useRef(new Map<LifeSceneId, HTMLCanvasElement>());

  useEffect(() => {
    let disposed = false;
    const cleanups: Array<() => void> = [];

    const mountAll = async () => {
      const fontFamily = await loadAsciiFont();
      if (disposed) return;

      canvases.current.forEach((canvas, scene) => {
        cleanups.push(
          mountAsciiScene(canvas, {
            draw: lifeScenes[scene],
            fontFamily,
            fontSize: SCENE_FONT_SIZE[scene] ?? tileFontSize,
            fps: TILE_FPS,
            initialState: undefined,
          }).dispose,
        );
      });
    };

    void mountAll().catch((error: unknown) => {
      if (!disposed) {
        console.error("Unable to initialize Interests ASCII scenes", error);
      }
    });

    return () => {
      disposed = true;
      cleanups.forEach((cleanup) => cleanup());
    };
  }, []);

  return (
    <section
      id="life"
      data-tear=""
      className={styles.life}
      data-theme="light"
      aria-labelledby="life-title"
    >
      <div className="wrap">
        <h2 className={styles.title} id="life-title">
          {life.heading}
        </h2>

        <ol className={styles.groups}>
          {life.groups.map((group, groupIndex) => (
            <li
              key={group.label}
              className={styles.group}
              aria-labelledby={`life-group-${groupIndex}`}
            >
              <h3 className={styles.label} id={`life-group-${groupIndex}`}>
                {group.label}
              </h3>
              <p className={styles.text}>{group.text}</p>

              <ul
                className={styles.tiles}
                style={{ "--tile-count": group.tiles.length } as CSSProperties}
              >
                {group.tiles.flatMap((tile) => {
                  if (!isLifeSceneId(tile.scene)) return [];
                  const scene = tile.scene;
                  return (
                    <li key={scene} className={styles.tile} data-theme="dark">
                      <canvas
                        ref={(element) => {
                          if (element) canvases.current.set(scene, element);
                          else canvases.current.delete(scene);
                        }}
                        className={styles.canvas}
                        aria-hidden="true"
                      />
                      <span className={styles.caption}>{tile.label}</span>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
