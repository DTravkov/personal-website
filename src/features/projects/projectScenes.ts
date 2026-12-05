import {
  RED,
  fillDisc,
  fillPoly,
  fillRect,
  hash2D,
  lerp,
  lineWidth,
  strokePoly,
  type Point,
  type SceneDrawer,
} from "@/shared/ascii/sceneDrawing";
import type { Dictionary } from "@/shared/i18n/types";

export type ProjectSceneId = "lms" | "repl" | "board";

/** Localized text the scenes print on screen. */
export type ProjectSceneText = Dictionary["projects"]["scenes"];

type ProjectScene = SceneDrawer<ProjectSceneText>;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

const LMS_COURSES = [
  "PP I",
  "PP II",
  "OOP",
  "ADS",
  "Databases",
  "Web Dev",
  "Comp Arch",
];

const LMS_LOG = [
  "load students.txt ... ok",
  "open course OOP",
  "enroll student_07 -> OOP",
  "grade student_03 OOP 88",
  "list --course ADS",
  "save students.txt ... ok",
  "open course Databases",
  "enroll student_11 -> Databases",
];

/** A whole console application: menu, table and command log. The views switch on their own. */
const drawLms: ProjectScene = (c, S, t) => {
  const text = S.state.lms;
  const view = Math.floor(t / 4) % 3;
  const sidebar = Math.min(18, Math.round(S.cols * 0.24));
  const x0 = sidebar + 2;

  S.text(1, 0, text.title, 0);
  S.text(S.cols - 12, 0, "java · tui", 2);
  fillRect(c, 0, S.ch * 1.35, S.w, 2, 0.5);

  text.menu.forEach((item, i) => {
    const on = i === view;
    if (on) fillRect(c, 0, (2.5 + i * 1.5) * S.ch, sidebar * S.cw, S.ch, 0.14);
    S.text(1, 2.5 + i * 1.5, (on ? "> " : "  ") + item, on ? 3 : 1);
  });
  fillRect(c, (sidebar + 0.5) * S.cw, S.ch * 1.6, 2, S.h - S.ch * 3.2, 0.4);

  const head = text.headings[view];
  const rows = Math.max(3, Math.min(S.rows - 8, view === 1 ? 7 : 12));
  const scroll = view === 1 ? 0 : Math.floor(t * 1.5) % 12;
  const selected = view === 1 ? Math.floor(t * 1.2) % 7 : 2;

  S.text(x0, 2, head[0].padEnd(7) + head[1].padEnd(16) + head[2], 2);
  fillRect(c, x0 * S.cw, S.ch * 3.1, S.w - x0 * S.cw, 2, 0.35);

  for (let i = 0; i < rows; i += 1) {
    const n = i + scroll;
    const y = 3.5 + i;
    const on = i === selected;
    if (on) fillRect(c, (x0 - 0.5) * S.cw, y * S.ch, S.w, S.ch, 0.1);

    const id =
      view === 1
        ? `C-${String(n + 1).padStart(2, "0")}`
        : `S-${String(n + 1).padStart(3, "0")}`;
    const name =
      view === 1
        ? LMS_COURSES[n % 7]
        : view === 2
          ? LMS_COURSES[(n * 3) % 7]
          : `student_${String(n + 1).padStart(2, "0")}`;
    S.text(x0, y, id.padEnd(7) + name.padEnd(16), on ? 0 : 1);

    if (view === 0) {
      S.text(x0 + 23, y, `IS-${21 + (n % 3)}`, 2);
    } else if (view === 1) {
      S.text(x0 + 23, y, String(5 + (n % 2)), 2);
    } else {
      const progress = 0.3 + 0.7 * hash2D(n, 3);
      const barX = (x0 + 23) * S.cw;
      const barW = Math.max(0, S.w - barX - S.cw);
      fillRect(c, barX, (y + 0.3) * S.ch, barW, S.ch * 0.4, 0.15);
      fillRect(
        c,
        barX,
        (y + 0.3) * S.ch,
        barW * progress,
        S.ch * 0.4,
        on ? RED : 0.7,
      );
    }
  }

  const logY = 3.5 + rows + 1.5;
  const logLines = Math.min(8, Math.floor(S.rows - 2 - logY - 1));
  if (logLines >= 3) {
    fillRect(c, x0 * S.cw, (logY - 0.4) * S.ch, S.w - x0 * S.cw, 2, 0.35);
    S.text(x0, logY, text.log, 2);
    const k = Math.floor(t * 1.6);
    for (let i = 0; i < logLines; i += 1) {
      const j = k - (logLines - 1) + i;
      if (j < 0) continue;
      const line = LMS_LOG[j % LMS_LOG.length];
      const last = i === logLines - 1;
      const typed = last
        ? line.slice(0, Math.floor(((t * 1.6) % 1) * line.length * 1.6))
        : line;
      S.text(
        x0,
        logY + 1 + i,
        `> ${typed}${last && Math.floor(t * 3) % 2 ? "_" : ""}`,
        last ? 0 : line.endsWith("ok") ? 1 : 2,
      );
    }
  }

  fillRect(c, 0, (S.rows - 1.6) * S.ch, S.w, 2, 0.5);
  S.text(1, S.rows - 1, text.keys, 2);
  S.text(
    S.cols - 10,
    S.rows - 1,
    view === 1 ? `${selected + 1}/7` : `${scroll + 1}/24`,
    3,
  );
};

const REPL_SOURCE = [
  "var a = 2;",
  "var b = 3;",
  "",
  "func sum(x, y) {",
  "  return x + y;",
  "}",
  "",
  "print sum(a, b) * 2;",
];

const REPL_TOKENS = [
  "VAR",
  "IDENT a",
  "EQUAL",
  "NUMBER 2",
  "SEMI",
  "VAR",
  "IDENT b",
  "EQUAL",
  "NUMBER 3",
  "SEMI",
  "FUN",
  "IDENT sum",
  "LPAREN",
  "...",
  "PRINT",
  "IDENT sum",
  "LPAREN",
  "IDENT a",
  "COMMA",
  "IDENT b",
  "RPAREN",
  "STAR",
  "NUMBER 2",
  "SEMI",
  "EOF",
];

/** Source on the left, token stream and parse tree on the right, program output below. */
const drawRepl: ProjectScene = (c, S, t) => {
  const keyword = /^(var|func|return|print)$/;
  const cycle = t % 12;
  const half = Math.round(S.cols * 0.46);

  S.text(1, 0, "main.gate", 2);
  S.text(half + 2, 0, "tokens", 2);

  let budget = Math.floor(cycle * 22);
  REPL_SOURCE.forEach((line, i) => {
    S.text(0, 2 + i, String(i + 1).padStart(2), 4);
    let x = 3;
    for (const token of line.split(/(\s+|[(){};,*+=])/)) {
      if (!token) continue;
      const tier = keyword.test(token)
        ? 3
        : /^\d+$/.test(token)
          ? 0
          : /^[(){};,*+=]$/.test(token)
            ? 2
            : 1;
      S.text(x, 2 + i, token.slice(0, Math.max(0, budget)), tier);
      budget -= token.length;
      x += token.length;
    }
  });
  fillRect(c, (half + 0.5) * S.cw, S.ch, 2, S.h - S.ch * 4, 0.35);

  const scanned = Math.min(REPL_TOKENS.length, Math.floor(cycle * 3));
  const visible = Math.max(1, Math.floor((S.rows - 4) * 0.45));
  for (let i = 0; i < visible; i += 1) {
    const j = scanned - visible + i;
    if (j < 0) continue;
    S.text(half + 2, 2 + i, REPL_TOKENS[j], j === scanned - 1 ? 3 : 2);
  }

  // The parse tree grows once the scanner has reached the end.
  const ay = 2 + visible + 1;
  const cx = (half + (S.cols - half) / 2) * S.cw;
  const growth = clamp01((cycle - 8) / 2);
  if (growth > 0 && ay + 6 < S.rows) {
    const nodes: Array<[number, number, string]> = [
      [cx, ay, "print"],
      [cx, ay + 2, "*"],
      [cx - S.cw * 8, ay + 4, "sum()"],
      [cx + S.cw * 8, ay + 4, "2"],
      [cx - S.cw * 13, ay + 6, "a"],
      [cx - S.cw * 3, ay + 6, "b"],
    ];
    const edges: Array<[number, number]> = [
      [0, 1],
      [1, 2],
      [1, 3],
      [2, 4],
      [2, 5],
    ];
    const shown = Math.ceil(growth * nodes.length);
    edges.forEach(([a, b]) => {
      if (b < shown) {
        strokePoly(
          c,
          [
            [nodes[a][0], (nodes[a][1] + 0.9) * S.ch],
            [nodes[b][0], (nodes[b][1] + 0.1) * S.ch],
          ],
          0.4,
          lineWidth(S, 0.4),
        );
      }
    });
    nodes.slice(0, shown).forEach(([x, y, name], i) => {
      const col = Math.round(x / S.cw - name.length / 2);
      S.blank(col - 1, y, name.length + 2);
      S.text(col, y, name, i === 0 ? 3 : 0);
    });
  }

  fillRect(c, 0, (S.rows - 2.6) * S.ch, S.w, 2, 0.5);
  S.text(0, S.rows - 2, `> ${cycle > 10 ? "10" : ""}`, cycle > 10 ? 0 : 2);
  if (Math.floor(t * 2) % 2) S.text(cycle > 10 ? 5 : 2, S.rows - 2, "_", 3);
};

function rectangleOutline(x: number, y: number, w: number, h: number): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i <= 40; i += 1) {
    const u = (i / 40) * 4;
    const side = Math.floor(u);
    const f = u - side;
    pts.push(
      side === 0
        ? [x + w * f, y]
        : side === 1
          ? [x + w, y + h * f]
          : side === 2
            ? [x + w * (1 - f), y + h]
            : [x, y + h * (1 - f)],
    );
  }
  return pts;
}

/** A shared whiteboard: shapes get drawn, notes appear and two named cursors move around. */
const drawBoard: ProjectScene = (c, S, t) => {
  const text = S.state.board;
  const { w, h } = S;
  const lw = lineWidth(S, 0.5);
  const k = (t % 14) / 14;

  for (let y = S.ch; y < h; y += S.ch * 2) {
    for (let x = S.cw * 2; x < w; x += S.cw * 4) fillDisc(c, x, y, 1.6, 0.35);
  }

  const draw = (
    pts: Point[],
    from: number,
    to: number,
    value: number | string,
  ) => {
    const q = clamp01((k - from) / (to - from));
    if (q <= 0) return;
    const n = Math.max(2, Math.ceil(q * (pts.length - 1)) + 1);
    strokePoly(c, pts.slice(0, n), value, lw);
  };

  draw(rectangleOutline(w * 0.08, h * 0.16, w * 0.3, h * 0.28), 0.02, 0.2, 0.9);
  draw(
    rectangleOutline(w * 0.58, h * 0.52, w * 0.3, h * 0.26),
    0.25,
    0.42,
    0.9,
  );
  draw(
    Array.from({ length: 30 }, (_, i): Point => [
      lerp(w * 0.38, w * 0.58, i / 29),
      h * 0.3 + Math.sin((i / 29) * Math.PI) * h * 0.18 + (i / 29) * h * 0.35,
    ]),
    0.45,
    0.58,
    RED,
  );

  if (k > 0.6) {
    fillRect(c, w * 0.14, h * 0.6, w * 0.17, h * 0.2, 0.5);
    S.label(w * 0.225, h * 0.7, text.idea, 0);
  }
  if (k > 0.66) {
    fillRect(c, w * 0.66, h * 0.12, w * 0.17, h * 0.2, 0.5);
    S.label(w * 0.745, h * 0.22, "api", 0);
  }
  if (k > 0.2) S.label(w * 0.23, h * 0.3, "front", 1);
  if (k > 0.42) S.label(w * 0.73, h * 0.65, "back", 1);

  const cursor = (
    cx: number,
    cy: number,
    value: number | string,
    name: string,
    tier: number,
  ) => {
    fillPoly(
      c,
      [
        [cx, cy],
        [cx + S.cw * 2.2, cy + S.ch * 1.4],
        [cx + S.cw * 0.6, cy + S.ch * 1.5],
        [cx, cy + S.ch * 2.4],
      ],
      value,
    );
    S.text(Math.round(cx / S.cw) + 3, Math.round(cy / S.ch) + 2, name, tier);
  };
  cursor(
    w * (0.3 + 0.25 * Math.sin(t * 0.7)),
    h * (0.4 + 0.25 * Math.sin(t * 1.1)),
    RED,
    text.me,
    3,
  );
  cursor(
    w * (0.65 + 0.2 * Math.sin(t * 0.5 + 2)),
    h * (0.35 + 0.2 * Math.cos(t * 0.9)),
    1,
    text.friend,
    0,
  );
  S.text(1, S.rows - 1, text.online, 2);
};

export const projectScenes: Record<ProjectSceneId, ProjectScene> = {
  lms: drawLms,
  repl: drawRepl,
  board: drawBoard,
};

export function isProjectSceneId(value: string): value is ProjectSceneId {
  return Object.hasOwn(projectScenes, value);
}
