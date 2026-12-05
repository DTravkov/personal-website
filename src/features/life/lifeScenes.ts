import {
  RED,
  RED2,
  fillDisc,
  fillPoly,
  fillRect,
  gray,
  hash2D,
  lerp,
  lineWidth,
  strokePoly,
  strokeRing,
  type Point,
  type SceneDrawer,
} from "@/shared/ascii/sceneDrawing";

export type LifeSceneId =
  "calisthenics" | "nature" | "friends" | "pet" | "books" | "gamepad";

type SceneMetrics = Parameters<SceneDrawer>[1];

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

/** Mountains with sharp ridge lines, pine forest, river sparkles, bar clouds and a red sun. */
const drawNature: SceneDrawer = (c, S, t) => {
  const { w, h } = S;
  const edge = lineWidth(S, 0.6);

  fillDisc(c, w * 0.8, h * 0.24, h * 0.1, RED);
  strokeRing(c, w * 0.8, h * 0.24, h * 0.16, h * 0.16, 0.4, lineWidth(S, 0.4));

  // Clouds are stacks of flat bars that drift sideways.
  for (let k = 0; k < 3; k += 1) {
    const x = ((t * (6 + k * 4) + k * w * 0.4) % (w * 1.3)) - w * 0.15;
    const y = h * (0.1 + k * 0.1);
    [3, 6, 4].forEach((width, row) => {
      fillRect(
        c,
        x + (6 - width) * S.cw * 0.5,
        y + row * S.ch,
        width * S.cw,
        S.ch * 0.8,
        0.9,
      );
    });
  }

  const ridge = (
    base: number,
    amp: number,
    freq: number,
    fill: number,
    line: number,
    speed: number,
  ) => {
    const pts: Point[] = [];
    for (let x = 0; x <= w; x += 4) {
      const u = x + t * speed;
      pts.push([
        x,
        h * base -
          Math.abs(Math.sin(u * freq)) * h * amp -
          Math.sin(u * freq * 2.7) * h * amp * 0.25,
      ]);
    }
    fillPoly(c, [[0, h], ...pts, [w, h]], fill);
    strokePoly(c, pts, line, edge);
  };
  ridge(0.6, 0.3, 0.006, 0.1, 0.7, 3);
  ridge(0.72, 0.2, 0.011, 0.2, 1, 7);

  // Pines on the near slope, each with a trunk so the edges stay hard.
  const base = h * 0.84;
  for (let i = 0; i < 11; i += 1) {
    const x = (((((i * w) / 9 - t * 12) % (w + 60)) + w + 60) % (w + 60)) - 30;
    const treeH = h * (0.15 + 0.07 * hash2D(i, 2));
    fillPoly(
      c,
      [
        [x, base - treeH],
        [x - treeH * 0.3, base - treeH * 0.1],
        [x + treeH * 0.3, base - treeH * 0.1],
      ],
      0.85,
    );
    fillRect(c, x - 1.5, base - treeH * 0.1, 3, treeH * 0.1, 0.6);
  }

  fillRect(c, 0, base, w, h - base, 0.14);
  strokePoly(
    c,
    [
      [0, base],
      [w, base],
    ],
    1,
    lineWidth(S, 0.5),
  );

  for (let i = 0; i < 14; i += 1) {
    const y = h * (0.88 + 0.08 * hash2D(i, 8));
    const x = (hash2D(i, 3) * w + t * (20 + 30 * hash2D(i, 4))) % w;
    if (Math.sin(t * 3 + i) > 0.2) {
      fillRect(c, x, y, S.cw * 3, S.ch * 0.45, 1);
    }
  }
};

/** A campfire with sparks, twinkling stars and three silhouettes around it. */
const drawFriends: SceneDrawer = (c, S, t) => {
  const { w, h } = S;
  const fx = w * 0.5;
  const ground = h * 0.78;

  for (let i = 0; i < 22; i += 1) {
    const x = Math.floor(hash2D(i, 31) * S.cols);
    const y = Math.floor(hash2D(i, 32) * S.rows * 0.45);
    S.text(x, y, Math.sin(t * 2 + i * 1.9) > 0.35 ? "+" : ".", i % 3 ? 2 : 1);
  }

  strokePoly(
    c,
    [
      [0, ground],
      [w, ground],
    ],
    0.9,
    lineWidth(S, 0.5),
  );
  fillRect(c, 0, ground, w, h - ground, 0.12);

  // Logs under the fire.
  strokePoly(
    c,
    [
      [fx - h * 0.14, ground - h * 0.01],
      [fx + h * 0.14, ground - h * 0.06],
    ],
    0.7,
    h * 0.035,
  );
  strokePoly(
    c,
    [
      [fx + h * 0.14, ground - h * 0.01],
      [fx - h * 0.14, ground - h * 0.06],
    ],
    0.55,
    h * 0.035,
  );

  const fy = ground - h * 0.05;
  for (let i = 0; i < 6; i += 1) {
    const phase = t * 6 + i * 1.3;
    const flameH = h * (0.2 + 0.08 * Math.sin(phase));
    const flameW = h * (0.05 + 0.02 * Math.sin(phase * 1.7));
    const ox = (i - 2.5) * h * 0.03 + Math.sin(phase * 0.8) * h * 0.01;
    fillPoly(
      c,
      [
        [fx + ox - flameW, fy],
        [fx + ox + Math.sin(phase) * flameW * 0.6, fy - flameH],
        [fx + ox + flameW, fy],
      ],
      i % 2 ? RED : 1,
    );
  }

  // People sit on the ground with a gap between head and body so each reads clearly.
  const sit = (x: number, toward: number) => {
    const headY = ground - h * 0.3;
    fillDisc(c, x + toward * h * 0.02, headY, h * 0.062, 0.95);
    fillPoly(
      c,
      [
        [x - h * 0.065 + toward * h * 0.03, headY + h * 0.1],
        [x + h * 0.065 + toward * h * 0.03, headY + h * 0.1],
        [x + h * 0.09, ground - h * 0.005],
        [x - h * 0.09, ground - h * 0.005],
      ],
      0.6,
    );
  };
  sit(w * 0.2, 1);
  sit(w * 0.34, 1);
  sit(w * 0.8, -1);

  for (let i = 0; i < 14; i += 1) {
    const k = (t * (0.4 + hash2D(i, 1) * 0.5) + hash2D(i, 2)) % 1;
    fillDisc(
      c,
      fx + Math.sin(k * 9 + i) * h * 0.08 * k,
      fy - h * 0.16 - k * h * 0.5,
      h * 0.012 * (1 - k) + 1.6,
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

type TextSegment = [start: number, length: number];

/** Pseudo-text for one page: rows of "words", with a short last line per paragraph. */
function pageLines(
  seed: number,
  textWidth: number,
  rows: number,
): TextSegment[][] {
  const lines: TextSegment[][] = [];
  for (let r = 0; r < rows; r += 1) {
    const segments: TextSegment[] = [];
    if (r % 5 !== 4) {
      const limit =
        r % 5 === 3
          ? Math.floor(textWidth * (0.35 + 0.4 * hash2D(seed, r)))
          : textWidth;
      let pos = 0;
      while (pos < limit) {
        const length = Math.min(
          limit - pos,
          2 + Math.floor(hash2D(seed * 131 + r, pos) * 6),
        );
        segments.push([pos, length]);
        pos += length + 1;
      }
    }
    lines.push(segments);
  }
  return lines;
}

type PageGeometry = {
  /** Column next to the spine. */
  anchor: number;
  /** 1 for a page on the right of the spine, -1 for one on the left. */
  direction: 1 | -1;
  /** Columns currently visible (a page mid-turn is narrower than `full`). */
  visible: number;
  full: number;
  top: number;
  rows: number;
  seed: number;
  hideBelow: boolean;
};

/** One book page as text: frame, lines of words and a page number. */
function writePage(S: SceneMetrics, page: PageGeometry) {
  const { anchor, direction, visible, full, top, rows, seed } = page;
  if (visible < 2) return;

  const first = direction === 1 ? anchor : anchor - visible + 1;
  const bottom = top + rows - 1;
  const scale = visible / full;

  if (page.hideBelow) S.blank(first, top, visible, rows);

  S.text(first, top, "-".repeat(visible), 0);
  S.text(first, bottom, "-".repeat(visible), 0);
  const edge = direction === 1 ? first + visible - 1 : first;
  for (let y = top; y <= bottom; y += 1) S.text(edge, y, "|", 0);

  const textWidth = full - 4;
  const lines = pageLines(seed, textWidth, rows - 4);
  lines.forEach((segments, r) => {
    segments.forEach(([start, length]) => {
      const from = Math.round((2 + start) * scale);
      const span = Math.min(
        Math.max(1, Math.round(length * scale)),
        visible - 2 - from,
      );
      if (span < 1) return;
      const x =
        direction === 1 ? first + from : first + visible - 1 - from - span + 1;
      S.text(x, top + 2 + r, "=".repeat(span), r === 0 ? 0 : 1);
    });
  });

  const label = String(seed + 1);
  if (scale > 0.6) {
    const mid = first + Math.floor((visible - label.length) / 2);
    S.text(mid, bottom - 1, label, 2);
  }
}

/** An open book with text on both pages that turns a page every few seconds. */
const drawBooks: SceneDrawer = (_c, S, t) => {
  const reserved = 3; // rows left clear for the tile caption
  const rows = S.rows - reserved - 2;
  const pageCols = Math.min(
    Math.floor(rows * 1.5),
    Math.floor((S.cols - 4) / 2),
  );
  if (pageCols < 10 || rows < 8) return;

  const spine = Math.floor(S.cols / 2);
  const top = 1;
  const period = 4.5;
  const flipTime = 1.3;
  const spread = Math.floor(t / period);
  const inPeriod = t % period;
  const flip =
    inPeriod >= period - flipTime
      ? (inPeriod - (period - flipTime)) / flipTime
      : -1;
  const turning = flip >= 0;

  const page = (
    direction: 1 | -1,
    seed: number,
    visible = pageCols,
    hideBelow = false,
  ): PageGeometry => ({
    anchor: spine + direction,
    direction,
    visible,
    full: pageCols,
    top,
    rows,
    seed,
    hideBelow,
  });

  writePage(S, page(-1, spread * 2));
  writePage(S, page(1, turning ? (spread + 1) * 2 + 1 : spread * 2 + 1));

  for (let y = top; y < top + rows; y += 1) S.text(spine, y, "|", 0);
  S.text(spine, top, "+", 0);
  S.text(spine, top + rows - 1, "+", 0);

  // Red ribbon hanging out of the bottom of the right page.
  const ribbon = spine + pageCols - 5;
  for (let y = top + rows - 4; y <= top + rows; y += 1)
    S.text(ribbon, y, "||", 3);
  S.text(ribbon, top + rows + 1, "\\/", 3);

  if (turning) {
    const angle = flip * Math.PI;
    const visible = Math.round(pageCols * Math.abs(Math.cos(angle)));
    if (flip < 0.5) writePage(S, page(1, spread * 2 + 1, visible, true));
    else writePage(S, page(-1, (spread + 1) * 2, visible, true));
  }
};

/** Index of the cell at `step` along a cycle that visits every cell of a gw×gh grid (gh even). */
function cyclePosition(
  step: number,
  gw: number,
  gh: number,
): [x: number, y: number] {
  const length = gw * gh;
  const i = ((step % length) + length) % length;

  if (i < gw) return [i, 0];

  const body = i - gw;
  const rowCells = gw - 1;
  const bodyCells = rowCells * (gh - 1);
  if (body < bodyCells) {
    const row = 1 + Math.floor(body / rowCells);
    const offset = body % rowCells;
    // Odd rows run right to left, even rows left to right, never touching column 0.
    return row % 2 === 1 ? [gw - 1 - offset, row] : [1 + offset, row];
  }

  // Back up the free left column to the start.
  return [0, gh - 1 - (body - bodyCells)];
}

const SNAKE_SPEED = 9;
const CELL_COLS = 2;

/** An auto-playing snake on a bordered text screen, with arrows showing its heading. */
const drawVideoGame: SceneDrawer = (_c, S, t) => {
  const reserved = 3; // rows left clear for the tile caption
  const fieldCols = S.cols - 2;
  const gw = Math.floor(fieldCols / CELL_COLS);
  const gh = Math.floor((S.rows - 1 - 2 - reserved) / 2) * 2;
  if (gw < 4 || gh < 2) return;

  const left = Math.floor((S.cols - gw * CELL_COLS - 2) / 2);
  const top = 1;
  const originX = left + 1;
  const originY = top + 1;
  const cellAt = (x: number, y: number): [number, number] => [
    originX + x * CELL_COLS,
    originY + y,
  ];

  // Screen frame.
  const width = gw * CELL_COLS + 2;
  S.text(left, top, `+${"-".repeat(width - 2)}+`, 2);
  S.text(left, top + gh + 1, `+${"-".repeat(width - 2)}+`, 2);
  for (let y = 0; y < gh; y += 1) {
    S.text(left, originY + y, "|", 2);
    S.text(left + width - 1, originY + y, "|", 2);
  }

  // Faint grid so the empty field still reads as a screen.
  for (let y = 0; y < gh; y += 1) {
    for (let x = 0; x < gw; x += 1) {
      const [cx, cy] = cellAt(x, y);
      S.text(cx, cy, ".", 4);
    }
  }

  const length = gw * gh;
  const step = Math.floor(t * SNAKE_SPEED);
  const stride = Math.floor(length / 5) + 3;
  const firstFood = Math.floor(length / 3);
  const eaten = Math.max(0, Math.floor((step - firstFood) / stride) + 1);
  const foodStep = firstFood + eaten * stride;
  const snakeLength = 4 + (eaten % 10);

  const [fx, fy] = cyclePosition(foodStep, gw, gh);
  const [foodX, foodY] = cellAt(fx, fy);
  S.text(foodX, foodY, Math.floor(t * 3) % 2 ? "<>" : "()", 3);

  for (let k = snakeLength - 1; k >= 0; k -= 1) {
    const [x, y] = cyclePosition(step - k, gw, gh);
    const [cx, cy] = cellAt(x, y);
    if (k === 0) S.text(cx, cy, "@@", 0);
    else if (k >= snakeLength - 2) S.text(cx, cy, "::", 2);
    else S.text(cx, cy, "##", 1);
  }

  // Heading of the snake drives the arrow keys.
  const head = cyclePosition(step, gw, gh);
  const next = cyclePosition(step + 1, gw, gh);
  const dx = next[0] - head[0];
  const dy = next[1] - head[1];
  const heading = dx > 0 ? 3 : dx < 0 ? 0 : dy > 0 ? 2 : 1;
  const keys = ["[<]", "[^]", "[v]", "[>]"];
  const keysCol = left + width - keys.length * 4 + 1;
  keys.forEach((key, i) => {
    S.text(keysCol + i * 4, 0, key, i === heading ? 3 : 2);
  });

  S.text(left, 0, `score ${String(eaten % 1000).padStart(3, "0")}`, 1);
};

export const lifeScenes: Record<LifeSceneId, SceneDrawer> = {
  calisthenics: drawCalisthenics,
  nature: drawNature,
  friends: drawFriends,
  pet: drawSideProjects,
  books: drawBooks,
  gamepad: drawVideoGame,
};

export function isLifeSceneId(value: string): value is LifeSceneId {
  return Object.hasOwn(lifeScenes, value);
}
