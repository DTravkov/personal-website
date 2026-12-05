import { hash2D, type SceneDrawer, type SceneMetrics } from "./sceneDrawing";

const SCENE_TIERS = [
  "#3a3a3f",
  "#6c6c71",
  "#a8a8ab",
  "#ededed",
  "#e84e53",
] as const;

const TEXT_TIER = [3, 2, 1, 4, 0] as const;
const SCENE_RAMP = " .,:-=+*#%@";
const GLITCH_GLYPHS = "#%@&$*+=/<>";
const GLITCH_MS = 400;
const SUB_X = 2;
const SUB_Y = 4;
const LINE_HEIGHT = 1.22;
const STILL_TIME = 3.2;

const FONT_FAMILY = "Ascii Plex Mono";
const FONT_URL = "/fonts/IBMPlexMono-Medium.woff2";

let fontPromise: Promise<string> | undefined;

/** Loads the self-hosted monospace face the scenes are drawn with, once. */
export function loadAsciiFont(): Promise<string> {
  if (!fontPromise) {
    fontPromise = (async () => {
      const face = new FontFace(FONT_FAMILY, `url("${FONT_URL}")`);
      await face.load();
      document.fonts.add(face);
      return FONT_FAMILY;
    })().catch((error: unknown) => {
      fontPromise = undefined;
      throw error;
    });
  }
  return fontPromise;
}

export type AsciiSceneOptions<TState> = {
  draw: SceneDrawer<TState>;
  fontFamily: string;
  fontSize: number | ((width: number, height: number) => number);
  initialState: TState;
  fps?: number;
  /** Colours of the five tiers (faintest to strongest, then red). Defaults to a dark-background palette. */
  tiers?: readonly string[];
};

export type AsciiSceneHandle<TState> = {
  state: TState;
  /** Draws a frame right away, e.g. after `state` changed. */
  redraw: () => void;
  /** Briefly scrambles the glyphs, used when the scene content changes. */
  glitch: () => void;
  dispose: () => void;
};

export function mountAsciiScene<TState>(
  canvas: HTMLCanvasElement,
  options: AsciiSceneOptions<TState>,
): AsciiSceneHandle<TState> {
  const {
    draw,
    fontFamily,
    fontSize: fontSizeOption,
    fps = 20,
    tiers = SCENE_TIERS,
  } = options;
  const noop: AsciiSceneHandle<TState> = {
    state: options.initialState,
    redraw: () => {},
    glitch: () => {},
    dispose: () => {},
  };

  const ctx = canvas.getContext("2d");
  const offscreen = document.createElement("canvas");
  const offCtx = offscreen.getContext("2d", { willReadFrequently: true });
  if (!ctx || !offCtx) return noop;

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
  let glitchStart = -1;
  let visible = false;
  let disposed = false;
  const t0 = performance.now();

  let textChars: string[] = [];
  let textTiers = new Uint8Array(0);
  let outChars: string[] = [];
  let outTiers = new Uint8Array(0);

  const metrics: SceneMetrics<TState> = {
    state: options.initialState,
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
    const t = still ? STILL_TIME : (now - t0) / 1000;
    const glitchK =
      glitchStart < 0 || still
        ? 1
        : Math.min(1, Math.max(0, (now - glitchStart) / GLITCH_MS));

    offCtx.setTransform(1, 0, 0, 1, 0, 0);
    offCtx.fillStyle = "#000000";
    offCtx.fillRect(0, 0, offscreen.width, offscreen.height);
    offCtx.setTransform(SUB_X / cw, 0, 0, SUB_Y / ch, 0, 0);
    textTiers.fill(255);
    draw(offCtx, metrics, t);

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
        } else {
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

        if (
          glitchK < 1 &&
          (outChars[i] !== " " || hash2D(i, 5) < 0.12) &&
          hash2D(i, 7) > glitchK
        ) {
          outChars[i] =
            GLITCH_GLYPHS[
              Math.floor(hash2D(i, Math.floor(now / 40)) * GLITCH_GLYPHS.length)
            ];
          outTiers[i] = hash2D(i, 2) < 0.3 ? 4 : 1;
        }
      }
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
    ctx.font = `500 ${fontSize}px "${fontFamily}", monospace`;
    ctx.textBaseline = "top";

    for (let tier = 0; tier < tiers.length; tier += 1) {
      ctx.fillStyle = tiers[tier];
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
    fontSize =
      typeof fontSizeOption === "function"
        ? fontSizeOption(width, height)
        : fontSizeOption;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = `500 ${fontSize}px "${fontFamily}", monospace`;
    ctx.textBaseline = "top";

    cw = Math.max(4, ctx.measureText("M").width);
    ch = Math.round(fontSize * LINE_HEIGHT);
    cols = Math.max(8, Math.floor(width / cw));
    rows = Math.max(1, Math.floor(height / ch));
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
    if (now - last >= 1000 / fps - 1) {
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

  return {
    get state() {
      return metrics.state;
    },
    set state(value: TState) {
      metrics.state = value;
    },
    redraw: () => {
      render(performance.now());
      kick();
    },
    glitch: () => {
      glitchStart = reducedMotion.matches ? -1 : performance.now();
    },
    dispose: () => {
      disposed = true;
      if (raf) window.cancelAnimationFrame(raf);
      if (resizeTimer) window.clearTimeout(resizeTimer);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      reducedMotion.removeEventListener("change", onMotionChange);
    },
  };
}
