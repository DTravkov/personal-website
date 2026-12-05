export const TRAIL_CONFIG = {
  scale: 0.6,
  grid: 240,
  brush: 0.05,
  strength: 0.7,
  decay: 0.83,
  warp: 0.5,
  blur: 0.02,
  intensity: 5.5,
  bloom: 0.05,
  near: 0.2,
  power: 0.9,
  falloff: 2.6,
  gain: 2,
  k: 0.3,
  speed: 101,
  gap: 0.1,
  diag: 0.92,
  bloomPow: 1.4,
} as const;

export const TRAIL_RAMP = ["#ff4242", "#ff429e", "#ff295e"] as const;

export type TrailPointer = {
  x: number;
  y: number;
} | null;

export type TrailBounds = {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
};

export interface PortraitTrailState {
  readonly gridSize: number;
  readonly data: Float32Array;
  readonly active: boolean;
  reset: () => void;
  update: (
    dtSeconds: number,
    pointer: TrailPointer,
    bounds: TrailBounds,
  ) => boolean;
}

export function createPortraitTrail(): PortraitTrailState {
  const G = TRAIL_CONFIG.grid;
  const radius = G * TRAIL_CONFIG.brush * TRAIL_CONFIG.scale;
  const data = new Float32Array(4 * G * G);

  let x0: number = G;
  let x1 = -1;
  let y0: number = G;
  let y1 = -1;
  let prev: TrailPointer = null;
  let active = false;

  const mask = (a: number, b: number): number => {
    const axis =
      Math.abs(a) <= TRAIL_CONFIG.gap || Math.abs(b) <= TRAIL_CONFIG.gap
        ? 1
        : 0;
    const d1 =
      1 - Math.abs((a - b) * Math.SQRT1_2) >= TRAIL_CONFIG.diag ? 1 : 0;
    const d2 =
      1 - Math.abs((a + b) * Math.SQRT1_2) >= TRAIL_CONFIG.diag ? 1 : 0;
    return Math.min(1, 1 - axis + Math.min(1, d1 + d2));
  };

  const stamp = (
    px: number,
    py: number,
    vx: number,
    vy: number,
    frames: number,
    weightScale: number,
  ) => {
    const cx = px * 0.5 * G - radius * 0.5;
    const cy = (2 - py) * 0.5 * G + radius * 0.5;
    const ux = TRAIL_CONFIG.speed * vx;
    const uy = -vy * TRAIL_CONFIG.speed;
    const force = Math.pow(Math.hypot(ux, uy), TRAIL_CONFIG.power);
    const powX = Math.sign(ux) * Math.pow(Math.abs(ux), TRAIL_CONFIG.power);
    const powY = Math.sign(uy) * Math.pow(Math.abs(uy), TRAIL_CONFIG.power);
    const norm = Math.hypot(powX, powY) || 1;
    const dx = powX / norm;
    const dy = powY / norm;

    const ax = Math.max(0, Math.floor(cx - radius));
    const bx = Math.min(G - 1, Math.ceil(cx + radius));
    const ay = Math.max(0, Math.floor(cy - radius));
    const by = Math.min(G - 1, Math.ceil(cy + radius));
    if (ax > bx || ay > by) return;

    x0 = Math.min(x0, ax);
    x1 = Math.max(x1, bx);
    y0 = Math.min(y0, ay);
    y1 = Math.max(y1, by);

    const radiusSq = radius * radius;
    for (let x = ax; x <= bx; x += 1) {
      for (let y = ay; y <= by; y += 1) {
        const nx = x + 0.5 - cx;
        const ny = y + 0.5 - cy;
        const r2 = nx * nx + ny * ny;
        if (r2 >= radiusSq || r2 <= 0) continue;

        const wgt =
          mask(nx / radius, ny / radius) *
          Math.pow(1 - Math.sqrt(r2) / radius, TRAIL_CONFIG.falloff) *
          TRAIL_CONFIG.gain;
        if (wgt <= 0) continue;

        const pulse =
          TRAIL_CONFIG.k *
          TRAIL_CONFIG.strength *
          wgt *
          force *
          frames *
          weightScale;
        const offset = 4 * (x + G * y);
        data[offset] -= pulse * dx;
        data[offset + 1] -= pulse * dy;
        data[offset + 2] = Math.min(1, data[offset + 2] + pulse);
      }
    }
  };

  return {
    gridSize: G,
    data,
    get active() {
      return active;
    },
    reset() {
      prev = null;
    },
    update(dtSeconds, pointer, bounds) {
      const frames = dtSeconds * 60;
      if (frames <= 0) return false;

      if (pointer && !prev) {
        prev = { ...pointer };
      }

      const vx = pointer && prev ? (pointer.x - prev.x) / frames : 0;
      const vy = pointer && prev ? (pointer.y - prev.y) / frames : 0;
      if (pointer) {
        prev = { ...pointer };
      }

      const moving =
        (vx !== 0 || vy !== 0) &&
        pointer !== null &&
        pointer.x > bounds.x0 &&
        pointer.x < bounds.x1 &&
        pointer.y > bounds.y0 &&
        pointer.y < bounds.y1;

      if (!moving && x0 > x1) return false;

      const decay = Math.pow(TRAIL_CONFIG.decay, frames);
      let maxEnergy = 0;

      for (let y = y0; y <= y1; y += 1) {
        for (
          let offset = 4 * (x0 + G * y), end = 4 * (x1 + G * y);
          offset <= end;
          offset += 4
        ) {
          const r = (data[offset] *= decay);
          const g = (data[offset + 1] *= decay);
          const b = (data[offset + 2] *= decay);
          const energy = Math.max(Math.abs(r), Math.abs(g), b);
          if (energy > maxEnergy) maxEnergy = energy;
        }
      }

      if (moving && pointer) {
        const subSteps = Math.round(1 / TRAIL_CONFIG.scale);
        for (let step = 1; step <= subSteps; step += 1) {
          const factor = 1 - step / subSteps;
          stamp(
            pointer.x - vx * frames * factor,
            pointer.y - vy * frames * factor,
            vx,
            vy,
            frames,
            1 / (TRAIL_CONFIG.scale * subSteps),
          );
        }
      } else if (maxEnergy < 0.001) {
        for (let y = y0; y <= y1; y += 1) {
          data.fill(0, 4 * (x0 + G * y), 4 * (x1 + G * y + 1));
        }
        x0 = y0 = G;
        x1 = y1 = -1;
        active = false;
        return true;
      }

      active = x0 <= x1;
      return true;
    },
  };
}
