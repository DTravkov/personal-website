import { hash2D } from "@/shared/ascii/sceneDrawing";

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

function valueNoise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2D(xi, yi);
  const b = hash2D(xi + 1, yi);
  const c = hash2D(xi, yi + 1);
  const d = hash2D(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Five octaves of value noise, normalised to 0..1. */
export function noise2(x: number, y: number): number {
  let sum = 0;
  let amplitude = 0.5;
  let frequency = 1;
  let norm = 0;
  for (let octave = 0; octave < 5; octave += 1) {
    sum +=
      amplitude *
      valueNoise(x * frequency + octave * 17.3, y * frequency + octave * 9.1);
    norm += amplitude;
    amplitude *= 0.5;
    frequency *= 2.03;
  }
  return sum / norm;
}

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
