import { noise2 } from "@/shared/ascii/noise";
import type { SceneDrawer } from "@/shared/ascii/sceneDrawing";

const FILL = ".:-=+*#";

/** Ink colours for the light section: faintest to strongest, then red. */
export const LIGHT_TIERS = [
  "#c9c9cd",
  "#a4a4a8",
  "#707074",
  "#2b2b2f",
  "#d03a41",
] as const;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** A live load curve: a red line of slashes over a fill that gets denser with depth. */
export const drawLoad: SceneDrawer = (_c, S, t) => {
  let previous: number | null = null;

  for (let x = 0; x < S.cols; x += 1) {
    const u = x * 0.08 + t * 0.9;
    const value =
      0.45 +
      0.18 * Math.sin(u) +
      0.1 * Math.sin(u * 2.3 + 1) +
      0.06 * Math.sin(u * 5.1) +
      0.08 * (noise2(u * 0.6, 3) - 0.5);
    const y = Math.round(S.rows * (1 - clamp01(value)));

    for (let row = y + 1; row < S.rows; row += 1) {
      const depth = (row - y) / (S.rows - y);
      S.text(
        x,
        row,
        FILL[Math.min(FILL.length - 1, Math.floor(depth * FILL.length))],
        depth < 0.15 ? 1 : 4,
      );
    }

    const glyph =
      previous === null || previous === y ? "_" : previous > y ? "/" : "\\";
    S.text(x, y, glyph, 3);
    previous = y;
  }
};
