import { noise2 } from "@/shared/ascii/noise";

/** Tuning of the torn-edge transition between two sections. */
export const TEAR = {
  /** Scroll distance of one transition, in viewport heights. */
  travel: 0.55,
  /** Half-height of the ragged band, in viewport heights. */
  amp: 0.095,
  /** Glyph cell size in CSS pixels. */
  cw: 12,
  ch: 18,
  /** Time constant of the easing towards the scroll target, in seconds. */
  follow: 0.26,
  /** Largest gap between displayed and target progress. */
  lag: 0.3,
  nx: 0.085,
  ny: 0.13,
  /** Fringe glyphs from dense (edge) to sparse (deep). */
  fringe: "#%@&$8=+-:.",
  /** Fringe depth in rows. */
  depth: 3.2,
} as const;

/** Height of the middle of the ragged band for progress `p` (0..1), as a viewport fraction. */
export function edgeLevel(p: number): number {
  return -TEAR.amp + (1 + 2 * TEAR.amp) * p;
}

/** Per-cell offset of the edge, fixed for a given grid size. */
export function buildCellNoise(cols: number, rows: number): Float32Array {
  const cells = new Float32Array(cols * rows);
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      cells[y * cols + x] =
        TEAR.amp * 2 * (noise2(x * TEAR.nx, y * TEAR.ny) - 0.5);
    }
  }
  return cells;
}
