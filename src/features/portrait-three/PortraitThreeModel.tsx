"use client";

import * as THREE from "three";
import { useEffect, useRef, type ReactNode } from "react";
import {
  createPortraitField,
  hash2D,
  type FieldPointer,
} from "./portraitField";
import {
  createPortraitTrail,
  TRAIL_CONFIG,
  TRAIL_RAMP,
  type TrailPointer,
} from "./portraitTrail";
import styles from "./portrait-three.module.css";

type PortraitVariantName = "A100" | "A130";

type PortraitVariant = {
  cols: number;
  rows: number;
  cell_w: number;
  cell_h: number;
  levels: string[];
  edges: string[];
  depth?: string[];
};

type PortraitAsciiData = {
  ramp: string;
  edgeGlyphs: string;
  levelAlphabet: string;
  variants: Record<PortraitVariantName, PortraitVariant>;
};

type ParsedVariant = {
  cols: number;
  rows: number;
  cellW: number;
  cellH: number;
  geometry: THREE.BufferGeometry;
  fallbackPoints: Array<{
    x: number;
    y: number;
    level: number;
    edge: number;
  }>;
};

type GlyphAtlas = {
  texture: THREE.CanvasTexture;
  canvas: HTMLCanvasElement;
  slotW: number;
  slotH: number;
  pad: number;
  width: number;
  height: number;
};

const GREYS = [
  "#6c6c6c",
  "#848484",
  "#9c9c9c",
  "#b4b4b4",
  "#d0d0d0",
  "#f0f0f0",
] as const;

const ATLAS_COLORS = [...GREYS, ...TRAIL_RAMP] as const;

const VOL = {
  yaw: 15,
  pitch: 8,
  lambda: 3,
  swayYaw: 3,
  swayPeriod: 7000,
  breath: 0.006,
  breathPeriod: 4000,
  depth: 0.35,
  focal: 2.2,
} as const;

const GLOW_PX = 3;
const HALO_SCALE = 2.2;
const HALO_K = 0.055;
const DEG = Math.PI / 180;

const GLSL_SHIM = `
  float h21(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }
  float vn(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(h21(i), h21(i + vec2(1.0, 0.0)), u.x),
      mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }
  float shim(vec2 c, float t) {
    return smoothstep(
      0.32,
      0.82,
      0.65 * vn(c * 0.045 + t * vec2(0.11, 0.07)) +
        0.35 * vn(c * 0.12 - t * vec2(0.06, 0.13))
    );
  }
`;

const POINTS_VERTEX_SHADER = `
  attribute vec3 aN;
  attribute vec2 aLE;
  attribute vec4 aR;
  attribute float aPart;

  uniform vec2 uRes;
  uniform vec2 uCell;
  uniform vec2 uCenter;
  uniform vec2 uSlot;
  uniform float uDpr;
  uniform float uPad;
  uniform float uCols;
  uniform float uRows;
  uniform float uN;
  uniform vec4 uRot;
  uniform float uFocal;
  uniform float uDepthPx;
  uniform float uBreath;
  uniform vec3 uLight;
  uniform float uScatter;
  uniform float uH;
  uniform float uPW;
  uniform float uT;
  uniform float uKind;
  uniform float uHalo;
  uniform float uClock;

  varying vec2 vGlyph;
  varying float vAlpha;
  varying float vShim;

  float eo(float t) {
    return 1.0 - pow(1.0 - t, 3.0);
  }

  ${GLSL_SHIM}

  void main() {
    vec2 aCell = position.xy;
    float aD = position.z;
    vShim = shim(aCell, uClock);

    float lvl = aLE.x;
    float e = aLE.y;

    if (uKind > 0.5) {
      bool full = uKind < 1.5;
      float lt = uT - aCell.y * ((full ? 480.0 : 120.0) / uRows);
      vec2 s1 = full ? vec2(300.0, 400.0) : vec2(0.0, 200.0);
      vec2 s2 = full ? vec2(600.0, 500.0) : vec2(100.0, 200.0);
      vec2 s3 = full ? vec2(1000.0, 300.0) : vec2(200.0, 200.0);
      vec2 sh = full ? vec2(1300.0, 200.0) : vec2(200.0, 200.0);
      float p1 = clamp((lt - s1.x) / s1.y, 0.0, 1.0);
      float p2 = eo(clamp((lt - s2.x) / s2.y, 0.0, 1.0));
      float p3 = clamp((lt - s3.x) / s3.y, 0.0, 1.0);
      float ph = clamp((lt - sh.x) / sh.y, 0.0, 1.0);

      if (p1 <= 0.0) {
        gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        gl_PointSize = 0.0;
        vGlyph = vec2(0.0);
        vAlpha = 0.0;
        return;
      }

      float sil = min(lvl, 1.0 + (lvl > 3.0 ? 2.0 : lvl > 1.0 ? 1.0 : 0.0));
      float o = floor(sil + (lvl - sil) * p2 + 0.5);
      if (lvl >= uN - 3.0 && ph < 1.0) {
        o = min(o, uN - 4.0);
      }
      lvl = o;
      e = p3 >= 1.0 ? e : 0.0;
    }

    float ca = uRot.x;
    float sa = uRot.y;
    float cb = uRot.z;
    float sb = uRot.w;

    vec3 P = vec3(
      (aCell.x + 0.5 - uCols * 0.5) * uCell.x,
      (aCell.y + 0.5 - uRows * 0.5) * uCell.y,
      (aD - 0.5) * uDepthPx
    );
    float x1 = P.x * ca + P.z * sa;
    float z1 = -P.x * sa + P.z * ca;
    float y2 = P.y * cb - z1 * sb;
    float z2 = P.y * sb + z1 * cb;
    float s = (uFocal / (uFocal - z2)) * uBreath;
    vec2 sp = uCenter + vec2(x1, y2) * s;

    float nx = aN.x * ca + aN.z * sa;
    float nz0 = -aN.x * sa + aN.z * ca;
    vec3 n = vec3(nx, aN.y * cb - nz0 * sb, aN.y * sb + nz0 * cb);
    float lam = max(0.0, dot(n, uLight));
    lvl = clamp(floor(lvl * (0.45 + 0.75 * lam) + 0.5), 1.0, uN - 1.0);

    float ry = aCell.y / uRows;
    float alpha = ry < 0.04 ? ry / 0.04 : ry > 0.85 ? (1.0 - ry) / 0.15 : 1.0;

    float ci = -1.0;
    if (uScatter > 0.0) {
      float q = uScatter;
      float baseA = (1.0 - q) * (1.0 - q);
      float pa = aPart > 0.5 ? clamp((q - aR.y * 0.35) * 3.0, 0.0, 1.0) * (1.0 - q) : 0.0;
      if (pa > 0.01) {
        sp.x += (aR.z - 0.5) * 0.25 * q * uPW;
        sp.y -= q * (0.35 + aR.x * 0.9) * uH;
        alpha = max(alpha * baseA, pa);
        if (aR.w < 0.12) ci = 7.0;
      } else {
        alpha *= baseA;
        sp.y -= q * uH * 0.12;
      }
    }

    if (ci < 0.0) {
      ci = min(5.0, floor(lvl * 6.0 / uN));
    }

    vGlyph = vec2(e > 0.5 ? uN - 1.0 + e - 1.0 : lvl - 1.0, ci);
    vAlpha = alpha;

    vec2 c = (sp - uCell * 0.5) * uDpr - uPad + uSlot * 0.5;
    gl_Position = vec4(
      (c.x / uRes.x) * 2.0 - 1.0,
      1.0 - (c.y / uRes.y) * 2.0,
      0.0,
      1.0
    );

    float slotMax = max(uSlot.x, uSlot.y);
    gl_PointSize = slotMax;

    if (uHalo > 0.0) {
      if (lvl < uN * 0.55 && ci < 6.5) {
        gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        gl_PointSize = 0.0;
      } else {
        gl_PointSize = slotMax * uHalo;
      }
    }
  }
`;

const POINTS_FRAGMENT_SHADER = `
  uniform sampler2D uAtlas;
  uniform vec2 uSlot;
  uniform vec2 uAtlasSize;

  varying vec2 vGlyph;
  varying float vAlpha;

  void main() {
    float slotMax = max(uSlot.x, uSlot.y);
    vec2 local = gl_PointCoord * slotMax - (slotMax - uSlot) * 0.5;
    if (local.x < 0.0 || local.y < 0.0 || local.x > uSlot.x || local.y > uSlot.y) {
      discard;
    }
    gl_FragColor = texture2D(uAtlas, (vGlyph * uSlot + local) / uAtlasSize) * vAlpha;
  }
`;

const HALO_FRAGMENT_SHADER = `
  uniform float uN;
  uniform float uHaloK;
  uniform vec3 uHaloA;
  uniform vec3 uHaloR;

  varying vec2 vGlyph;
  varying float vAlpha;
  varying float vShim;

  void main() {
    vec2 d = gl_PointCoord * 2.0 - 1.0;
    float r2 = dot(d, d);
    if (r2 > 1.0) discard;
    float a = 1.0 - r2;
    a =
      a *
      a *
      uHaloK *
      vAlpha *
      clamp(vGlyph.x / uN, 0.0, 1.0) *
      (0.3 + 1.1 * vShim);
    vec3 color = vGlyph.y > 5.5 ? uHaloR : uHaloA;
    gl_FragColor = vec4(color * a, a);
  }
`;

const COMPOSITE_VERTEX_SHADER = `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const COMPOSITE_FRAGMENT_SHADER = `
  uniform sampler2D uAvatar;
  uniform sampler2D uTrail;
  uniform vec2 uViewport;
  uniform float uOn;
  uniform float uBlur;
  uniform float uWarp;
  uniform vec3 uLow;
  uniform vec3 uMid;
  uniform vec3 uHigh;
  uniform vec2 uGlow;
  uniform float uBloomPow;

  vec4 field(vec2 uv) {
    float r = uBlur;
    return (
      texture2D(uTrail, uv + vec2(-r, -r)) +
      texture2D(uTrail, uv + vec2(r, -r)) +
      texture2D(uTrail, uv + vec2(-r, r)) +
      texture2D(uTrail, uv + vec2(r, r)) +
      2.0 * (
        texture2D(uTrail, uv + vec2(0.0, -r)) +
        texture2D(uTrail, uv + vec2(-r, 0.0)) +
        texture2D(uTrail, uv + vec2(r, 0.0)) +
        texture2D(uTrail, uv + vec2(0.0, r))
      ) +
      4.0 * texture2D(uTrail, uv)
    ) / 16.0;
  }

  vec3 trailColor(float b) {
    float sp = clamp(b, 0.0, 1.0);
    vec3 ramp = mix(
      mix(uLow, uMid, smoothstep(0.0, 0.5, sp)),
      uHigh,
      smoothstep(0.5, 1.0, sp)
    );
    float glow = clamp(pow(uGlow.y / max(1.0 - sp, 0.001), uBloomPow), 0.0, 4.0);
    return ramp * sp * (1.0 + glow) * uGlow.x;
  }

  vec4 avatarAt(vec2 at) {
    if (at.x < 0.0 || at.y < 0.0 || at.x > 1.0 || at.y > 1.0) {
      return vec4(0.0);
    }
    return texture2D(uAvatar, at);
  }

  void main() {
    vec2 uv = gl_FragCoord.xy / uViewport;
    bool on = uOn > 0.5;
    vec4 f = on ? field(uv) : vec4(0.0);
    vec4 a = avatarAt(uv + f.rg * uWarp);
    if (a.a < 0.002) discard;
    vec3 rgb = a.rgb / a.a;
    if (on) {
      float t = smoothstep(0.0, 0.12, f.b);
      rgb = mix(rgb, rgb * 0.3, t);
      rgb = clamp(rgb + trailColor(f.b), 0.0, 1.0);
    }
    gl_FragColor = vec4(rgb * a.a, a.a);
  }
`;

let portraitDataPromise: Promise<PortraitAsciiData> | undefined;

function loadPortraitData(): Promise<PortraitAsciiData> {
  const dataWindow = window as Window & { PORTRAIT?: PortraitAsciiData };

  if (dataWindow.PORTRAIT) {
    return Promise.resolve(dataWindow.PORTRAIT);
  }

  if (!portraitDataPromise) {
    portraitDataPromise = new Promise<PortraitAsciiData>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "/preview/data/portrait.js";
      script.async = true;
      script.onload = () => {
        if (dataWindow.PORTRAIT) {
          resolve(dataWindow.PORTRAIT);
        } else {
          reject(
            new Error(
              "Portrait grid script loaded without defining window.PORTRAIT",
            ),
          );
        }
      };
      script.onerror = () =>
        reject(new Error("Unable to load /preview/data/portrait.js"));
      document.head.append(script);
    }).catch((error: unknown) => {
      portraitDataPromise = undefined;
      throw error;
    });
  }

  return portraitDataPromise;
}

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function rgba(hex: string, alpha: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

function hexVec3(hex: string): THREE.Vector3 {
  const n = Number.parseInt(hex.slice(1), 16);
  return new THREE.Vector3(
    ((n >> 16) & 255) / 255,
    ((n >> 8) & 255) / 255,
    (n & 255) / 255,
  );
}

function parseVariant(
  source: PortraitAsciiData,
  variantName: PortraitVariantName,
): ParsedVariant {
  const variant = source.variants[variantName];
  const { cols, rows, cell_w: cellW, cell_h: cellH } = variant;
  const total = cols * rows;
  const levels = new Uint8Array(total);
  const edges = new Uint8Array(total);
  const depths = new Float32Array(total);
  const points: number[] = [];

  for (let y = 0; y < rows; y += 1) {
    const levelRow = variant.levels[y];
    const edgeRow = variant.edges[y];
    const depthRow = variant.depth?.[y];

    for (let x = 0; x < cols; x += 1) {
      const index = y * cols + x;
      const level = source.levelAlphabet.indexOf(levelRow[x]);
      levels[index] = level;
      edges[index] = edgeRow.charCodeAt(x) - 48;
      depths[index] = depthRow
        ? Number.parseInt(depthRow.slice(x * 2, x * 2 + 2), 16) / 255
        : 0.5;
      if (level > 0) {
        points.push(index);
      }
    }
  }

  points.sort((a, b) => depths[a] - depths[b]);

  const depthAt = (x: number, y: number): number | null => {
    if (x < 0 || y < 0 || x >= cols || y >= rows) return null;
    const index = y * cols + x;
    return levels[index] > 0 ? depths[index] : null;
  };

  const count = points.length;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const le = new Float32Array(count * 2);
  const rands = new Float32Array(count * 4);
  const parts = new Float32Array(count);
  const fallbackPoints: ParsedVariant["fallbackPoints"] = [];

  for (let k = 0; k < count; k += 1) {
    const index = points[k];
    const x = index % cols;
    const y = (index / cols) | 0;
    const d = depths[index];

    const gx = ((depthAt(x + 1, y) ?? d) - (depthAt(x - 1, y) ?? d)) * 14;
    const gy = ((depthAt(x, y + 1) ?? d) - (depthAt(x, y - 1) ?? d)) * 14;
    const invNorm = 1 / Math.hypot(gx, gy, 1);

    positions[k * 3] = x;
    positions[k * 3 + 1] = y;
    positions[k * 3 + 2] = d;

    normals[k * 3] = -gx * invNorm;
    normals[k * 3 + 1] = -gy * invNorm;
    normals[k * 3 + 2] = invNorm;

    le[k * 2] = levels[index];
    le[k * 2 + 1] = edges[index];

    rands[k * 4] = hash2D(index, 12);
    rands[k * 4 + 1] = hash2D(index, 13);
    rands[k * 4 + 2] = hash2D(index, 14);
    rands[k * 4 + 3] = hash2D(index, 15);

    parts[k] = hash2D(index, 11) < 0.11 ? 1 : 0;

    fallbackPoints.push({
      x,
      y,
      level: levels[index],
      edge: edges[index],
    });
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aN", new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute("aLE", new THREE.BufferAttribute(le, 2));
  geometry.setAttribute("aR", new THREE.BufferAttribute(rands, 4));
  geometry.setAttribute("aPart", new THREE.BufferAttribute(parts, 1));

  return { cols, rows, cellW, cellH, geometry, fallbackPoints };
}

function createGlyphAtlas(
  glyphs: string,
  fontFamily: string,
  cellW: number,
  cellH: number,
  dpr: number,
  glowEnabled: boolean,
): GlyphAtlas {
  const gw = Math.max(2, Math.ceil(cellW * dpr));
  const gh = Math.max(3, Math.ceil(cellH * dpr));
  const shadow = glowEnabled ? GLOW_PX : 0;
  const pad = Math.ceil(shadow * dpr) + 2;
  const slotW = gw + 2 * pad;
  const slotH = gh + 2 * pad;

  const canvas = document.createElement("canvas");
  canvas.width = slotW * glyphs.length;
  canvas.height = slotH * ATLAS_COLORS.length;
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Unable to create the portrait glyph atlas");
  }

  context.clearRect(0, 0, canvas.width, canvas.height);
  context.font = `${Math.max(4, Math.round(gh * 0.92))}px "${fontFamily}", monospace`;
  context.textAlign = "center";
  context.textBaseline = "middle";

  for (let colorIndex = 0; colorIndex < ATLAS_COLORS.length; colorIndex += 1) {
    const color = ATLAS_COLORS[colorIndex];
    context.fillStyle = color;
    if (shadow > 0) {
      context.shadowColor = rgba(color, 0.55);
      context.shadowBlur = shadow * dpr;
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

type PortraitThreeModelProps = {
  portraitLabel?: string;
  children?: ReactNode;
  standalone?: boolean;
};

export function PortraitThreeModel({
  portraitLabel = "Animated ASCII portrait of Demid Travkov",
  children,
  standalone = true,
}: PortraitThreeModelProps) {
  const heroRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLCanvasElement>(null);
  const glHostRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const hero = heroRef.current;
    const fieldCanvas = fieldRef.current;
    const glHost = glHostRef.current;
    const box = boxRef.current;
    if (!hero || !fieldCanvas || !glHost || !box) return;

    let disposed = false;
    let animationFrame = 0;
    let resizeTimer = 0;
    let resizeObserver: ResizeObserver | undefined;
    let intersectionObserver: IntersectionObserver | undefined;
    let renderer: THREE.WebGLRenderer | undefined;
    let avatarTarget: THREE.WebGLRenderTarget | undefined;
    let trailTexture: THREE.DataTexture | undefined;
    let atlas: GlyphAtlas | undefined;
    let glyphMaterial: THREE.ShaderMaterial | undefined;
    let haloMaterial: THREE.ShaderMaterial | undefined;
    let compositeMaterial: THREE.ShaderMaterial | undefined;
    let quadGeometry: THREE.PlaneGeometry | undefined;

    const variantCache = new Map<PortraitVariantName, ParsedVariant>();
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    let visible = true;
    let hasPointer = false;
    let mx = 0;
    let my = 0;
    let trailPointer: TrailPointer = null;
    let drag: { x: number; yaw: number } | null = null;
    let yaw = 0;
    let pitch = 0;
    let targetYaw = 0;
    let targetPitch = 0;
    let scatter = 0;
    let lastTime = 0;

    let width = 0;
    let height = 0;
    let px = 0;
    let py = 0;
    let pw = 300;
    let ph = 240;
    let cw = 1;
    let chh = 1;
    let dpr = 1;
    let currentVariantName: PortraitVariantName | "" = "";
    let activeVariant: ParsedVariant | undefined;

    let intro: { start: number; kind: 1 | 2 } | null = reducedMotion.matches
      ? null
      : { start: performance.now(), kind: 1 };

    const initialize = async () => {
      const source = await loadPortraitData();
      if (disposed) return;

      const fontFace = new FontFace(
        "Portrait Plex Mono",
        'url("/preview/fonts/IBMPlexMono-Regular.woff2")',
      );
      await fontFace.load();
      document.fonts.add(fontFace);
      if (disposed) return;

      const glyphs = source.ramp.slice(1) + source.edgeGlyphs.slice(1);
      const glyphLookup = new Map([...glyphs].map((char, i) => [char, i]));
      const levelCount = source.ramp.length;
      const field = createPortraitField(fieldCanvas, "Portrait Plex Mono");
      const trail = createPortraitTrail();

      const getVariant = (name: PortraitVariantName): ParsedVariant => {
        const cached = variantCache.get(name);
        if (cached) return cached;
        const parsed = parseVariant(source, name);
        variantCache.set(name, parsed);
        return parsed;
      };

      let glyphPoints: THREE.Points | undefined;
      let haloPoints: THREE.Points | undefined;
      let pointsScene: THREE.Scene | undefined;
      let compositeScene: THREE.Scene | undefined;
      let orthoCamera: THREE.OrthographicCamera | undefined;
      let fallbackCanvas: HTMLCanvasElement | undefined;
      let fallbackCtx: CanvasRenderingContext2D | null = null;

      const createPointUniforms = (uHalo: number) => ({
        uRes: { value: new THREE.Vector2(1, 1) },
        uCell: { value: new THREE.Vector2(1, 1) },
        uCenter: { value: new THREE.Vector2(0, 0) },
        uSlot: { value: new THREE.Vector2(1, 1) },
        uDpr: { value: 1 },
        uPad: { value: 0 },
        uCols: { value: 1 },
        uRows: { value: 1 },
        uN: { value: levelCount },
        uRot: { value: new THREE.Vector4(1, 0, 1, 0) },
        uFocal: { value: 1000 },
        uDepthPx: { value: 100 },
        uBreath: { value: 1 },
        uLight: { value: new THREE.Vector3(0, -0.25, 0.7).normalize() },
        uScatter: { value: 0 },
        uH: { value: 1 },
        uPW: { value: 1 },
        uT: { value: 0 },
        uKind: { value: 0 },
        uHalo: { value: uHalo },
        uClock: { value: 0 },
      });

      const initFallbackCanvas = () => {
        fallbackCanvas = document.createElement("canvas");
        fallbackCanvas.className = styles.heroGlCanvas;
        glHost.replaceChildren(fallbackCanvas);
        fallbackCtx = fallbackCanvas.getContext("2d");
      };

      try {
        renderer = new THREE.WebGLRenderer({
          alpha: true,
          premultipliedAlpha: true,
          antialias: false,
          powerPreference: "high-performance",
        });
        renderer.autoClear = false;
        renderer.setPixelRatio(1);
        renderer.setClearColor(0x000000, 0);
        renderer.domElement.className = styles.heroGlCanvas;
        glHost.replaceChildren(renderer.domElement);

        avatarTarget = new THREE.WebGLRenderTarget(1, 1, {
          minFilter: THREE.NearestFilter,
          magFilter: THREE.NearestFilter,
          format: THREE.RGBAFormat,
          type: THREE.UnsignedByteType,
          depthBuffer: false,
          stencilBuffer: false,
        });

        trailTexture = new THREE.DataTexture(
          trail.data,
          trail.gridSize,
          trail.gridSize,
          THREE.RGBAFormat,
          THREE.FloatType,
        );
        trailTexture.minFilter = THREE.NearestFilter;
        trailTexture.magFilter = THREE.NearestFilter;
        trailTexture.wrapS = THREE.ClampToEdgeWrapping;
        trailTexture.wrapT = THREE.ClampToEdgeWrapping;
        trailTexture.flipY = false;
        trailTexture.generateMipmaps = false;
        trailTexture.needsUpdate = true;

        const initialVariant = getVariant("A130");
        const initialAtlas = createGlyphAtlas(
          glyphs,
          "Portrait Plex Mono",
          5.5,
          7.0,
          1,
          !reducedMotion.matches,
        );
        atlas = initialAtlas;

        glyphMaterial = new THREE.ShaderMaterial({
          vertexShader: POINTS_VERTEX_SHADER,
          fragmentShader: POINTS_FRAGMENT_SHADER,
          uniforms: {
            ...createPointUniforms(0),
            uAtlas: { value: initialAtlas.texture },
            uAtlasSize: {
              value: new THREE.Vector2(initialAtlas.width, initialAtlas.height),
            },
          },
          transparent: true,
          premultipliedAlpha: true,
          blending: THREE.NormalBlending,
          depthTest: false,
          depthWrite: false,
          toneMapped: false,
        });

        haloMaterial = new THREE.ShaderMaterial({
          vertexShader: POINTS_VERTEX_SHADER,
          fragmentShader: HALO_FRAGMENT_SHADER,
          uniforms: {
            ...createPointUniforms(HALO_SCALE),
            uHaloK: { value: HALO_K },
            uHaloA: { value: new THREE.Vector3(0.92, 0.92, 0.95) },
            uHaloR: { value: new THREE.Vector3(1.0, 0.3, 0.32) },
          },
          transparent: true,
          premultipliedAlpha: true,
          blending: THREE.AdditiveBlending,
          depthTest: false,
          depthWrite: false,
          toneMapped: false,
        });

        compositeMaterial = new THREE.ShaderMaterial({
          vertexShader: COMPOSITE_VERTEX_SHADER,
          fragmentShader: COMPOSITE_FRAGMENT_SHADER,
          uniforms: {
            uAvatar: { value: avatarTarget.texture },
            uTrail: { value: trailTexture },
            uViewport: { value: new THREE.Vector2(1, 1) },
            uOn: { value: 0 },
            uBlur: { value: TRAIL_CONFIG.blur * TRAIL_CONFIG.scale },
            uWarp: { value: TRAIL_CONFIG.warp * TRAIL_CONFIG.scale },
            uLow: { value: hexVec3(TRAIL_RAMP[0]) },
            uMid: { value: hexVec3(TRAIL_RAMP[1]) },
            uHigh: { value: hexVec3(TRAIL_RAMP[2]) },
            uGlow: {
              value: new THREE.Vector2(
                TRAIL_CONFIG.intensity,
                TRAIL_CONFIG.bloom,
              ),
            },
            uBloomPow: { value: TRAIL_CONFIG.bloomPow },
          },
          transparent: true,
          premultipliedAlpha: true,
          blending: THREE.NormalBlending,
          depthTest: false,
          depthWrite: false,
          toneMapped: false,
        });

        orthoCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        pointsScene = new THREE.Scene();
        glyphPoints = new THREE.Points(initialVariant.geometry, glyphMaterial);
        glyphPoints.frustumCulled = false;
        haloPoints = new THREE.Points(initialVariant.geometry, haloMaterial);
        haloPoints.frustumCulled = false;
        pointsScene.add(glyphPoints, haloPoints);

        quadGeometry = new THREE.PlaneGeometry(2, 2);
        compositeScene = new THREE.Scene();
        const quadMesh = new THREE.Mesh(quadGeometry, compositeMaterial);
        quadMesh.frustumCulled = false;
        compositeScene.add(quadMesh);
      } catch (error) {
        console.warn(
          "Three.js portrait WebGL2 unavailable; using static Canvas2D fallback",
          error,
        );
        renderer?.dispose();
        renderer = undefined;
        initFallbackCanvas();
      }

      const drawFallback = () => {
        if (!fallbackCanvas || !fallbackCtx || !activeVariant || !atlas) return;
        fallbackCtx.setTransform(1, 0, 0, 1, 0, 0);
        fallbackCtx.clearRect(
          0,
          0,
          fallbackCanvas.width,
          fallbackCanvas.height,
        );

        for (const pt of activeVariant.fallbackPoints) {
          const ci = Math.min(5, ((pt.level * 6) / levelCount) | 0);
          const char = pt.edge
            ? source.edgeGlyphs[pt.edge]
            : source.ramp[pt.level];
          const gi = glyphLookup.get(char);
          if (gi === undefined) continue;

          fallbackCtx.drawImage(
            atlas.canvas,
            gi * atlas.slotW,
            ci * atlas.slotH,
            atlas.slotW,
            atlas.slotH,
            (px + pt.x * cw) * dpr - atlas.pad,
            (py + pt.y * chh) * dpr - atlas.pad,
            atlas.slotW,
            atlas.slotH,
          );
        }
      };

      const layout = () => {
        const heroRect = hero.getBoundingClientRect();
        const boxRect = box.getBoundingClientRect();
        width = hero.clientWidth;
        height = hero.clientHeight;
        if (!width || !height) return;

        px = boxRect.left - heroRect.left;
        py = boxRect.top - heroRect.top;
        pw = boxRect.width || 300;

        const wantVariant: PortraitVariantName = pw < 480 ? "A100" : "A130";
        if (wantVariant !== currentVariantName || !activeVariant) {
          currentVariantName = wantVariant;
          activeVariant = getVariant(wantVariant);
          if (glyphPoints && haloPoints) {
            glyphPoints.geometry = activeVariant.geometry;
            haloPoints.geometry = activeVariant.geometry;
          }
        }

        cw = pw / activeVariant.cols;
        chh = (cw * activeVariant.cellH) / activeVariant.cellW;
        ph = chh * activeVariant.rows;
        dpr = Math.min(window.devicePixelRatio || 1, 2);

        const targetW = Math.round(width * dpr);
        const targetH = Math.round(height * dpr);

        field?.resize({ px, py, pw, ph });

        const nextAtlas = createGlyphAtlas(
          glyphs,
          "Portrait Plex Mono",
          cw,
          chh,
          dpr,
          !reducedMotion.matches,
        );
        atlas?.texture.dispose();
        atlas = nextAtlas;

        if (
          renderer &&
          avatarTarget &&
          glyphMaterial &&
          haloMaterial &&
          compositeMaterial
        ) {
          renderer.setSize(targetW, targetH, false);
          avatarTarget.setSize(targetW, targetH);

          for (const mat of [glyphMaterial, haloMaterial]) {
            mat.uniforms.uRes.value.set(targetW, targetH);
            mat.uniforms.uCell.value.set(cw, chh);
            mat.uniforms.uCenter.value.set(px + pw / 2, py + ph / 2);
            mat.uniforms.uSlot.value.set(atlas.slotW, atlas.slotH);
            mat.uniforms.uDpr.value = dpr;
            mat.uniforms.uPad.value = atlas.pad;
            mat.uniforms.uCols.value = activeVariant.cols;
            mat.uniforms.uRows.value = activeVariant.rows;
            mat.uniforms.uFocal.value = VOL.focal * pw;
            mat.uniforms.uDepthPx.value = VOL.depth * pw;
            mat.uniforms.uH.value = height;
            mat.uniforms.uPW.value = pw;
          }

          glyphMaterial.uniforms.uAtlas.value = atlas.texture;
          glyphMaterial.uniforms.uAtlasSize.value.set(
            atlas.width,
            atlas.height,
          );
          compositeMaterial.uniforms.uViewport.value.set(targetW, targetH);
        } else if (fallbackCanvas) {
          fallbackCanvas.width = targetW;
          fallbackCanvas.height = targetH;
        }

        trail.reset();
      };

      const renderFrame = (now: number, dtMs: number) => {
        if (!activeVariant) return;

        const still = reducedMotion.matches;
        const t = still ? 0 : now;
        const fieldPtr: FieldPointer = hasPointer ? { x: mx, y: my } : null;
        field?.draw(t, !renderer || still, still ? null : fieldPtr);

        if (
          !renderer ||
          !avatarTarget ||
          !trailTexture ||
          !glyphMaterial ||
          !haloMaterial ||
          !compositeMaterial ||
          !pointsScene ||
          !compositeScene ||
          !orthoCamera ||
          !haloPoints
        ) {
          drawFallback();
          return;
        }

        const introElapsed = intro ? now - intro.start : 0;
        const sway = still
          ? 0
          : VOL.swayYaw * Math.sin((t / VOL.swayPeriod) * Math.PI * 2);
        const swayPitch = still
          ? 0
          : 1.2 * Math.sin((t / (VOL.swayPeriod * 1.3)) * Math.PI * 2);

        const a = (yaw + sway) * DEG;
        const b = (pitch + swayPitch) * DEG;

        let lx = 0.45 * Math.sin(t / 5000);
        let ly = -0.25;
        const lz = 0.7;
        if (hasPointer && !still) {
          lx = (mx - (px + pw / 2)) / Math.max(1, pw);
          ly = (my - (py + ph / 2)) / Math.max(1, ph);
        }
        const invLen = 1 / Math.hypot(lx, ly, lz);

        let trailOn = false;
        if (!still && scatter === 0 && width > 0 && height > 0) {
          const bounds = {
            x0: (px / width - TRAIL_CONFIG.near / 2) * 2,
            x1: ((px + pw) / width + TRAIL_CONFIG.near / 2) * 2,
            y0: (py / height - TRAIL_CONFIG.near / 2) * 2,
            y1: ((py + ph) / height + TRAIL_CONFIG.near / 2) * 2,
          };
          if (trail.update(dtMs / 1000, trailPointer, bounds)) {
            trailTexture.needsUpdate = true;
          }
          trailOn = trail.active;
        }

        const breath =
          1 +
          (still
            ? 0
            : VOL.breath * Math.sin((t / VOL.breathPeriod) * Math.PI * 2));
        const kind = intro ? intro.kind : 0;
        const clock = now / 1000;

        for (const mat of [glyphMaterial, haloMaterial]) {
          mat.uniforms.uRot.value.set(
            Math.cos(a),
            Math.sin(a),
            Math.cos(b),
            Math.sin(b),
          );
          mat.uniforms.uLight.value.set(lx * invLen, ly * invLen, lz * invLen);
          mat.uniforms.uBreath.value = breath;
          mat.uniforms.uScatter.value = scatter;
          mat.uniforms.uT.value = introElapsed;
          mat.uniforms.uKind.value = kind;
          mat.uniforms.uClock.value = clock;
        }

        haloPoints.visible = !still;

        renderer.setRenderTarget(avatarTarget);
        renderer.setClearColor(0x000000, 0);
        renderer.clear();
        renderer.render(pointsScene, orthoCamera);

        compositeMaterial.uniforms.uOn.value = trailOn ? 1 : 0;
        renderer.setRenderTarget(null);
        renderer.setClearColor(0x000000, 0);
        renderer.clear();
        renderer.render(compositeScene, orthoCamera);

        if (
          intro &&
          introElapsed > (intro.kind === 1 ? 1500 + 480 : 400 + 120)
        ) {
          intro = null;
        }
      };

      const frame = (now: number) => {
        animationFrame = 0;
        if (!visible || document.hidden || !activeVariant) {
          lastTime = 0;
          return;
        }

        const dtMs = lastTime ? Math.min(64, now - lastTime) : 16.667;
        lastTime = now;

        const follow = 1 - Math.exp((-VOL.lambda * dtMs) / 1000);
        yaw += (targetYaw - yaw) * follow;
        pitch += (targetPitch - pitch) * follow;

        renderFrame(now, dtMs);

        if ((!reducedMotion.matches && renderer) || intro) {
          animationFrame = window.requestAnimationFrame(frame);
        } else {
          lastTime = 0;
        }
      };

      const kick = () => {
        if (!animationFrame && visible) {
          animationFrame = window.requestAnimationFrame(frame);
        }
      };

      const localPoint = (event: PointerEvent) => {
        const rect = hero.getBoundingClientRect();
        return {
          x: event.clientX - rect.left,
          y: event.clientY - rect.top,
        };
      };

      const onPointerMove = (event: PointerEvent) => {
        if (reducedMotion.matches || !activeVariant || !width || !height)
          return;
        const point = localPoint(event);
        mx = point.x;
        my = point.y;
        trailPointer = {
          x: clamp01(point.x / width) * 2,
          y: clamp01(point.y / height) * 2,
        };

        if (event.pointerType === "touch") {
          if (drag) {
            targetYaw = Math.max(
              -VOL.yaw,
              Math.min(
                VOL.yaw,
                drag.yaw + ((point.x - drag.x) / Math.max(1, pw)) * 40,
              ),
            );
          }
        } else {
          hasPointer = true;
          targetYaw =
            Math.max(-1, Math.min(1, (point.x - (px + pw / 2)) / (width / 2))) *
            VOL.yaw;
          targetPitch =
            -Math.max(
              -1,
              Math.min(1, (point.y - (py + ph / 2)) / (height / 2)),
            ) * VOL.pitch;
        }
        kick();
      };

      const onPointerDown = (event: PointerEvent) => {
        if (event.pointerType === "touch") {
          const point = localPoint(event);
          drag = { x: point.x, yaw: targetYaw };
        }
        onPointerMove(event);
      };

      const onPointerLeave = () => {
        trailPointer = null;
        trail.reset();
        drag = null;
        hasPointer = false;
        targetYaw = 0;
        targetPitch = 0;
      };

      const onPointerUp = (event: PointerEvent) => {
        if (event.pointerType !== "mouse") {
          trailPointer = null;
          trail.reset();
          drag = null;
        }
      };

      const onScroll = () => {
        if (reducedMotion.matches) {
          scatter = 0;
          return;
        }
        const nextScatter = clamp01(
          window.scrollY / Math.max(1, window.innerHeight * 0.45),
        );
        const rounded = Math.round(nextScatter * 200) / 200;
        if (rounded !== scatter) {
          scatter = rounded;
          kick();
        }
      };

      const onVisibilityChange = () => {
        if (!document.hidden) kick();
      };

      const onMotionChange = () => {
        yaw = 0;
        pitch = 0;
        targetYaw = 0;
        targetPitch = 0;
        scatter = 0;
        if (reducedMotion.matches) {
          intro = null;
        }
        layout();
        kick();
      };

      hero.addEventListener("pointermove", onPointerMove, { passive: true });
      hero.addEventListener("pointerdown", onPointerDown, { passive: true });
      hero.addEventListener("pointerleave", onPointerLeave);
      hero.addEventListener("pointercancel", onPointerLeave);
      hero.addEventListener("pointerup", onPointerUp);
      window.addEventListener("scroll", onScroll, { passive: true });
      document.addEventListener("visibilitychange", onVisibilityChange);
      reducedMotion.addEventListener("change", onMotionChange);

      intersectionObserver = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible) kick();
      });
      intersectionObserver.observe(hero);

      resizeObserver = new ResizeObserver(() => {
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(() => {
          layout();
          kick();
        }, 120);
      });
      resizeObserver.observe(hero);

      layout();
      onScroll();
      kick();

      return () => {
        hero.removeEventListener("pointermove", onPointerMove);
        hero.removeEventListener("pointerdown", onPointerDown);
        hero.removeEventListener("pointerleave", onPointerLeave);
        hero.removeEventListener("pointercancel", onPointerLeave);
        hero.removeEventListener("pointerup", onPointerUp);
        window.removeEventListener("scroll", onScroll);
        document.removeEventListener("visibilitychange", onVisibilityChange);
        reducedMotion.removeEventListener("change", onMotionChange);
      };
    };

    let cleanupEvents: (() => void) | undefined;

    void initialize()
      .then((cleanup) => {
        if (disposed) {
          cleanup?.();
        } else {
          cleanupEvents = cleanup;
        }
      })
      .catch((error: unknown) => {
        if (!disposed) {
          console.error(
            "Unable to initialize the Three.js portrait model",
            error,
          );
        }
      });

    return () => {
      disposed = true;
      if (animationFrame) window.cancelAnimationFrame(animationFrame);
      if (resizeTimer) window.clearTimeout(resizeTimer);
      cleanupEvents?.();
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      for (const variant of variantCache.values()) {
        variant.geometry.dispose();
      }
      variantCache.clear();
      atlas?.texture.dispose();
      trailTexture?.dispose();
      avatarTarget?.dispose();
      quadGeometry?.dispose();
      glyphMaterial?.dispose();
      haloMaterial?.dispose();
      compositeMaterial?.dispose();
      renderer?.dispose();
    };
  }, []);

  // const heroContent = (
  //   <div
  //     ref={heroRef}
  //     className={children ? `${styles.hero} ${styles.heroHud}` : styles.hero}
  //     data-theme="dark"
  //   >
  //     <canvas ref={fieldRef} className={styles.heroCanvas} aria-hidden="true" />
  //     <div ref={glHostRef} className={styles.heroGl} aria-hidden="true" />
  //     {children}
  //     <figure className={styles.portrait}>
  //       <div
  //         ref={boxRef}
  //         className={styles.portraitBox}
  //         role="img"
  //         aria-label={portraitLabel}
  //       >
  //         <span className={`${styles.tick} ${styles.t1}`} aria-hidden="true">
  //           +
  //         </span>
  //         <span className={`${styles.tick} ${styles.t2}`} aria-hidden="true">
  //           +
  //         </span>
  //         <span className={`${styles.tick} ${styles.t3}`} aria-hidden="true">
  //           +
  //         </span>
  //         <span className={`${styles.tick} ${styles.t4}`} aria-hidden="true">
  //           +
  //         </span>
  //       </div>
  //     </figure>
  //   </div>
  // );

  // if (!standalone) {
  //   return heroContent;
  // }

  const heroContent = (
    <div
      ref={heroRef}
      className={children ? `${styles.hero} ${styles.heroHud}` : styles.hero}
      data-theme="dark"
    >
      <canvas
        ref={fieldRef}
        className={styles.heroCanvas}
        aria-hidden="true"
      />
      <div ref={glHostRef} className={styles.heroGl} aria-hidden="true" />
      {children}
      <figure className={styles.portrait}>
        <div
          ref={boxRef}
          className={styles.portraitBox}
          role="img"
          aria-label={portraitLabel}
        >
          <span className={`${styles.tick} ${styles.t1}`} aria-hidden="true">
            +
          </span>
          <span className={`${styles.tick} ${styles.t2}`} aria-hidden="true">
            +
          </span>
          <span className={`${styles.tick} ${styles.t3}`} aria-hidden="true">
            +
          </span>
          <span className={`${styles.tick} ${styles.t4}`} aria-hidden="true">
            +
          </span>
        </div>
      </figure>
    </div>
  );

  if (!standalone) {
    return heroContent;
  }

  return (
    <main className={styles.main}>
      <section aria-label={portraitLabel}>{heroContent}</section>
    </main>
  );
}
