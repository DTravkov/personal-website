import * as THREE from "three";

export type GlyphAtlas = {
  texture: THREE.CanvasTexture;
  canvas: HTMLCanvasElement;
  slotW: number;
  slotH: number;
  pad: number;
  width: number;
  height: number;
};

export type GlyphAtlasOptions = {
  glyphs: string;
  /** One atlas row per colour, as "#rrggbb". */
  colors: ReadonlyArray<string>;
  fontFamily: string;
  /** Glyph box in device pixels. */
  glyphWidth: number;
  glyphHeight: number;
  dpr: number;
  /** Glow radius in CSS pixels; 0 draws no glow. */
  glowPx: number;
  /** Pixels added to the slot padding on top of the glow. */
  extraPad: number;
  /** Font size as a share of the glyph height. */
  fontScale: number;
  shadowAlpha: number;
  /** Used in the error message when no 2D context is available. */
  label: string;
};

export function rgba(hex: string, alpha: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

/** Draws every glyph in every colour into one texture, one colour per row. */
export function createGlyphAtlas({
  glyphs,
  colors,
  fontFamily,
  glyphWidth,
  glyphHeight,
  dpr,
  glowPx,
  extraPad,
  fontScale,
  shadowAlpha,
  label,
}: GlyphAtlasOptions): GlyphAtlas {
  const gw = Math.max(2, glyphWidth);
  const gh = Math.max(3, glyphHeight);
  const pad = Math.ceil(glowPx * dpr) + extraPad;
  const slotW = gw + 2 * pad;
  const slotH = gh + 2 * pad;

  const canvas = document.createElement("canvas");
  canvas.width = slotW * glyphs.length;
  canvas.height = slotH * colors.length;
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error(`Unable to create the ${label} glyph atlas`);
  }

  context.clearRect(0, 0, canvas.width, canvas.height);
  context.font = `${Math.max(4, Math.round(gh * fontScale))}px "${fontFamily}", monospace`;
  context.textAlign = "center";
  context.textBaseline = "middle";

  for (let colorIndex = 0; colorIndex < colors.length; colorIndex += 1) {
    const color = colors[colorIndex];
    context.fillStyle = color;
    if (glowPx > 0) {
      context.shadowColor = rgba(color, shadowAlpha);
      context.shadowBlur = glowPx * dpr;
    } else {
      context.shadowBlur = 0;
    }

    for (let glyphIndex = 0; glyphIndex < glyphs.length; glyphIndex += 1) {
      context.fillText(
        glyphs[glyphIndex],
        glyphIndex * slotW + slotW / 2,
        colorIndex * slotH + slotH / 2,
      );
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.premultiplyAlpha = true;

  return {
    texture,
    canvas,
    slotW,
    slotH,
    pad,
    width: canvas.width,
    height: canvas.height,
  };
}
