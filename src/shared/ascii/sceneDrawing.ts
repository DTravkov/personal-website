export const RED = "rgb(255,48,48)";
export const RED2 = "rgb(200,30,30)";

export type Point = [number, number];

export type SceneMetrics<TState = undefined> = {
  cols: number;
  rows: number;
  cw: number;
  ch: number;
  w: number;
  h: number;
  state: TState;
  text: (x: number, y: number, str: string, colorTier?: number) => void;
  blank: (x: number, y: number, w: number, h?: number) => void;
  label: (px: number, py: number, str: string, colorTier?: number) => void;
};

export type SceneDrawer<TState = undefined> = (
  c: CanvasRenderingContext2D,
  S: SceneMetrics<TState>,
  t: number,
) => void;

export function hash2D(x: number, y: number): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function gray(value: number | string): string {
  if (typeof value === "string") return value;
  const channel = Math.max(0, Math.min(255, Math.round(value * 255)));
  return `rgb(${channel},${channel},${channel})`;
}

/** Stroke width of roughly one text cell, so lines read as strokes on the grid. */
export function lineWidth(S: { cw: number }, k = 0.8): number {
  return S.cw * k;
}

export function fillRect(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  v: number | string,
) {
  c.fillStyle = gray(v);
  c.fillRect(x, y, w, h);
}

export function strokeRect(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  v: number | string,
  lw: number,
) {
  c.strokeStyle = gray(v);
  c.lineWidth = lw;
  c.strokeRect(x, y, w, h);
}

export function strokePoly(
  c: CanvasRenderingContext2D,
  pts: Point[],
  v: number | string,
  lw: number,
  close = false,
) {
  c.strokeStyle = gray(v);
  c.lineWidth = lw;
  c.lineJoin = "round";
  c.lineCap = "round";
  c.beginPath();
  pts.forEach(([x, y], index) => {
    if (index === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  });
  if (close) c.closePath();
  c.stroke();
}

export function fillPoly(
  c: CanvasRenderingContext2D,
  pts: Point[],
  v: number | string,
) {
  c.fillStyle = gray(v);
  c.beginPath();
  pts.forEach(([x, y], index) => {
    if (index === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  });
  c.closePath();
  c.fill();
}

export function fillDisc(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  v: number | string,
) {
  c.fillStyle = gray(v);
  c.beginPath();
  c.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2);
  c.fill();
}

export function strokeRing(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  v: number | string,
  lw: number,
  rotation = 0,
) {
  c.strokeStyle = gray(v);
  c.lineWidth = lw;
  c.beginPath();
  c.ellipse(
    x,
    y,
    Math.max(0.1, rx),
    Math.max(0.1, ry),
    rotation,
    0,
    Math.PI * 2,
  );
  c.stroke();
}

export function glowDisc(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
) {
  const gradient = c.createRadialGradient(x, y, 0, x, y, r);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = gradient;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}

/** Point on a polyline at fraction `u` (0..1, wrapping) of its total length. */
export function pointAlong(pts: Point[], u: number): Point {
  const lengths: number[] = [];
  let total = 0;
  for (let i = 1; i < pts.length; i += 1) {
    const length = Math.hypot(
      pts[i][0] - pts[i - 1][0],
      pts[i][1] - pts[i - 1][1],
    );
    lengths.push(length);
    total += length;
  }

  let distance = (((u % 1) + 1) % 1) * total;
  for (let i = 0; i < lengths.length; i += 1) {
    if (distance <= lengths[i]) {
      const k = distance / (lengths[i] || 1);
      return [
        lerp(pts[i][0], pts[i + 1][0], k),
        lerp(pts[i][1], pts[i + 1][1], k),
      ];
    }
    distance -= lengths[i];
  }
  return pts[pts.length - 1];
}
