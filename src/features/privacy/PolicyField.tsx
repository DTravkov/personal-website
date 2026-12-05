"use client";

import { useEffect, useRef } from "react";
import styles from "./privacy.module.css";

const RAMP = " .:-=+*";
const CELL_W = 9;
const CELL_H = 16;
const COLORS = ["#35353a", "#5e5e66", "#e84e53"];
const FRAME_MS = 1000 / 24;

function hash(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Decorative ASCII wave strip behind the page title. */
export function PolicyField() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    let cols = 0;
    let rows = 0;
    let glyph = new Uint8Array(0);
    let color = new Uint8Array(0);
    let red = new Uint8Array(0);
    let frame = 0;
    let visible = true;
    let last = 0;
    let resizeTimer = 0;

    const layout = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      cols = Math.ceil(width / CELL_W);
      rows = Math.ceil(height / CELL_H);
      glyph = new Uint8Array(cols * rows);
      color = new Uint8Array(cols * rows);
      red = new Uint8Array(cols * rows);
      for (let y = 0; y < rows; y += 1) {
        for (let x = 0; x < cols; x += 1) {
          red[y * cols + x] = hash(x, y) < 0.012 ? 1 : 0;
        }
      }
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.font = `500 12px ${getComputedStyle(canvas).fontFamily}`;
      ctx.textBaseline = "top";
    };

    const draw = (t: number) => {
      ctx.clearRect(0, 0, width, height);
      for (let y = 0, i = 0; y < rows; y += 1) {
        for (let x = 0; x < cols; x += 1, i += 1) {
          const v =
            0.5 +
            0.3 * Math.sin(x * 0.09 + y * 0.35 - t * 0.6) +
            0.2 * Math.sin(x * 0.033 - y * 0.21 + t * 0.35);
          glyph[i] = Math.max(
            0,
            Math.min(RAMP.length - 1, Math.floor(v * v * RAMP.length)),
          );
          color[i] = red[i] ? 2 : v > 0.8 ? 1 : 0;
        }
      }
      COLORS.forEach((fill, tier) => {
        ctx.fillStyle = fill;
        for (let y = 0, i = 0; y < rows; y += 1) {
          for (let x = 0; x < cols; x += 1, i += 1) {
            if (glyph[i] && color[i] === tier) {
              ctx.fillText(RAMP[glyph[i]], x * CELL_W, y * CELL_H);
            }
          }
        }
      });
    };

    const tick = (now: number) => {
      frame = 0;
      if (!visible || document.hidden) return;
      if (now - last > FRAME_MS) {
        last = now;
        draw(now / 1000);
      }
      frame = window.requestAnimationFrame(tick);
    };

    const kick = () => {
      if (!frame && !still) frame = window.requestAnimationFrame(tick);
    };

    layout();
    draw(0);
    kick();

    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      kick();
    });
    intersection.observe(canvas);

    const resize = new ResizeObserver(() => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        layout();
        draw(performance.now() / 1000);
      }, 150);
    });
    resize.observe(canvas);

    document.addEventListener("visibilitychange", kick);

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.clearTimeout(resizeTimer);
      intersection.disconnect();
      resize.disconnect();
      document.removeEventListener("visibilitychange", kick);
    };
  }, []);

  return <canvas ref={canvasRef} className={styles.field} aria-hidden="true" />;
}
