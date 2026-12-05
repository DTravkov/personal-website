import {
  RED,
  RED2,
  fillDisc,
  fillRect,
  gray,
  hash2D,
  lerp,
  strokePoly,
  strokeRect,
  strokeRing,
  type SceneDrawer,
} from "@/shared/ascii/sceneDrawing";
import { mountAsciiScene } from "@/shared/ascii/mountAsciiScene";

export type AboutSceneName = "unity" | "bug" | "backend";

type SceneMetrics = Parameters<SceneDrawer>[1];

function drawUnityScene(
  c: CanvasRenderingContext2D,
  S: SceneMetrics,
  t: number,
) {
  const { w, h, cw } = S;
  const side = S.cols >= 58 ? Math.round(S.cols * 0.26) : 0;
  const gx = side * cw;
  const gw = w - gx;

  if (side > 0) {
    fillRect(c, gx - cw * 0.6, 0, cw * 0.35, h, 0.25);
    [
      "Hierarchy",
      "",
      "v SampleScene",
      "  Main Camera",
      "  Player",
      "  Platforms",
      "  Coins",
      "  UI",
    ].forEach((line, index) => {
      S.text(
        1,
        1 + index,
        line.slice(0, side - 2),
        index === 0 ? 2 : index === 4 ? 3 : 1,
      );
    });
    S.text(1, S.rows - 2, "Inspector", 2);
  }

  const speed = 64;
  const cam = t * speed;
  const P = 140;
  const ground = h * 0.93;
  const top = (k: number) =>
    h * (0.6 + 0.16 * Math.sin(k * 1.9) + 0.05 * Math.sin(k * 4.3));

  for (let i = 0; i < 30; i += 1) {
    const x = gx + ((((hash2D(i, 3) * gw * 3 - cam * 0.15) % gw) + gw) % gw);
    fillDisc(c, x, hash2D(i, 4) * h * 0.4 + 6, 1.4, 0.35 + 0.5 * hash2D(i, 5));
  }

  c.fillStyle = gray(0.14);
  c.beginPath();
  c.moveTo(gx, h);
  for (let x = 0; x <= gw; x += 6) {
    c.lineTo(
      gx + x,
      h * 0.58 -
        Math.sin((x + cam * 0.35) * 0.011) * h * 0.13 -
        Math.sin((x + cam * 0.35) * 0.027) * h * 0.05,
    );
  }
  c.lineTo(gx + gw, h);
  c.fill();

  fillRect(c, gx, ground, gw, h - ground, 0.22);

  const px = cam + gw * 0.3;
  const u = px / P;
  const k0 = Math.floor(u);
  const f = u - k0;

  c.save();
  c.beginPath();
  c.rect(gx, 0, gw, h);
  c.clip();

  for (let k = Math.floor(cam / P) - 1; k < (cam + gw) / P + 2; k += 1) {
    const x = gx + k * P - cam;
    const y = top(k);
    fillRect(c, x - 42, y, 84, ground - y, 0.1);
    fillRect(c, x - 46, y, 92, S.ch * 0.9, 0.55);
    fillRect(c, x - 46, y, 92, 3, 1);

    const coinX = k * P + P / 2;
    if (coinX > px - 4) {
      const cy = Math.min(top(k), top(k + 1)) - h * 0.24;
      const r = 6 + 1.6 * Math.sin(t * 7 + k);
      fillDisc(c, gx + coinX - cam, cy, r, RED);
    }
  }

  const py = lerp(top(k0), top(k0 + 1), f) - Math.sin(f * Math.PI) * h * 0.27;
  const sx = gx + gw * 0.3;
  c.fillStyle = gray(0.25);
  c.beginPath();
  c.ellipse(
    sx,
    lerp(top(k0), top(k0 + 1), f > 0.5 ? 1 : 0) - 2,
    12 - Math.sin(f * Math.PI) * 6,
    3,
    0,
    0,
    Math.PI * 2,
  );
  c.fill();
  fillRect(c, sx - 10, py - 26, 20, 26, 1);
  fillRect(c, sx + 2, py - 20, 5, 6, 0);
  c.restore();

  const score = Math.max(0, k0 + (f > 0.5 ? 1 : 0));
  S.blank(side + 1, 0, 12);
  S.text(side + 1, 0, `coins ${String(score).padStart(3, "0")}`, 3);
  S.text(S.cols - 7, 0, "60 fps", 2);
}

function drawBugScene(c: CanvasRenderingContext2D, S: SceneMetrics, t: number) {
  const cyc = t % 11;
  const fixAt = 6;
  const run = cyc > 2.6;
  const fixed = cyc > fixAt + 2;
  const base = [
    "using UnityEngine;",
    "",
    "public class Player : MonoBehaviour",
    "{",
    "    Rigidbody body;",
    "",
    "    void Update()",
    "    {",
    "        body.AddForce(Vector3.up);",
    "    }",
    "}",
  ];
  const startLine = "    void Start() { body = GetComponent<Rigidbody>(); }";
  const code = base.slice();
  if (cyc > fixAt) {
    code[5] = startLine.slice(0, Math.floor((cyc - fixAt) * 28));
  }
  code[8] = base[8].slice(0, Math.floor(cyc * 14));

  const gutter = 3;
  const avail = S.rows - 4;
  const y0 = 1;

  fillRect(c, 0, 0, (gutter + 0.6) * S.cw, avail * S.ch + S.ch, 0.08);
  if (run && !fixed) {
    fillRect(
      c,
      (gutter + 1) * S.cw,
      (y0 + 8) * S.ch + S.ch * 0.25,
      S.w,
      S.ch * 0.5,
      `rgba(${Math.round(180 + 60 * Math.sin(t * 6))},25,25,1)`,
    );
  }
  if (cyc > fixAt && !fixed) {
    fillRect(c, (gutter + 1) * S.cw, (y0 + 5) * S.ch, S.w, S.ch, 0.12);
  }

  code.forEach((line, index) => {
    if (y0 + index >= avail) return;
    S.text(0, y0 + index, String(index + 1).padStart(2, " "), 4);
    const isKeyword = /^(\s*)(using|public|class|void)\b/.test(line);
    S.text(
      gutter + 1,
      y0 + index,
      line,
      index === 8 && run && !fixed ? 3 : isKeyword ? 0 : 1,
    );
  });

  if (cyc < 2.6 && Math.floor(t * 2.5) % 2 === 1) {
    S.text(gutter + 1 + code[8].length, y0 + 8, "_", 3);
  }

  if (run && cyc < fixAt + 0.4) {
    const bx =
      (gutter + 3 + ((cyc - 2.6) / 3.8) * Math.min(26, S.cols - gutter - 8)) *
      S.cw;
    const by = (y0 + 8.5) * S.ch;
    const wig = Math.sin(t * 20) * 2;
    c.fillStyle = RED;
    c.beginPath();
    c.ellipse(bx, by, 9, 5.5, 0, 0, Math.PI * 2);
    c.fill();
    for (let leg = -1; leg <= 1; leg += 1) {
      strokePoly(
        c,
        [
          [bx + leg * 5, by - 4],
          [bx + leg * 6 + wig, by - 9],
        ],
        RED2,
        2,
      );
      strokePoly(
        c,
        [
          [bx + leg * 5, by + 4],
          [bx + leg * 6 - wig, by + 9],
        ],
        RED2,
        2,
      );
    }
  }

  const consoleY = S.rows - 3;
  fillRect(c, 0, (consoleY - 0.6) * S.ch, S.w, 2, 0.45);
  S.text(0, consoleY, "Console", 2);
  if (run && !fixed) {
    S.text(0, consoleY + 1, "! NullReferenceException: body is null", 3);
  } else if (fixed) {
    S.text(0, consoleY + 1, "Build OK · 0 errors · Play", 1);
  } else {
    S.text(0, consoleY + 1, "> compiling...", 2);
  }
}

function drawBackendScene(
  c: CanvasRenderingContext2D,
  S: SceneMetrics,
  t: number,
) {
  const { w, h } = S;
  const lw = S.cw * 0.55;
  const load = 0.5 + 0.5 * Math.sin(t * 0.55 - 1.2);
  const peak = load > 0.7;
  const svcCount = peak ? 4 : 3;
  const X = [w * 0.09, w * 0.34, w * 0.64, w * 0.9];
  const yAt = (n: number, k: number) =>
    h * (0.16 + 0.62 * (n === 1 ? 0.5 : k / (n - 1)));

  const lb: [number, number] = [X[1], h * 0.47];
  const db: [number, number] = [X[3], h * 0.3];
  const q: [number, number] = [X[3], h * 0.7];
  const clients: Array<[number, number]> = [0, 1, 2].map((k) => [
    X[0],
    yAt(3, k),
  ]);
  const services: Array<[number, number]> = [0, 1, 2, 3]
    .slice(0, svcCount)
    .map((k) => [X[2], yAt(svcCount, k)]);

  const edges: Array<[[number, number], [number, number]]> = [
    ...clients.map((p): [[number, number], [number, number]] => [p, lb]),
    ...services.map((p): [[number, number], [number, number]] => [lb, p]),
    ...services.map((p): [[number, number], [number, number]] => [p, db]),
    ...services
      .slice(0, 2)
      .map((p): [[number, number], [number, number]] => [p, q]),
  ];

  for (const [a, b] of edges) {
    strokePoly(c, [a, b], 0.22, lw);
  }

  edges.forEach(([a, b], index) => {
    const packetCount = 2 + Math.round(load * 3);
    for (let j = 0; j < packetCount; j += 1) {
      const k = (t * (0.35 + load * 0.9) + j / 4 + hash2D(index, 9)) % 1;
      fillDisc(c, lerp(a[0], b[0], k), lerp(a[1], b[1], k), S.cw * 0.45, 0.95);
    }
  });

  const drawNode = (
    [x, y]: [number, number],
    ww: number,
    hh: number,
    v: number,
    red = false,
  ) => {
    fillRect(c, x - ww / 2, y - hh / 2, ww, hh, red ? RED2 : v * 0.35);
    strokeRect(c, x - ww / 2, y - hh / 2, ww, hh, red ? RED : v, lw);
  };

  clients.forEach((p) => drawNode(p, w * 0.1, h * 0.12, 0.7));
  drawNode(lb, w * 0.1, h * 0.3, 0.95);
  services.forEach((p, k) =>
    drawNode(
      p,
      w * 0.13,
      h * 0.11,
      0.85,
      peak && k < 3 && Math.sin(t * 9 + k) > -0.3,
    ),
  );

  const [dx, dy] = db;
  const rw = w * 0.07;
  const rh = h * 0.05;
  fillRect(c, dx - rw, dy - h * 0.08, rw * 2, h * 0.16, 0.3);
  strokeRing(c, dx, dy - h * 0.08, rw, rh, 0.95, lw);
  strokeRing(c, dx, dy + h * 0.08, rw, rh, 0.6, lw);
  drawNode(q, w * 0.12, h * 0.1, 0.6);

  S.label(X[0], h * 0.95, "clients", 2);
  S.label(lb[0], lb[1] + h * 0.22, "lb", 2);
  S.label(X[2], h * 0.95, peak ? "api x4" : "api x3", peak ? 3 : 2);
  S.label(dx, dy - h * 0.2, "db", 2);
  S.label(q[0], q[1] + h * 0.13, "queue", 2);

  S.blank(0, 0, 14);
  S.text(
    0,
    0,
    `load ${"|".repeat(Math.round(load * 8)).padEnd(8, ".")}`,
    peak ? 3 : 2,
  );
}

const SCENE_DRAWERS: Record<AboutSceneName, SceneDrawer> = {
  unity: drawUnityScene,
  bug: drawBugScene,
  backend: drawBackendScene,
};

export function mountAboutAsciiScene(
  canvas: HTMLCanvasElement,
  sceneName: AboutSceneName,
  fontFamily: string,
): () => void {
  const scene = mountAsciiScene(canvas, {
    draw: SCENE_DRAWERS[sceneName],
    fontFamily,
    fontSize: (width) => (width < 320 ? 8 : 9),
    initialState: undefined,
  });
  return scene.dispose;
}
