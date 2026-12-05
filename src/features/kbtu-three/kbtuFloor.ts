const FLOOR_TIERS = [
  "#3a3a3f",
  "#6c6c71",
  "#a8a8ab",
  "#ededed",
  "#e84e53",
] as const;

const FLOOR_RAMP = " .,:-=+*#%@";
const FLOOR_FPS = 20;
const FLOOR_LINE_HEIGHT = 1.22;
const SUB_X = 2;
const SUB_Y = 4;

function grayColor(value: number): string {
  const channel = Math.max(0, Math.min(255, Math.round(value * 255)));
  return `rgb(${channel},${channel},${channel})`;
}

function strokeLine(
  context: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string,
  lineWidth: number,
) {
  context.strokeStyle = color;
  context.lineWidth = lineWidth;
  context.lineCap = "round";
  context.beginPath();
  context.moveTo(x0, y0);
  context.lineTo(x1, y1);
  context.stroke();
}

export interface FloorSceneController {
  resize: (horizonY?: number) => void;
  draw: (now: number, force: boolean, reducedMotion: boolean) => void;
}

export function createFloorScene(
  canvas: HTMLCanvasElement,
  fontFamily: string,
): FloorSceneController | null {
  const context = canvas.getContext("2d");
  if (!context) return null;

  const offscreen = document.createElement("canvas");
  const offCtx = offscreen.getContext("2d", { willReadFrequently: true });
  if (!offCtx) return null;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let fontSize = 9;
  let cellW = 6;
  let cellH = 11;
  let cols = 0;
  let rows = 0;
  let sceneW = 0;
  let sceneH = 0;
  let offsetX = 0;
  let offsetY = 0;
  let horizonY = 0;
  let lastDraw = -1e9;
  const startedAt = performance.now();

  let chars: string[] = [];
  let tiers = new Uint8Array(0);

  const resize = (nextHorizonY?: number) => {
    const nextWidth = canvas.clientWidth;
    const nextHeight = canvas.clientHeight;
    if (!nextWidth || !nextHeight) return;

    width = nextWidth;
    height = nextHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    fontSize = width < 320 ? 8 : 9;

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.font = `500 ${fontSize}px "${fontFamily}", monospace`;
    context.textBaseline = "top";

    cellW = Math.max(4, context.measureText("M").width);
    cellH = Math.round(fontSize * FLOOR_LINE_HEIGHT);
    cols = Math.max(8, Math.floor(width / cellW));
    rows = Math.max(4, Math.floor(height / cellH));
    sceneW = cols * cellW;
    sceneH = rows * cellH;
    offsetX = (width - sceneW) / 2;
    offsetY = (height - sceneH) / 2;
    horizonY =
      typeof nextHorizonY === "number"
        ? Math.max(0, Math.min(sceneH - cellH * 2, nextHorizonY - offsetY))
        : sceneH * 0.78;

    offscreen.width = cols * SUB_X;
    offscreen.height = rows * SUB_Y;

    const total = cols * rows;
    chars = new Array<string>(total).fill(" ");
    tiers = new Uint8Array(total);
    lastDraw = -1e9;
  };

  const draw = (now: number, force: boolean, reducedMotion: boolean) => {
    if (!cols || !rows) return;
    if (!force && now - lastDraw < 1000 / FLOOR_FPS) return;

    lastDraw = now;
    const time = reducedMotion ? 3.2 : (now - startedAt) / 1000;
    const hy = horizonY;
    const cx = sceneW / 2;
    const lineWidth = cellW * 0.7;
    const startRow = Math.max(0, Math.floor((hy - cellH) / cellH));
    const bandRows = rows - startRow;
    if (bandRows <= 0) return;

    offCtx.setTransform(1, 0, 0, 1, 0, 0);
    offCtx.fillStyle = "#000000";
    offCtx.fillRect(0, 0, offscreen.width, offscreen.height);
    offCtx.setTransform(SUB_X / cellW, 0, 0, SUB_Y / cellH, 0, 0);

    for (let i = -16; i <= 16; i += 1) {
      const brightness = 0.42 + 0.3 * (1 - Math.abs(i) / 16);
      strokeLine(
        offCtx,
        cx + i * sceneW * 0.012,
        hy,
        cx + i * sceneW * 0.075,
        sceneH,
        grayColor(brightness),
        lineWidth,
      );
    }

    const crossLines = 8;
    const phase = reducedMotion ? 0.5 : (time * 0.08) % 1;
    for (let k = 0; k < crossLines; k += 1) {
      const u = (k + phase) / crossLines;
      const y = hy + (sceneH - hy) * u * u;
      strokeLine(offCtx, 0, y, sceneW, y, grayColor(0.3 + 0.5 * u), lineWidth);
    }

    strokeLine(offCtx, 0, hy, sceneW, hy, grayColor(0.8), lineWidth);

    if (!reducedMotion) {
      const u = 1 - ((time * 0.18) % 1);
      const scanY = hy + (sceneH - hy) * u * u;
      strokeLine(
        offCtx,
        sceneW * 0.3,
        scanY,
        sceneW * 0.7,
        scanY,
        "rgb(255,48,48)",
        lineWidth * 1.2,
      );
    }

    const imageData = offCtx.getImageData(
      0,
      startRow * SUB_Y,
      offscreen.width,
      bandRows * SUB_Y,
    ).data;
    const offWidth = offscreen.width;
    const rampCount = FLOOR_RAMP.length;
    const sampleScale = SUB_X * SUB_Y * 255;

    for (let y = startRow; y < rows; y += 1) {
      const localY = y - startRow;
      for (let x = 0; x < cols; x += 1) {
        let r = 0;
        let g = 0;
        let b = 0;
        for (let sy = 0; sy < SUB_Y; sy += 1) {
          let pixelOffset = ((localY * SUB_Y + sy) * offWidth + x * SUB_X) * 4;
          for (let sx = 0; sx < SUB_X; sx += 1, pixelOffset += 4) {
            r += imageData[pixelOffset];
            g += imageData[pixelOffset + 1];
            b += imageData[pixelOffset + 2];
          }
        }

        const index = y * cols + x;
        const lum = (r + g + b) / (3 * sampleScale);
        const level = Math.round(Math.min(1, lum * 1.08) * (rampCount - 1));
        if (level <= 0) {
          chars[index] = " ";
          tiers[index] = 255;
        } else {
          chars[index] = FLOOR_RAMP[level];
          tiers[index] =
            r > sampleScale * 0.43 && r > 1.7 * g && r > 1.7 * b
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

    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, width, height);
    context.font = `500 ${fontSize}px "${fontFamily}", monospace`;
    context.textBaseline = "top";

    for (let tier = 0; tier < FLOOR_TIERS.length; tier += 1) {
      context.fillStyle = FLOOR_TIERS[tier];
      if (tier === 4 && !reducedMotion) {
        context.shadowColor = "rgba(232,78,83,0.85)";
        context.shadowBlur = 8;
      }

      for (let y = startRow; y < rows; y += 1) {
        let line = "";
        let any = false;
        const base = y * cols;
        for (let x = 0; x < cols; x += 1) {
          if (tiers[base + x] === tier) {
            line += chars[base + x];
            any = true;
          } else {
            line += " ";
          }
        }
        if (any) {
          context.fillText(line, offsetX, offsetY + y * cellH);
        }
      }

      context.shadowBlur = 0;
    }
  };

  return { resize, draw };
}
