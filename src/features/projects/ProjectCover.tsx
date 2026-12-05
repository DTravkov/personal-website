"use client";

import { useEffect, useRef } from "react";
import { useLocale } from "@/features/locale/LocaleProvider";
import {
  loadAsciiFont,
  mountAsciiScene,
  type AsciiSceneHandle,
} from "@/shared/ascii/mountAsciiScene";
import {
  isProjectSceneId,
  projectScenes,
  type ProjectSceneText,
} from "./projectScenes";
import styles from "./projects.module.css";

type ProjectCoverProps = {
  scene: string;
};

/** Decorative animated canvas that illustrates one project. */
export function ProjectCover({ scene }: Readonly<ProjectCoverProps>) {
  const { dictionary } = useLocale();
  const text = dictionary.projects.scenes;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handleRef = useRef<AsciiSceneHandle<ProjectSceneText> | null>(null);
  const textRef = useRef<ProjectSceneText>(text);

  useEffect(() => {
    textRef.current = text;
    const handle = handleRef.current;
    if (handle) {
      handle.state = text;
      handle.redraw();
    }
  }, [text]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !isProjectSceneId(scene)) return;

    let disposed = false;

    void loadAsciiFont()
      .then((fontFamily) => {
        if (disposed) return;
        const handle = mountAsciiScene(canvas, {
          draw: projectScenes[scene],
          fontFamily,
          fontSize: (width) => (width < 520 ? 9 : 12),
          fps: 20,
          initialState: textRef.current,
        });
        handleRef.current = handle;
        handle.redraw();
      })
      .catch((error: unknown) => {
        if (!disposed) {
          console.error("Unable to initialize a project ASCII scene", error);
        }
      });

    return () => {
      disposed = true;
      handleRef.current?.dispose();
      handleRef.current = null;
    };
  }, [scene]);

  return (
    <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
  );
}
