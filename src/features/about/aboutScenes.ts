export type AboutSceneName = "unity" | "bug" | "backend";

const SCENE_TIERS = [
  "#3a3a3f",
  "#6c6c71",
  "#a8a8ab",
  "#ededed",
  "#e84e53",
] as const;

const TEXT_TIER = [3, 2, 1, 4, 0] as const;
const SCENE_RAMP = " .,:-=+*#%@";
const RED = "rgb(255,48,48)";
const RED2 = "rgb(200,30,30)";
const SUB_X = 2;
const SUB_Y = 4;
const FPS = 20;
const LINE_HEIGHT = 1.22;

type SceneMetrics = {
  cols: number;
  rows: number;
  cw: number;
  ch: number;
  w: number;
  h: number;
  text: (x: number, y: number, str: string, colorTier?: number) => void;
  blank: (x: number, y: number, w: number, h?: number) => void;
  label: (px: number, py: number, str: string, colorTier?: number) => void;
};

function hash2D(x: number, y: number): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function gray(value: number | string): string {
  if (typeof value === "string") return value;
  const channel = Math.max(0, Math.min(255, Math.round(value * 255)));
  return `rgb(${channel},${channel},${channel})`;
}

function fillRect(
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

function strokeRect(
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

function strokePoly(
  c: CanvasRenderingContext2D,
  pts: Array<[number, number]>,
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

function fillDisc(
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

function strokeRing(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  v: number | string,
  lw: number,
) {
  c.strokeStyle = gray(v);
  c.lineWidth = lw;
  c.beginPath();
  c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
  c.stroke();
}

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

const SCENE_DRAWERS: Record<
  AboutSceneName,
  (c: CanvasRenderingContext2D, S: SceneMetrics, t: number) => void
> = {
  unity: drawUnityScene,
  bug: drawBugScene,
  backend: drawBackendScene,
};

export function mountAboutAsciiScene(
  canvas: HTMLCanvasElement,
  sceneName: AboutSceneName,
  fontFamily: string,
): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};

  const offscreen = document.createElement("canvas");
  const offCtx = offscreen.getContext("2d", { willReadFrequently: true });
  if (!offCtx) return () => {};

  const drawer = SCENE_DRAWERS[sceneName];
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  let dpr = 1;
  let fontSize = 9;
  let ox = 0;
  let oy = 0;
  let cols = 0;
  let rows = 0;
  let cw = 6;
  let ch = 12;
  let w = 0;
  let h = 0;
  let raf = 0;
  let last = 0;
  let visible = false;
  let disposed = false;
  const t0 = performance.now();

  let textChars: string[] = [];
  let textTiers = new Uint8Array(0);
  let outChars: string[] = [];
  let outTiers = new Uint8Array(0);

  const metrics: SceneMetrics = {
    get cols() {
      return cols;
    },
    get rows() {
      return rows;
    },
    get cw() {
      return cw;
    },
    get ch() {
      return ch;
    },
    get w() {
      return w;
    },
    get h() {
      return h;
    },
    text(x, y, str, k = 0) {
      const rx = Math.round(x);
      const ry = Math.round(y);
      if (ry < 0 || ry >= rows) return;
      for (let i = 0; i < str.length; i += 1) {
        const xx = rx + i;
        if (xx < 0 || xx >= cols || str[i] === " ") continue;
        const idx = ry * cols + xx;
        textChars[idx] = str[i];
        textTiers[idx] = k;
      }
    },
    blank(x, y, bw, bh = 1) {
      for (let yy = Math.round(y); yy < Math.round(y) + bh; yy += 1) {
        for (let xx = Math.round(x); xx < Math.round(x) + bw; xx += 1) {
          if (xx < 0 || yy < 0 || xx >= cols || yy >= rows) continue;
          const idx = yy * cols + xx;
          textChars[idx] = " ";
          textTiers[idx] = 9;
        }
      }
    },
    label(px, py, str, k = 0) {
      const x = Math.round(px / cw - str.length / 2);
      const y = Math.round(py / ch - 0.5);
      metrics.blank(x - 1, y, str.length + 2);
      metrics.text(x, y, str, k);
    },
  };

  const render = (now: number) => {
    if (!cols || !rows) return;
    const still = reducedMotion.matches;
    const t = still ? 3.2 : (now - t0) / 1000;

    offCtx.setTransform(1, 0, 0, 1, 0, 0);
    offCtx.fillStyle = "#000000";
    offCtx.fillRect(0, 0, offscreen.width, offscreen.height);
    offCtx.setTransform(SUB_X / cw, 0, 0, SUB_Y / ch, 0, 0);
    textTiers.fill(255);
    drawer(offCtx, metrics, t);

    const data = offCtx.getImageData(
      0,
      0,
      offscreen.width,
      offscreen.height,
    ).data;
    const offWidth = offscreen.width;
    const rampCount = SCENE_RAMP.length;
    const norm = SUB_X * SUB_Y * 255;

    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        const i = y * cols + x;
        if (textTiers[i] !== 255) {
          if (textTiers[i] === 9) {
            outChars[i] = " ";
            outTiers[i] = 255;
          } else {
            outChars[i] = textChars[i];
            outTiers[i] = TEXT_TIER[textTiers[i]] ?? 1;
          }
          continue;
        }

        let r = 0;
        let g = 0;
        let b = 0;
        for (let sy = 0; sy < SUB_Y; sy += 1) {
          let offset = ((y * SUB_Y + sy) * offWidth + x * SUB_X) * 4;
          for (let sx = 0; sx < SUB_X; sx += 1, offset += 4) {
            r += data[offset];
            g += data[offset + 1];
            b += data[offset + 2];
          }
        }

        const lum = (r + g + b) / (3 * norm);
        const level = Math.round(Math.min(1, lum * 1.08) * (rampCount - 1));
        if (level <= 0) {
          outChars[i] = " ";
          outTiers[i] = 255;
        } else {
          outChars[i] = SCENE_RAMP[level];
          outTiers[i] =
            r > norm * 0.43 && r > 1.7 * g && r > 1.7 * b
              ? 4
              : lum < 0.2
                ? 0
                : lum < 0.42
                  ? 1
                  : lum < 0.7
                    ? 2
                    : 3;
        }
      }
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
    ctx.font = `500 ${fontSize}px "${fontFamily}", monospace`;
    ctx.textBaseline = "top";

    for (let tier = 0; tier < SCENE_TIERS.length; tier += 1) {
      ctx.fillStyle = SCENE_TIERS[tier];
      if (tier === 4 && !still) {
        ctx.shadowColor = "rgba(232,78,83,0.85)";
        ctx.shadowBlur = 8;
      }

      for (let y = 0; y < rows; y += 1) {
        let line = "";
        let any = false;
        const base = y * cols;
        for (let x = 0; x < cols; x += 1) {
          if (outTiers[base + x] === tier) {
            line += outChars[base + x];
            any = true;
          } else {
            line += " ";
          }
        }
        if (any) {
          ctx.fillText(line, ox, oy + y * ch);
        }
      }

      ctx.shadowBlur = 0;
    }
  };

  const layout = () => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;

    dpr = Math.min(window.devicePixelRatio || 1, 2);
    fontSize = width < 320 ? 8 : 9;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = `500 ${fontSize}px "${fontFamily}", monospace`;
    ctx.textBaseline = "top";

    cw = Math.max(4, ctx.measureText("M").width);
    ch = Math.round(fontSize * LINE_HEIGHT);
    cols = Math.max(8, Math.floor(width / cw));
    rows = Math.max(4, Math.floor(height / ch));
    w = cols * cw;
    h = rows * ch;
    ox = (width - w) / 2;
    oy = (height - h) / 2;

    offscreen.width = cols * SUB_X;
    offscreen.height = rows * SUB_Y;

    const total = cols * rows;
    textChars = new Array<string>(total).fill(" ");
    textTiers = new Uint8Array(total);
    outChars = new Array<string>(total).fill(" ");
    outTiers = new Uint8Array(total);

    render(performance.now());
  };

  const frame = (now: number) => {
    raf = 0;
    if (disposed || !visible || document.hidden) return;
    if (now - last >= 1000 / FPS - 1) {
      last = now;
      render(now);
    }
    if (!reducedMotion.matches) {
      raf = window.requestAnimationFrame(frame);
    }
  };

  const kick = () => {
    if (!disposed && !raf && visible) {
      raf = window.requestAnimationFrame(frame);
    }
  };

  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) {
      kick();
    } else if (raf) {
      window.cancelAnimationFrame(raf);
      raf = 0;
    }
  });
  io.observe(canvas);

  let resizeTimer = 0;
  const ro = new ResizeObserver(() => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      layout();
      kick();
    }, 120);
  });
  ro.observe(canvas);

  const onVisibilityChange = () => {
    if (!document.hidden) kick();
  };
  const onMotionChange = () => {
    layout();
    kick();
  };

  document.addEventListener("visibilitychange", onVisibilityChange);
  reducedMotion.addEventListener("change", onMotionChange);

  layout();

  return () => {
    disposed = true;
    if (raf) window.cancelAnimationFrame(raf);
    if (resizeTimer) window.clearTimeout(resizeTimer);
    io.disconnect();
    ro.disconnect();
    document.removeEventListener("visibilitychange", onVisibilityChange);
    reducedMotion.removeEventListener("change", onMotionChange);
  };
}
