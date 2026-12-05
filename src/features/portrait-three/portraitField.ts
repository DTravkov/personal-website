const FIELD_CONFIG = {
  font: 13,
  cellHeight: 18,
  fps: 24,
  interlace: 3,
  glyphs: " .·:-=+*",
  tiers: ["#1d1d20", "#28282c", "#35353a", "#45454c", "#5e5e66"],
  sparkColor: "#e84e53",
  radius: 180,
} as const;

export function hash2D(x: number, y: number): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function valueNoise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2D(xi, yi);
  const b = hash2D(xi + 1, yi);
  const c = hash2D(xi, yi + 1);
  const d = hash2D(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbmNoise(x: number, y: number): number {
  let sum = 0;
  let amplitude = 0.5;
  let frequency = 1;
  let norm = 0;

  for (let octave = 0; octave < 5; octave += 1) {
    sum +=
      amplitude *
      valueNoise(x * frequency + octave * 17.3, y * frequency + octave * 9.1);
    norm += amplitude;
    amplitude *= 0.5;
    frequency *= 2.03;
  }

  return sum / norm;
}

export type PortraitFieldMaskRect = {
  px: number;
  py: number;
  pw: number;
  ph: number;
};

export type FieldPointer = {
  x: number;
  y: number;
} | null;

export interface PortraitFieldController {
  resize: (maskRect: PortraitFieldMaskRect) => void;
  draw: (now: number, force: boolean, pointer: FieldPointer) => void;
}

export function createPortraitField(
  canvas: HTMLCanvasElement,
  fontFamily: string,
): PortraitFieldController | null {
  const context = canvas.getContext("2d");
  if (!context) return null;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let cellWidth = 8;
  let cols = 0;
  let rows = 0;
  let lastDraw = -1e9;
  let phase = 0;
  let noiseGrid = new Float32Array(0);
  let maskGrid = new Float32Array(0);
  let sparkGrid = new Float32Array(0);
  let rowGlyphs: string[] = [];
  let rowTiers = new Uint8Array(0);
  const anyTier = new Uint8Array(10);

  const resize = ({ px, py, pw, ph }: PortraitFieldMaskRect) => {
    const nextWidth = canvas.clientWidth;
    const nextHeight = canvas.clientHeight;
    if (!nextWidth || !nextHeight) return;

    width = nextWidth;
    height = nextHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.font = `${FIELD_CONFIG.font}px "${fontFamily}", monospace`;
    cellWidth = Math.max(4, context.measureText("M").width);
    cols = Math.ceil(width / cellWidth);
    rows = Math.ceil(height / FIELD_CONFIG.cellHeight);

    const total = cols * rows;
    noiseGrid = new Float32Array(total);
    maskGrid = new Float32Array(total);
    sparkGrid = new Float32Array(total);

    const centerX = px + pw / 2;
    const centerY = py + ph / 2;
    const rx = Math.max(1, pw * 0.52);
    const ry = Math.max(1, ph * 0.56);

    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        const index = y * cols + x;
        noiseGrid[index] = fbmNoise(x * 0.06, y * 0.11);
        const dx = (x * cellWidth - centerX) / rx;
        const dy = (y * FIELD_CONFIG.cellHeight - centerY) / ry;
        maskGrid[index] =
          0.12 + 0.88 * clamp01((Math.hypot(dx, dy) - 0.75) / 0.45);
        sparkGrid[index] =
          hash2D(x + 11, y + 5) < 0.004 ? 1 + hash2D(y, x) * 6 : 0;
      }
    }

    rowGlyphs = new Array<string>(cols);
    rowTiers = new Uint8Array(cols);
    lastDraw = -1e9;
  };

  const draw = (now: number, force: boolean, pointer: FieldPointer) => {
    if (!cols || !rows) return;
    if (!force && now - lastDraw < 1000 / FIELD_CONFIG.fps) return;

    lastDraw = now;
    const seconds = now / 1000;
    const step = force ? 1 : FIELD_CONFIG.interlace;
    const startRow = force ? 0 : (phase = (phase + 1) % step);

    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (step === 1) {
      context.clearRect(0, 0, width, height);
    }
    context.font = `${FIELD_CONFIG.font}px "${fontFamily}", monospace`;
    context.textBaseline = "top";

    const glyphs = FIELD_CONFIG.glyphs;
    const glyphCount = glyphs.length;
    const tierCount = FIELD_CONFIG.tiers.length;
    const radiusSq = FIELD_CONFIG.radius * FIELD_CONFIG.radius;
    const redTier = 9;
    const emptyTier = 255;

    for (let y = startRow; y < rows; y += step) {
      if (step > 1) {
        context.clearRect(
          0,
          y * FIELD_CONFIG.cellHeight,
          width,
          FIELD_CONFIG.cellHeight,
        );
      }

      anyTier.fill(0);

      for (let x = 0; x < cols; x += 1) {
        const index = y * cols + x;
        const spark = sparkGrid[index];
        const mask = maskGrid[index];

        if (spark && mask > 0.3 && Math.sin(seconds * 1.3 + spark * 3) > 0.55) {
          rowGlyphs[x] = glyphs[glyphCount - 1 - ((spark | 0) % 3)];
          rowTiers[x] = redTier;
          anyTier[redTier] = 1;
          continue;
        }

        const n0 = noiseGrid[index];
        let value =
          0.5 +
          0.33 * Math.sin(x * 0.11 + y * 0.07 - seconds * 0.55 + n0 * 7) +
          0.22 * Math.sin(x * 0.035 - y * 0.12 + seconds * 0.31);
        value = value * value * mask * (0.6 + 0.95 * n0);

        if (pointer) {
          const dx = x * cellWidth - pointer.x;
          const dy = y * FIELD_CONFIG.cellHeight - pointer.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < radiusSq) {
            const k = 1 - distSq / radiusSq;
            value += 0.55 * k * k;
          }
        }

        const level = Math.min(glyphCount - 1, (value * glyphCount) | 0);
        if (level <= 0) {
          rowTiers[x] = emptyTier;
          continue;
        }

        const tier = Math.min(
          tierCount - 1,
          (((level - 1) * tierCount) / (glyphCount - 1)) | 0,
        );
        rowGlyphs[x] = glyphs[level];
        rowTiers[x] = tier;
        anyTier[tier] = 1;
      }

      for (let tier = 0; tier < tierCount; tier += 1) {
        if (!anyTier[tier]) continue;
        let line = "";
        for (let x = 0; x < cols; x += 1) {
          line += rowTiers[x] === tier ? rowGlyphs[x] : " ";
        }
        context.fillStyle = FIELD_CONFIG.tiers[tier];
        context.fillText(line, 0, y * FIELD_CONFIG.cellHeight);
      }

      if (anyTier[redTier]) {
        context.fillStyle = FIELD_CONFIG.sparkColor;
        context.shadowColor = "rgba(232,78,83,0.9)";
        context.shadowBlur = 10;
        for (let x = 0; x < cols; x += 1) {
          if (rowTiers[x] === redTier) {
            context.fillText(
              rowGlyphs[x],
              x * cellWidth,
              y * FIELD_CONFIG.cellHeight,
            );
          }
        }
        context.shadowBlur = 0;
      }
    }
  };

  return { resize, draw };
}
