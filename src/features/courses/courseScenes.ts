import {
  RED,
  fillDisc,
  fillRect,
  glowDisc,
  hash2D,
  lerp,
  lineWidth,
  pointAlong,
  strokePoly,
  strokeRect,
  strokeRing,
  type Point,
  type SceneDrawer,
} from "@/shared/ascii/sceneDrawing";

export type CourseSceneState = {
  index: number;
  yes: string;
  no: string;
};

type CourseScene = SceneDrawer<CourseSceneState>;

const drawControlFlow: CourseScene = (c, S, t) => {
  const { w, h } = S;
  const lw = lineWidth(S, 0.5);
  const cx = w * 0.42;
  const Y = [h * 0.1, h * 0.3, h * 0.52, h * 0.76];
  const bw = w * 0.34;
  const bh = h * 0.11;

  strokeRing(c, cx, Y[0], bw * 0.35, bh * 0.45, 0.8, lw);
  strokeRect(c, cx - bw / 2, Y[1] - bh / 2, bw, bh, 0.8, lw);
  strokePoly(
    c,
    [
      [cx, Y[2] - bh * 0.8],
      [cx + bw * 0.55, Y[2]],
      [cx, Y[2] + bh * 0.8],
      [cx - bw * 0.55, Y[2]],
    ],
    0.95,
    lw,
    true,
  );
  strokeRect(c, cx - bw / 2, Y[3] - bh / 2, bw, bh, 0.8, lw);

  const ex = w * 0.86;
  strokeRing(c, ex, Y[2], bw * 0.22, bh * 0.45, 0.6, lw);

  const route: Point[] = [
    [cx, Y[0]],
    [cx, Y[1]],
    [cx, Y[2]],
    [cx, Y[3]],
    [cx, Y[3] + bh],
    [cx - bw * 0.78, Y[3] + bh],
    [cx - bw * 0.78, Y[2]],
    [cx - bw * 0.55, Y[2]],
  ];
  strokePoly(
    c,
    [
      [cx, Y[0] + bh * 0.45],
      [cx, Y[1] - bh / 2],
    ],
    0.45,
    lw,
  );
  strokePoly(
    c,
    [
      [cx, Y[1] + bh / 2],
      [cx, Y[2] - bh * 0.8],
    ],
    0.45,
    lw,
  );
  strokePoly(
    c,
    [
      [cx, Y[2] + bh * 0.8],
      [cx, Y[3] - bh / 2],
    ],
    0.45,
    lw,
  );
  strokePoly(
    c,
    [
      [cx, Y[3] + bh / 2],
      [cx, Y[3] + bh],
      [cx - bw * 0.78, Y[3] + bh],
      [cx - bw * 0.78, Y[2]],
      [cx - bw * 0.55, Y[2]],
    ],
    0.45,
    lw,
  );
  strokePoly(
    c,
    [
      [cx + bw * 0.55, Y[2]],
      [ex - bw * 0.22, Y[2]],
    ],
    0.3,
    lw,
  );

  const [mx, my] = pointAlong(route, (t * 0.22) % 1);
  glowDisc(c, mx, my, S.cw * 3, "rgba(255,40,40,0.9)");
  fillDisc(c, mx, my, S.cw * 0.8, RED);

  S.label(cx, Y[0], "start", 1);
  S.label(cx, Y[1], "i = 0", 0);
  S.label(cx, Y[2], "i < n ?", 3);
  S.label(cx, Y[3], "sum += i", 0);
  S.label(ex, Y[2], "end", 2);
  S.label(cx + bw * 0.8, Y[2] - S.ch, S.state.no, 2);
  S.label(cx + S.cw * 4, (Y[2] + Y[3]) / 2, S.state.yes, 2);
  S.text(1, S.rows - 1, `i = ${Math.floor(t * 0.22) % 10}`, 2);
};

const drawModules: CourseScene = (c, S, t) => {
  const { w, h } = S;
  const lw = lineWidth(S, 0.5);
  const tree = [
    "project/",
    "|- main.py",
    "|- io.py",
    "|- utils/",
    "|  |- __init__.py",
    "|  `- text.py",
    "`- tests/",
    "   `- test_io.py",
  ];
  const active = Math.floor(t * 0.8) % 3;
  tree.forEach((line, i) => {
    const lit =
      (active === 0 && i === 2) ||
      (active === 1 && i === 5) ||
      (active === 2 && i === 7);
    S.text(1, 1 + i, line, i === 0 ? 0 : lit ? 3 : 1);
  });

  const modules: Array<[number, number, string]> = [
    [w * 0.62, h * 0.18, "main.py"],
    [w * 0.45, h * 0.6, "io.py"],
    [w * 0.8, h * 0.6, "utils"],
    [w * 0.62, h * 0.88, "tests"],
  ];
  const links: Array<[number, number]> = [
    [0, 1],
    [0, 2],
    [3, 1],
  ];

  links.forEach(([a, b], i) => {
    strokePoly(
      c,
      [
        [modules[a][0], modules[a][1]],
        [modules[b][0], modules[b][1]],
      ],
      i === active ? 0.7 : 0.25,
      lw,
    );
    if (i === active) {
      const k = (t * 0.8) % 1;
      fillDisc(
        c,
        lerp(modules[a][0], modules[b][0], k),
        lerp(modules[a][1], modules[b][1], k),
        S.cw,
        RED,
      );
    }
  });

  modules.forEach(([x, y, name], i) => {
    fillRect(c, x - w * 0.09, y - h * 0.07, w * 0.18, h * 0.14, 0.12);
    strokeRect(
      c,
      x - w * 0.09,
      y - h * 0.07,
      w * 0.18,
      h * 0.14,
      i === 0 ? 1 : 0.7,
      lw,
    );
    S.label(x, y, name, i === 0 ? 0 : 1);
  });

  S.text(
    Math.round((w * 0.35) / S.cw),
    S.rows - 1,
    ["import io", "from utils import text", "from io import read"][active],
    3,
  );
};

const drawInheritance: CourseScene = (c, S, t) => {
  const { w, h } = S;
  const lw = lineWidth(S, 0.5);
  const nodes: Array<[number, number, string]> = [
    [w * 0.5, h * 0.12, "Shape"],
    [w * 0.22, h * 0.48, "Circle"],
    [w * 0.62, h * 0.48, "Rect"],
    [w * 0.88, h * 0.48, "Text"],
    [w * 0.62, h * 0.82, "Square"],
  ];
  const edges: Array<[number, number]> = [
    [0, 1],
    [0, 2],
    [0, 3],
    [2, 4],
  ];
  const route = [
    [0, 1],
    [0, 2, 4],
    [0, 3],
  ][Math.floor(t * 0.5) % 3];

  edges.forEach(([a, b]) => {
    const on = route.includes(a) && route.includes(b);
    strokePoly(
      c,
      [
        [nodes[b][0], nodes[b][1] - h * 0.08],
        [nodes[a][0], nodes[a][1] + h * 0.08],
      ],
      on ? RED : 0.3,
      lw,
    );
  });

  nodes.forEach(([x, y, name], i) => {
    const on = route.includes(i);
    const bw = w * 0.2;
    const bh = h * 0.16;
    fillRect(c, x - bw / 2, y - bh / 2, bw, bh, on ? 0.18 : 0.08);
    strokeRect(c, x - bw / 2, y - bh / 2, bw, bh, on ? 1 : 0.5, lw);
    S.label(x, y - h * 0.03, name, on ? 0 : 1);
    S.label(x, y + h * 0.04, i === 0 ? "+area()" : "+draw()", 2);
  });

  S.text(
    1,
    S.rows - 1,
    `${nodes[route[route.length - 1]][2]} extends ${nodes[route[route.length - 2]][2]}`,
    3,
  );
};

const drawSorting: CourseScene = (c, S, t) => {
  const { w, h } = S;
  const n = Math.max(12, Math.min(28, Math.floor(S.cols / 3)));
  const start = Array.from(
    { length: n },
    (_, i) => 0.12 + 0.86 * hash2D(i, 41),
  );

  const swaps: number[] = [];
  const probe = start.slice();
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n - 1 - i; j += 1) {
      swaps.push(j);
      if (probe[j] > probe[j + 1]) {
        [probe[j], probe[j + 1]] = [probe[j + 1], probe[j]];
      }
    }
  }

  const total = swaps.length + 40;
  const step = Math.floor(t * 26) % total;
  const bars = start.slice();
  for (let s = 0; s < Math.min(step, swaps.length); s += 1) {
    const j = swaps[s];
    if (bars[j] > bars[j + 1]) {
      [bars[j], bars[j + 1]] = [bars[j + 1], bars[j]];
    }
  }

  const current = step < swaps.length ? swaps[step] : -1;
  const bw = w / n;
  bars.forEach((value, i) => {
    const bh = value * h * 0.78;
    fillRect(
      c,
      i * bw + bw * 0.18,
      h * 0.88 - bh,
      bw * 0.64,
      bh,
      i === current || i === current + 1 ? RED : 0.25 + value * 0.7,
    );
  });
  fillRect(c, 0, h * 0.9, w, 2, 0.5);

  S.text(1, 0, `bubble sort · n = ${n} · O(n²)`, 2);
  S.text(
    1,
    S.rows - 1,
    current >= 0 ? `compare [${current}] [${current + 1}]` : "sorted",
    current >= 0 ? 3 : 0,
  );
};

const drawJoin: CourseScene = (c, S, t) => {
  const lw = lineWidth(S, 0.45);
  const { cw, ch } = S;
  const ax = 1;
  const bx = Math.round(S.cols * 0.56);
  const y0 = 2;
  const students = [
    ["id", "name"],
    ["1", "s_01"],
    ["2", "s_02"],
    ["3", "s_03"],
    ["4", "s_04"],
  ];
  const enrollments = [
    ["student", "course"],
    ["2", "DB"],
    ["1", "OOP"],
    ["4", "Web"],
    ["3", "ADS"],
  ];
  const active = 1 + (Math.floor(t * 1.1) % 4);
  const match = enrollments.findIndex((row) => row[0] === students[active][0]);

  S.text(ax, y0 - 1, "students", 3);
  S.text(bx, y0 - 1, "enrollments", 3);
  students.forEach((row, i) => {
    S.text(
      ax,
      y0 + 1 + i,
      `${row[0].padEnd(4)}${row[1]}`,
      i === 0 ? 2 : i === active ? 0 : 1,
    );
  });
  enrollments.forEach((row, i) => {
    S.text(
      bx,
      y0 + 1 + i,
      `${row[0].padEnd(9)}${row[1]}`,
      i === 0 ? 2 : i === match ? 0 : 1,
    );
  });

  strokeRect(c, (ax - 0.5) * cw, (y0 + 0.5) * ch, 12 * cw, 5.4 * ch, 0.5, lw);
  strokeRect(c, (bx - 0.5) * cw, (y0 + 0.5) * ch, 15 * cw, 5.4 * ch, 0.5, lw);
  fillRect(c, (ax - 0.5) * cw, (y0 + 1 + active) * ch, 12 * cw, ch, 0.12);
  fillRect(c, (bx - 0.5) * cw, (y0 + 1 + match) * ch, 15 * cw, ch, 0.12);

  const from: Point = [(ax + 11.5) * cw, (y0 + 1.5 + active) * ch];
  const to: Point = [(bx - 0.5) * cw, (y0 + 1.5 + match) * ch];
  const midX = (from[0] + to[0]) / 2;
  strokePoly(c, [from, [midX, from[1]], [midX, to[1]], to], RED, lw);

  const queryRow = y0 + 8;
  if (queryRow + 2 < S.rows) {
    S.text(ax, queryRow, "SELECT name, course FROM students JOIN ...", 2);
    for (let i = 1; i <= active; i += 1) {
      const joined = enrollments.find((row) => row[0] === students[i][0]);
      if (joined && queryRow + 1 + i < S.rows) {
        S.text(
          ax + 2,
          queryRow + 1 + i,
          `${students[i][1].padEnd(7)}${joined[1]}`,
          i === active ? 3 : 1,
        );
      }
    }
  }
};

const drawHttp: CourseScene = (c, S, t) => {
  const { w, h } = S;
  const lw = lineWidth(S, 0.5);
  const cycle = (t * 0.35) % 1;
  const left: Point = [w * 0.16, h * 0.42];
  const right: Point = [w * 0.84, h * 0.42];
  const bw = w * 0.2;
  const bh = h * 0.34;

  [left, right].forEach(([x, y], i) => {
    fillRect(c, x - bw / 2, y - bh / 2, bw, bh, 0.1);
    strokeRect(c, x - bw / 2, y - bh / 2, bw, bh, 0.85, lw);
    fillRect(c, x - bw / 2, y - bh / 2, bw, S.ch, 0.45);
    S.label(x, y + S.ch * 0.5, i ? "api" : "browser", i ? 0 : 1);
  });

  strokePoly(
    c,
    [
      [left[0] + bw / 2, left[1] - h * 0.06],
      [right[0] - bw / 2, right[1] - h * 0.06],
    ],
    0.25,
    lw,
  );
  strokePoly(
    c,
    [
      [right[0] - bw / 2, right[1] + h * 0.06],
      [left[0] + bw / 2, right[1] + h * 0.06],
    ],
    0.25,
    lw,
  );

  const outbound = cycle < 0.5;
  const k = outbound ? cycle * 2 : (cycle - 0.5) * 2;
  const x = outbound
    ? lerp(left[0] + bw / 2, right[0] - bw / 2, k)
    : lerp(right[0] - bw / 2, left[0] + bw / 2, k);
  const y = outbound ? left[1] - h * 0.06 : right[1] + h * 0.06;
  glowDisc(
    c,
    x,
    y,
    S.cw * 4,
    outbound ? "rgba(255,40,40,0.9)" : "rgba(255,255,255,0.8)",
  );
  fillDisc(c, x, y, S.cw * 0.9, outbound ? RED : 1);

  S.label(w / 2, left[1] - h * 0.16, "GET /users", outbound ? 3 : 2);
  S.label(
    w / 2,
    right[1] + h * 0.16,
    "200 OK · application/json",
    outbound ? 2 : 0,
  );
  S.text(1, S.rows - 2, "HTTP/1.1 · REST · JSON", 2);
};

const drawCpu: CourseScene = (c, S, t) => {
  const { w, h } = S;
  const lw = lineWidth(S, 0.5);
  const size = Math.min(w * 0.5, h * 0.7);
  const x0 = w * 0.08;
  const y0 = (h - size) / 2;

  fillRect(c, x0, y0, size, size, 0.08);
  strokeRect(c, x0, y0, size, size, 0.9, lw);

  for (let i = 0; i < 8; i += 1) {
    const p = y0 + ((i + 0.5) * size) / 8;
    fillRect(c, x0 - S.cw * 1.4, p - 2, S.cw * 1.2, 4, 0.5);
    fillRect(c, x0 + size + S.cw * 0.2, p - 2, S.cw * 1.2, 4, 0.5);
  }

  for (let k = 0; k < 4; k += 1) {
    const cx = x0 + size * (0.1 + (k % 2) * 0.42);
    const cy = y0 + size * (0.1 + (k >> 1) * 0.3);
    const on = Math.sin(t * 3 + k * 1.7) > 0.2;
    fillRect(c, cx, cy, size * 0.36, size * 0.24, on ? 0.55 : 0.22);
    S.label(cx + size * 0.18, cy + size * 0.12, `core ${k}`, on ? 0 : 2);
  }

  const fills = [
    0.5 + 0.5 * Math.sin(t * 2.1),
    0.5 + 0.5 * Math.sin(t * 1.3 + 1),
    0.5 + 0.5 * Math.sin(t * 0.7 + 2),
  ];
  ["L1", "L2", "L3"].forEach((name, i) => {
    const y = y0 + size * (0.7 + i * 0.1);
    fillRect(c, x0 + size * 0.1, y, size * 0.8, size * 0.06, 0.15);
    fillRect(
      c,
      x0 + size * 0.1,
      y,
      size * 0.8 * fills[i],
      size * 0.06,
      i === 0 ? RED : 0.7,
    );
    S.text(
      Math.round((x0 + size * 0.1) / S.cw) - 3,
      Math.round((y + size * 0.03) / S.ch - 0.5),
      name,
      2,
    );
  });

  const rx = w * 0.72;
  const rw = w * 0.22;
  for (let i = 0; i < 6; i += 1) {
    fillRect(c, rx, y0 + (i * size) / 6 + 4, rw, size / 6 - 8, 0.18);
    strokeRect(c, rx, y0 + (i * size) / 6 + 4, rw, size / 6 - 8, 0.5, lw * 0.6);
  }
  S.label(rx + rw / 2, y0 - S.ch, "RAM", 1);

  for (let j = 0; j < 4; j += 1) {
    const k = (t * 0.9 + j / 4) % 1;
    fillDisc(
      c,
      lerp(x0 + size + S.cw * 1.6, rx, k),
      y0 + size * (0.2 + j * 0.2),
      S.cw * 0.6,
      0.95,
    );
  }
  S.text(1, S.rows - 1, "fetch → decode → execute", 2);
};

/** One scene per course, in the same order as `courses.items` in the dictionaries. */
const COURSE_SCENES: CourseScene[] = [
  drawControlFlow,
  drawModules,
  drawInheritance,
  drawSorting,
  drawJoin,
  drawHttp,
  drawCpu,
];

export const courseSceneCount = COURSE_SCENES.length;

export const drawCourseScene: CourseScene = (c, S, t) => {
  COURSE_SCENES[S.state.index]?.(c, S, t);
};
