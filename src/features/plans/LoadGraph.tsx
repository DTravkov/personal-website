"use client";

import { useEffect, useRef } from "react";
import {
  loadAsciiFont,
  mountAsciiScene,
  type AsciiSceneHandle,
} from "@/shared/ascii/mountAsciiScene";
import { LIGHT_TIERS, drawLoad } from "./loadScene";
import styles from "./plans.module.css";

/** Decorative live "load" curve under the plans text. */
export function LoadGraph() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let disposed = false;
    let handle: AsciiSceneHandle<undefined> | null = null;

    void loadAsciiFont()
      .then((fontFamily) => {
        if (disposed) return;
        handle = mountAsciiScene(canvas, {
          draw: drawLoad,
          fontFamily,
          fontSize: 12,
          fps: 20,
          initialState: undefined,
          tiers: LIGHT_TIERS,
        });
        handle.redraw();
      })
      .catch((error: unknown) => {
        if (!disposed)
          console.error("Unable to initialize the load graph", error);
      });

    return () => {
      disposed = true;
      handle?.dispose();
    };
  }, []);

  return <canvas ref={canvasRef} className={styles.graph} aria-hidden="true" />;
}
