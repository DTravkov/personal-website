import {
  RED,
  RED2,
  fillDisc,
  fillPoly,
  fillRect,
  glowDisc,
  gray,
  hash2D,
  lerp,
  lineWidth,
  strokePoly,
  strokeRect,
  strokeRing,
  type Point,
  type SceneDrawer,
} from "@/shared/ascii/sceneDrawing";

export type LifeSceneId =
  | "calisthenics"
  | "nature"
  | "friends"
  | "pet"
  | "books"
  | "orbits"
  | "gamepad"
  | "guitar";

const TAU = Math.PI * 2;

/** Muscle-up on a pull-up bar with a rep counter. */
const drawCalisthenics: SceneDrawer = (c, S, t) => {
  const { w, h } = S;
  const L = h * 0.2;
  const lw = Math.max(lineWidth(S, 1.4), h * 0.035);
  const barY = h * 0.2;
  const cx = w * 0.5;
  const floor = h * 0.94;

  fillRect(c, cx - w * 0.32, barY - 4, w * 0.64, 8, 1);
  fillRect(c, cx - w * 0.32, barY, 6, floor - barY, 0.4);
  fillRect(c, cx + w * 0.32 - 6, barY, 6, floor - barY, 0.4);

  const cycle = (t / 3.4) % 1;
  const ease = (k: number) => k * k * (3 - 2 * k);
  // Shoulder height relative to the bar: hang, pull, transition, support, lower.
  let shoulder: number;
  if (cycle < 0.35) shoulder = lerp(L * 1.15, L * 0.1, ease(cycle / 0.35));
  else if (cycle < 0.5)
    shoulder = lerp(L * 0.1, -L * 0.75, ease((cycle - 0.35) / 0.15));
  else if (cycle < 0.68) shoulder = -L * 0.75;
  else shoulder = lerp(-L * 0.75, L * 1.15, ease((cycle - 0.68) / 0.32));

  const sy = barY + shoulder;
  const hip = sy + L * 1.05;
  const lean = Math.sin(cycle * TAU) * L * 0.12;
  const hands: Point[] = [
    [cx - L * 0.5, barY],
    [cx + L * 0.5, barY],
  ];
  const shoulders: Point[] = [
    [cx - L * 0.32, sy],
    [cx + L * 0.32, sy],
  ];

  shoulders.forEach((s, i) => {
    const hand = hands[i];
    const elbowX =
      (s[0] + hand[0]) / 2 +
      (i ? 1 : -1) *
        L *
        0.22 *
        Math.max(0, 1 - Math.abs(shoulder) / (L * 1.15));
    strokePoly(c, [s, [elbowX, (s[1] + hand[1]) / 2], hand], 0.85, lw);
  });
  strokePoly(
    c,
    [
      [cx + lean * 0.3, sy],
      [cx + lean, hip],
    ],
    1,
    lw * 1.7,
  );
  strokePoly(
    c,
    [
      [cx + lean - L * 0.12, hip],
      [cx + lean - L * 0.18, hip + L * 0.55],
      [cx + lean - L * 0.05, hip + L * 1.0],
    ],
    0.8,
    lw,
  );
  strokePoly(
    c,
    [
      [cx + lean + L * 0.12, hip],
      [cx + lean + L * 0.2, hip + L * 0.55],
      [cx + lean + L * 0.08, hip + L * 1.0],
    ],
    0.65,
    lw,
  );
  fillDisc(c, cx + lean * 0.2, sy - L * 0.42, L * 0.24, 1);
  fillDisc(c, cx - L * 0.5, barY, lw * 0.6, RED);
  fillDisc(c, cx + L * 0.5, barY, lw * 0.6, RED);

  c.fillStyle = gray(0.18);
  c.beginPath();
  c.ellipse(cx, floor, L * 0.7 + shoulder * 0.2, h * 0.02, 0, 0, TAU);
  c.fill();
  fillRect(c, 0, floor + 2, w, 3, 0.35);

  const reps = (Math.floor(t / 3.4) % 12) + 1;
  S.blank(1, 1, 10);
  S.text(1, 1, `reps ${String(reps).padStart(2, "0")}`, 3);
  S.text(1, 2, "muscle-up", 2);
};

/** Parallax mountains, a forest, a glittering river, clouds and a sun. */
const drawNature: SceneDrawer = (c, S, t) => {
  const { w, h } = S;

  glowDisc(c, w * 0.82, h * 0.22, h * 0.22, "rgba(255,60,60,0.55)");
  fillDisc(c, w * 0.82, h * 0.22, h * 0.09, RED);

  for (let k = 0; k < 3; k += 1) {
    const x = ((t * (8 + k * 5) + k * w * 0.4) % (w * 1.4)) - w * 0.2;
    const y = h * (0.12 + k * 0.08);
    for (let j = 0; j < 4; j += 1) {
      fillDisc(
        c,
        x + j * h * 0.07,
        y + (j % 2) * h * 0.02,
        h * (0.04 + (j % 2) * 0.015),
        0.55,
      );
    }
  }

  const layer = (
    base: number,
    amp: number,
    freq: number,
    value: number,
    speed: number,
  ) => {
    c.fillStyle = gray(value);
    c.beginPath();
    c.moveTo(0, h);
    for (let x = 0; x <= w; x += 4) {
      const u = x + t * speed;
      c.lineTo(
        x,
        h * base -
          Math.abs(Math.sin(u * freq)) * h * amp -
          Math.sin(u * freq * 2.7) * h * amp * 0.25,
      );
    }
    c.lineTo(w, h);
    c.fill();
  };
  layer(0.62, 0.3, 0.006, 0.22, 3);
  layer(0.72, 0.2, 0.011, 0.4, 7);

  for (let i = 0; i < 40; i += 1) {
    const x = (((((i * w) / 26 - t * 12) % (w + 40)) + w + 40) % (w + 40)) - 20;
    const base = h * 0.84;
    const treeH = h * (0.12 + 0.06 * hash2D(i, 2));
    fillPoly(
      c,
      [
        [x, base - treeH],
        [x - treeH * 0.32, base],
        [x + treeH * 0.32, base],
      ],
      0.62,
    );
  }
  fillRect(c, 0, h * 0.84, w, h * 0.16, 0.12);

  for (let i = 0; i < 26; i += 1) {
    const y = h * (0.87 + 0.11 * hash2D(i, 8));
    const x = (hash2D(i, 3) * w + t * (20 + 30 * hash2D(i, 4))) % w;
    fillRect(c, x, y, h * 0.06, 2, Math.sin(t * 3 + i) > 0.2 ? 0.95 : 0.4);
  }
};

/** A campfire with sparks and three silhouettes around it. */
const drawFriends: SceneDrawer = (c, S, t) => {
  const { w, h } = S;
  const fx = w * 0.5;
  const fy = h * 0.78;

  glowDisc(c, fx, fy - h * 0.1, h * 0.55, "rgba(255,70,50,0.35)");
  fillRect(c, 0, h * 0.86, w, h * 0.14, 0.12);

  const sit = (x: number, scale: number, face: number) => {
    fillDisc(c, x, h * 0.5 * scale + h * 0.22, h * 0.07, 0.5);
    fillPoly(
      c,
      [
        [x - h * 0.1, h * 0.86],
        [x - h * 0.07, h * 0.6],
        [x + h * 0.07, h * 0.6],
        [x + h * 0.12, h * 0.86],
      ],
      0.38,
    );
    fillDisc(
      c,
      x + face * h * 0.03,
      h * 0.5 * scale + h * 0.22,
      h * 0.03,
      0.75,
    );
  };
  sit(w * 0.2, 0.92, 1);
  sit(w * 0.8, 0.92, -1);
  sit(w * 0.34, 0.98, 1);

  strokePoly(
    c,
    [
      [fx - h * 0.12, fy + h * 0.06],
      [fx + h * 0.12, fy + h * 0.02],
    ],
    0.45,
    h * 0.03,
  );
  strokePoly(
    c,
    [
      [fx + h * 0.12, fy + h * 0.06],
      [fx - h * 0.12, fy + h * 0.02],
    ],
    0.45,
    h * 0.03,
  );

  for (let i = 0; i < 6; i += 1) {
    const phase = t * 6 + i * 1.3;
    const flameH = h * (0.18 + 0.08 * Math.sin(phase));
    const flameW = h * (0.05 + 0.02 * Math.sin(phase * 1.7));
    const ox = (i - 2.5) * h * 0.025 + Math.sin(phase * 0.8) * h * 0.01;
    fillPoly(
      c,
      [
        [fx + ox - flameW, fy],
        [fx + ox + Math.sin(phase) * flameW * 0.6, fy - flameH],
        [fx + ox + flameW, fy],
      ],
      i % 2 ? RED : "rgb(255,150,120)",
    );
  }
  fillPoly(
    c,
    [
      [fx - h * 0.04, fy],
      [fx, fy - h * 0.12],
      [fx + h * 0.04, fy],
    ],
    1,
  );

  for (let i = 0; i < 14; i += 1) {
    const k = (t * (0.4 + hash2D(i, 1) * 0.5) + hash2D(i, 2)) % 1;
    fillDisc(
      c,
      fx + Math.sin(k * 9 + i) * h * 0.08 * k,
      fy - h * 0.15 - k * h * 0.6,
      h * 0.012 * (1 - k) + 1,
      k < 0.6 ? RED : RED2,
    );
  }
};

/** A terminal printing `git log --graph`. */
const drawSideProjects: SceneDrawer = (c, S, t) => {
  const messages = [
    "feat: api",
    "fix: retry",
    "wip",
    "refactor",
    "test: io",
    "docs",
    "feat: ws",
    "chore: deps",
  ];
  const shift = Math.floor(t / 1.4);
  const rows = S.rows - 1;

  S.text(0, 0, "$ git log --graph --oneline", 2);
  for (let i = 0; i < rows - 1; i += 1) {
    const n = shift - i;
    const branch = hash2D(n, 3) < 0.35;
    const hex = Math.floor(hash2D(n, 7) * 0xffffff)
      .toString(16)
      .padStart(6, "0");
    S.text(0, 1 + i, branch ? "| * " : "* | ", i === 0 ? 3 : 4);
    S.text(4, 1 + i, hex.slice(0, 6), i === 0 ? 3 : 2);
    S.text(
      11,
      1 + i,
      (i === 0 ? "(HEAD) " : "") +
        messages[Math.floor(hash2D(n, 5) * messages.length)],
      i === 0 ? 0 : 1,
    );
  }
  fillRect(c, 0, S.ch, S.cw * 0.3, S.h, 0);
  if (Math.floor(t * 2) % 2) S.text(0, S.rows - 1, "_", 3);
};

/** An open book turning a page. */
const drawBooks: SceneDrawer = (c, S, t) => {
  const { w, h } = S;
  const cx = w / 2;
  const cy = h * 0.52;
  const pw = Math.min(w * 0.4, h * 0.7);
  const ph = pw * 0.72;

  fillPoly(
    c,
    [
      [cx - pw, cy - ph * 0.45],
      [cx, cy - ph * 0.55],
      [cx, cy + ph * 0.5],
      [cx - pw, cy + ph * 0.6],
    ],
    0.75,
  );
  fillPoly(
    c,
    [
      [cx + pw, cy - ph * 0.45],
      [cx, cy - ph * 0.55],
      [cx, cy + ph * 0.5],
      [cx + pw, cy + ph * 0.6],
    ],
    0.75,
  );
  for (let i = 0; i < 6; i += 1) {
    const y = cy - ph * 0.3 + i * ph * 0.14;
    fillRect(c, cx - pw * 0.85, y, pw * 0.7, ph * 0.04, 0.3);
    fillRect(c, cx + pw * 0.15, y, pw * (i === 5 ? 0.35 : 0.7), ph * 0.04, 0.3);
  }

  const k = (t * 0.45) % 1;
  const angle = k * Math.PI;
  const edge = cx + Math.cos(angle) * pw;
  const lift = Math.sin(angle) * ph * 0.18;
  fillPoly(
    c,
    [
      [cx, cy - ph * 0.55],
      [edge, cy - ph * 0.45 - lift],
      [edge, cy + ph * 0.6 - lift],
      [cx, cy + ph * 0.5],
    ],
    k < 0.5 ? 0.95 : 0.6,
  );
  fillRect(c, cx - 2, cy - ph * 0.55, 4, ph * 1.05, 0.2);
  fillDisc(c, cx + pw * 0.75, cy + ph * 0.48, h * 0.03, RED);
};

/** Orbits around a glowing core with occasional flashes. */
const drawOrbits: SceneDrawer = (c, S, t) => {
  const { w, h } = S;
  const cx = w / 2;
  const cy = h / 2;
  const R = Math.min(w, h * 1.6) * 0.38;

  glowDisc(c, cx, cy, R * 0.5, "rgba(255,50,50,0.6)");
  fillDisc(c, cx, cy, R * 0.12, RED);

  for (let k = 0; k < 3; k += 1) {
    const rot = k * 1.05 + t * 0.15;
    const tilt = 0.32;
    strokeRing(c, cx, cy, R, R * tilt, 0.35, lineWidth(S, 0.35), rot);
    const a = t * (1.2 + k * 0.4) + k * 2;
    const ex = Math.cos(a) * R;
    const ey = Math.sin(a) * R * tilt;
    const x = cx + ex * Math.cos(rot) - ey * Math.sin(rot);
    const y = cy + ex * Math.sin(rot) + ey * Math.cos(rot);
    const front = Math.sin(a) > 0;
    fillDisc(c, x, y, R * (front ? 0.09 : 0.06), front ? 1 : 0.5);
  }

  const flash = (t * 0.7) % 1;
  if (flash < 0.2) {
    const radius = R * 0.2 + flash * R * 3;
    strokeRing(
      c,
      cx,
      cy,
      radius,
      radius * 0.6,
      `rgba(255,60,60,${1 - flash * 5})`,
      lineWidth(S, 0.4),
    );
  }
};

/** A snake on a small screen above a gamepad with pressed buttons. */
const drawGamepad: SceneDrawer = (c, S, t) => {
  const { w, h } = S;
  const cx = w / 2;
  const sy = h * 0.06;
  const sw = Math.min(w * 0.5, h * 0.75);
  const sh = h * 0.36;

  strokeRect(c, cx - sw / 2, sy, sw, sh, 0.7, lineWidth(S, 0.4));
  const grid = 12;
  const cell = Math.min(sw, sh) / grid;
  const gx0 = cx - (grid * cell) / 2;
  const gy0 = sy + (sh - grid * cell) / 2;
  for (let i = 0; i < 7; i += 1) {
    const k = Math.floor(t * 6) - i;
    const a = k * 0.5;
    const x = Math.round(5.5 + Math.cos(a * 0.7) * 4);
    const y = Math.round(5.5 + Math.sin(a) * 3.5);
    fillRect(
      c,
      gx0 + x * cell,
      gy0 + y * cell,
      cell * 0.9,
      cell * 0.9,
      i === 0 ? 1 : 0.6,
    );
  }
  fillRect(c, gx0 + 8 * cell, gy0 + 2 * cell, cell * 0.9, cell * 0.9, RED);

  const py = h * 0.72;
  const pw = Math.min(w * 0.8, h * 1.1);
  const ph = h * 0.36;
  c.fillStyle = gray(0.45);
  c.beginPath();
  c.ellipse(cx - pw * 0.32, py + ph * 0.1, pw * 0.2, ph * 0.5, 0.3, 0, TAU);
  c.ellipse(cx + pw * 0.32, py + ph * 0.1, pw * 0.2, ph * 0.5, -0.3, 0, TAU);
  c.fill();
  fillRect(c, cx - pw * 0.34, py - ph * 0.35, pw * 0.68, ph * 0.6, 0.45);

  const dx = cx - pw * 0.3;
  const dy = py - ph * 0.05;
  const ds = ph * 0.12;
  fillRect(c, dx - ds * 1.5, dy - ds / 2, ds * 3, ds, 0.1);
  fillRect(c, dx - ds / 2, dy - ds * 1.5, ds, ds * 3, 0.1);

  const pressed = Math.floor(t * 3) % 4;
  const buttons: Point[] = [
    [0, -1],
    [-1, 0],
    [1, 0],
    [0, 1],
  ];
  buttons.forEach(([ax, ay], i) => {
    fillDisc(
      c,
      cx + pw * 0.3 + ax * ds * 1.4,
      dy + ay * ds * 1.4,
      ds * 0.6,
      i === pressed ? RED : 0.12,
    );
  });
};

/** A fretboard with strings that vibrate after a pluck and sound rings. */
const drawGuitar: SceneDrawer = (c, S, t) => {
  const { w, h } = S;
  const y0 = h * 0.3;
  const y1 = h * 0.7;
  const nx = w * 0.04;
  const ex = w * 0.72;

  fillRect(c, nx, y0, ex - nx, y1 - y0, 0.16);
  for (let f = 0; f < 10; f += 1) {
    const x =
      nx + ((ex - nx) * (1 - Math.pow(0.84, f + 1))) / (1 - Math.pow(0.84, 11));
    fillRect(c, x, y0, 3, y1 - y0, 0.5);
    if ([2, 4, 6, 8].includes(f)) {
      fillDisc(c, x - (ex - nx) * 0.03, (y0 + y1) / 2, h * 0.018, 0.4);
    }
  }
  fillDisc(c, w * 0.88, (y0 + y1) / 2, h * 0.24, 0.12);
  strokeRing(
    c,
    w * 0.88,
    (y0 + y1) / 2,
    h * 0.24,
    h * 0.24,
    0.5,
    lineWidth(S, 0.5),
  );

  const plucked = Math.floor(t * 1.5) % 6;
  const age = (t * 1.5) % 1;
  for (let s = 0; s < 6; s += 1) {
    const y = y0 + ((y1 - y0) * (s + 0.5)) / 6;
    const amp = s === plucked ? h * 0.05 * Math.exp(-age * 3) : 0;
    const pts: Point[] = [];
    for (let x = nx; x <= w; x += 4) {
      const u = (x - nx) / (w - nx);
      pts.push([x, y + amp * Math.sin(u * Math.PI) * Math.sin(t * 60 + s)]);
    }
    strokePoly(
      c,
      pts,
      s === plucked && age < 0.5 ? RED : 0.75 - s * 0.05,
      Math.max(1.5, h * (0.006 + s * 0.002)),
    );
  }

  for (let i = 0; i < 3; i += 1) {
    const k = (age + i / 3) % 1;
    const r = h * 0.24 + k * h * 0.3;
    strokeRing(
      c,
      w * 0.88,
      (y0 + y1) / 2,
      r,
      r,
      `rgba(255,60,60,${(1 - k) * 0.8})`,
      lineWidth(S, 0.3),
    );
  }
};

export const lifeScenes: Record<LifeSceneId, SceneDrawer> = {
  calisthenics: drawCalisthenics,
  nature: drawNature,
  friends: drawFriends,
  pet: drawSideProjects,
  books: drawBooks,
  orbits: drawOrbits,
  gamepad: drawGamepad,
  guitar: drawGuitar,
};

export function isLifeSceneId(value: string): value is LifeSceneId {
  return Object.hasOwn(lifeScenes, value);
}
