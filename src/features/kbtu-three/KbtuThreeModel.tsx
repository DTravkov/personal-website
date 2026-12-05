"use client";

import * as THREE from "three";
import { useEffect, useRef, useState } from "react";
import { createAmbientField, hash2D, type FieldPointer } from "./kbtuField";
import { createFloorScene } from "./kbtuFloor";
import styles from "./kbtu-three.module.css";

type KbtuVariantName = "K80" | "K120" | "K160";

type KbtuVariant = {
  cols: number;
  rows: number;
  cell_w: number;
  cell_h: number;
  levels: string[];
  depth: string[];
};

type KbtuAsciiData = {
  ramp: string;
  levelAlphabet: string;
  variants: Record<KbtuVariantName, KbtuVariant>;
};

type GlyphAtlas = {
  texture: THREE.CanvasTexture;
  slotW: number;
  slotH: number;
  width: number;
  height: number;
};

type BuildingPoint = {
  x: number;
  y: number;
  z: number;
  col: number;
  row: number;
  nx: number;
  ny: number;
  nz: number;
  level: number;
  side: number;
  r0: number;
  r1: number;
  r2: number;
  r3: number;
};

const PALETTE = [
  "#6c6c6c",
  "#848484",
  "#9c9c9c",
  "#b4b4b4",
  "#d0d0d0",
  "#f0f0f0",
  "#e84e53",
] as const;

const GLOW_PX = 3;
const HALO_SCALE = 2.2;
const HALO_K = 0.04;
const MAX_YAW_DEG = 9;
const MAX_PITCH_DEG = 5;
const DEPTH_RATIO = 0.14;
const FOCAL_MULTIPLIER = 2.4;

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

const VERTEX_SHADER = `
  attribute vec2 aCell;
  attribute vec3 aNormal;
  attribute float aLevel;
  attribute vec4 aRand;
  attribute float aSide;

  uniform vec2 uSlot;
  uniform vec2 uModelSize;
  uniform float uLevelCount;
  uniform float uScatter;
  uniform float uHalo;
  uniform float uClock;
  uniform vec3 uLight;

  varying vec2 vGlyph;
  varying float vAlpha;
  varying float vShim;

  ${GLSL_SHIM}

  void main() {
    vShim = shim(aCell, uClock);

    vec3 pos = position;
    float alpha = 1.0;
    if (uScatter > 0.0) {
      float qi = clamp(uScatter * 1.7 - aRand.y * 0.7, 0.0, 1.0);
      qi = qi * qi * (3.0 - 2.0 * qi);
      pos.x += (aRand.x - 0.5) * uModelSize.x * 1.1 * qi;
      pos.y += ((aRand.z - 0.5) * uModelSize.y * 1.1 - qi * uModelSize.y * 0.15) * qi;
      alpha = 1.0 - qi * 0.9;
    }

    vec3 n = normalize(mat3(modelMatrix) * aNormal);
    float lam = max(0.0, dot(n, uLight));
    float lvl = clamp(floor(aLevel * (0.5 + 0.7 * lam) + 0.5), 1.0, uLevelCount - 1.0);
    float ci = min(5.0, floor(lvl * 6.0 / uLevelCount));
    if (aSide > 0.5) {
      ci = max(0.0, ci - 2.0);
      lvl = max(lvl, uLevelCount * 0.6);
    }
    if (aRand.w < 0.012) {
      ci = 6.0;
    }

    vec4 viewPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * viewPosition;

    float slotMax = max(uSlot.x, uSlot.y);
    gl_PointSize = slotMax;

    if (uHalo > 0.0) {
      if (lvl < uLevelCount * 0.55 && ci < 5.5) {
        gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        gl_PointSize = 0.0;
      } else {
        gl_PointSize = slotMax * uHalo;
      }
    }

    vGlyph = vec2(lvl - 1.0, ci);
    vAlpha = alpha;
  }
`;

const GLYPH_FRAGMENT_SHADER = `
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
    vec2 uv = (vGlyph * uSlot + local) / uAtlasSize;
    vec4 texel = texture2D(uAtlas, uv);
    if (texel.a * vAlpha < 0.004) discard;
    gl_FragColor = texel * vAlpha;
  }
`;

const HALO_FRAGMENT_SHADER = `
  uniform float uLevelCount;
  uniform float uHaloK;
  uniform vec3 uHaloSilver;
  uniform vec3 uHaloRed;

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
      clamp((vGlyph.x + 1.0) / uLevelCount, 0.0, 1.0) *
      (0.3 + 1.1 * vShim);
    vec3 color = vGlyph.y > 5.5 ? uHaloRed : uHaloSilver;
    gl_FragColor = vec4(color * a, a);
  }
`;

let kbtuDataPromise: Promise<KbtuAsciiData> | undefined;

function loadKbtuData(): Promise<KbtuAsciiData> {
  const dataWindow = window as Window & { KBTU?: KbtuAsciiData };

  if (dataWindow.KBTU) {
    return Promise.resolve(dataWindow.KBTU);
  }

  if (!kbtuDataPromise) {
    kbtuDataPromise = new Promise<KbtuAsciiData>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "/preview/data/kbtu.js";
      script.async = true;
      script.onload = () => {
        if (dataWindow.KBTU) {
          resolve(dataWindow.KBTU);
        } else {
          reject(
            new Error("KBTU grid script loaded without defining window.KBTU"),
          );
        }
      };
      script.onerror = () =>
        reject(new Error("Unable to load /preview/data/kbtu.js"));
      document.head.append(script);
    }).catch((error: unknown) => {
      kbtuDataPromise = undefined;
      throw error;
    });
  }

  return kbtuDataPromise;
}

function rgba(hex: string, alpha: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

function chooseVariant(width: number): KbtuVariantName {
  const cols = Math.max(20, Math.round(width / 8));
  if (cols > 130) return "K160";
  if (cols > 90) return "K120";
  return "K80";
}

function createGlyphAtlas(
  glyphs: string,
  fontFamily: string,
  cellPxW: number,
  cellPxH: number,
  dpr: number,
  glowEnabled: boolean,
): GlyphAtlas {
  const gw = Math.max(2, Math.round(cellPxW));
  const gh = Math.max(3, Math.round(cellPxH));
  const shadow = glowEnabled ? GLOW_PX : 0;
  const pad = Math.ceil(shadow * dpr) + 1;
  const slotW = gw + 2 * pad;
  const slotH = gh + 2 * pad;

  const canvas = document.createElement("canvas");
  canvas.width = slotW * glyphs.length;
  canvas.height = slotH * PALETTE.length;
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Unable to create the KBTU glyph atlas");
  }

  context.clearRect(0, 0, canvas.width, canvas.height);
  context.font = `${Math.max(4, Math.round(gh * 0.95))}px "${fontFamily}", monospace`;
  context.textAlign = "center";
  context.textBaseline = "middle";

  for (let colorIndex = 0; colorIndex < PALETTE.length; colorIndex += 1) {
    const color = PALETTE[colorIndex];
    context.fillStyle = color;
    if (shadow > 0) {
      context.shadowColor = rgba(color, 0.5);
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
    slotW,
    slotH,
    width: canvas.width,
    height: canvas.height,
  };
}

function createBuildingGeometry(
  source: KbtuAsciiData,
  variantName: KbtuVariantName,
): {
  geometry: THREE.BufferGeometry;
  modelWidth: number;
  modelHeight: number;
  depthScale: number;
} {
  const variant = source.variants[variantName];
  const { cols, rows, cell_w: cellW, cell_h: cellH } = variant;
  const total = cols * rows;
  const levels = new Uint8Array(total);
  const depths = new Float32Array(total);

  for (let y = 0; y < rows; y += 1) {
    const levelRow = variant.levels[y];
    const depthRow = variant.depth[y];

    for (let x = 0; x < cols; x += 1) {
      const index = y * cols + x;
      const rawLevel = source.levelAlphabet.indexOf(levelRow[x]);
      levels[index] =
        rawLevel > 0 ? Math.max(1, Math.round(rawLevel * 0.74)) : 0;
      depths[index] =
        Number.parseInt(depthRow.slice(x * 2, x * 2 + 2), 16) / 255;
    }
  }

  const depthAt = (x: number, y: number): number | null => {
    if (x < 0 || y < 0 || x >= cols || y >= rows) return null;
    const index = y * cols + x;
    return levels[index] > 0 ? depths[index] : null;
  };

  const modelWidth = cols * cellW;
  const modelHeight = rows * cellH;
  const depthScale = modelWidth * DEPTH_RATIO;
  const points: BuildingPoint[] = [];

  const pushPoint = (
    x: number,
    y: number,
    d: number,
    nx: number,
    ny: number,
    nz: number,
    level: number,
    side: number,
  ) => {
    const pointIndex = points.length;
    const id = x * 7919 + y * 104729 + pointIndex;
    points.push({
      x: (x + 0.5 - cols * 0.5) * cellW,
      y: (rows * 0.5 - (y + 0.5)) * cellH,
      z: (d - 0.35) * depthScale,
      col: x,
      row: y,
      nx,
      ny,
      nz,
      level,
      side,
      r0: hash2D(id, 1),
      r1: hash2D(id, 2),
      r2: hash2D(id, 3),
      r3: hash2D(x + 31, y + 17),
    });
  };

  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const index = y * cols + x;
      const level = levels[index];
      if (level <= 0) continue;

      const d = depths[index];
      const gx = ((depthAt(x + 1, y) ?? 0) - (depthAt(x - 1, y) ?? 0)) * 2.2;
      const gy = ((depthAt(x, y - 1) ?? 0) - (depthAt(x, y + 1) ?? 0)) * 2.2;
      const k = 1 / Math.hypot(gx, gy, 1);
      pushPoint(x, y, d, -gx * k, -gy * k, k, level, 0);

      const isEdge =
        depthAt(x + 1, y) === null ||
        depthAt(x - 1, y) === null ||
        depthAt(x, y - 1) === null ||
        depthAt(x, y + 1) === null;

      if (isEdge) {
        const sx =
          (depthAt(x + 1, y) === null ? 1 : 0) -
          (depthAt(x - 1, y) === null ? 1 : 0);
        const sy =
          (depthAt(x, y - 1) === null ? 1 : 0) -
          (depthAt(x, y + 1) === null ? 1 : 0);
        const sk = 1 / (Math.hypot(sx, sy) || 1);

        for (let layer = 1; layer <= 4; layer += 1) {
          pushPoint(x, y, -layer * 0.22, sx * sk, sy * sk, 0.15, level, 1);
        }
      }
    }
  }

  points.sort((a, b) => a.z - b.z);

  const count = points.length;
  const positions = new Float32Array(count * 3);
  const cells = new Float32Array(count * 2);
  const normals = new Float32Array(count * 3);
  const pointLevels = new Float32Array(count);
  const rands = new Float32Array(count * 4);
  const sides = new Float32Array(count);

  for (let i = 0; i < count; i += 1) {
    const p = points[i];
    positions[i * 3] = p.x;
    positions[i * 3 + 1] = p.y;
    positions[i * 3 + 2] = p.z;

    cells[i * 2] = p.col;
    cells[i * 2 + 1] = p.row;

    normals[i * 3] = p.nx;
    normals[i * 3 + 1] = p.ny;
    normals[i * 3 + 2] = p.nz;

    pointLevels[i] = p.level;

    rands[i * 4] = p.r0;
    rands[i * 4 + 1] = p.r1;
    rands[i * 4 + 2] = p.r2;
    rands[i * 4 + 3] = p.r3;

    sides[i] = p.side;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aCell", new THREE.BufferAttribute(cells, 2));
  geometry.setAttribute("aNormal", new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute("aLevel", new THREE.BufferAttribute(pointLevels, 1));
  geometry.setAttribute("aRand", new THREE.BufferAttribute(rands, 4));
  geometry.setAttribute("aSide", new THREE.BufferAttribute(sides, 1));
  geometry.computeBoundingSphere();

  return { geometry, modelWidth, modelHeight, depthScale };
}

function drawCanvasFallback(
  host: HTMLDivElement,
  source: KbtuAsciiData,
  fontFamily: string,
): () => void {
  const canvas = document.createElement("canvas");
  canvas.className = styles.fallback;
  host.replaceChildren(canvas);
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Canvas2D fallback is unavailable");
  }

  const glyphs = source.ramp.slice(1);
  const levelCount = source.levelAlphabet.length;

  const draw = () => {
    const width = host.clientWidth;
    const height = host.clientHeight;
    if (!width || !height) return;

    const variantName = chooseVariant(width);
    const variant = source.variants[variantName];
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const scale = Math.min(
      (width * 0.92) / (variant.cols * variant.cell_w),
      (height * 0.72) / (variant.rows * variant.cell_h),
    );
    const cellWidth = variant.cell_w * scale;
    const cellHeight = variant.cell_h * scale;
    const offsetX = (width - variant.cols * cellWidth) / 2;
    const offsetY = (height - variant.rows * cellHeight) / 2 + height * 0.03;
    const fontSize = Math.max(4, Math.round(cellHeight * 0.95));

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, width, height);
    context.font = `${fontSize}px "${fontFamily}", monospace`;
    context.textAlign = "center";
    context.textBaseline = "middle";

    for (let y = 0; y < variant.rows; y += 1) {
      const row = variant.levels[y];
      for (let x = 0; x < variant.cols; x += 1) {
        const rawLevel = source.levelAlphabet.indexOf(row[x]);
        if (rawLevel <= 0) continue;

        const level = Math.max(1, Math.round(rawLevel * 0.74));
        const glyphIndex = Math.min(glyphs.length - 1, Math.max(0, level - 1));
        const paletteIndex =
          hash2D(x + 31, y + 17) < 0.012
            ? 6
            : Math.min(5, Math.floor((level * 6) / levelCount));

        context.fillStyle = PALETTE[paletteIndex];
        context.fillText(
          glyphs[glyphIndex],
          offsetX + (x + 0.5) * cellWidth,
          offsetY + (y + 0.5) * cellHeight,
        );
      }
    }
  };

  const observer = new ResizeObserver(draw);
  observer.observe(host);
  draw();
  return () => observer.disconnect();
}

type KbtuThreeModelProps = {
  standalone?: boolean;
  sectionId?: string;
};

export function KbtuThreeModel({
  standalone = true,
  sectionId,
}: KbtuThreeModelProps) {
  const stageRef = useRef<HTMLElement>(null);
  const fieldRef = useRef<HTMLCanvasElement>(null);
  const floorRef = useRef<HTMLCanvasElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState("Loading KBTU ASCII data…");

  useEffect(() => {
    const stage = stageRef.current;
    const fieldCanvas = fieldRef.current;
    const floorCanvas = floorRef.current;
    const host = hostRef.current;
    if (!stage || !fieldCanvas || !floorCanvas || !host) return;

    let disposed = false;
    let animationFrame = 0;
    let cleanupFallback: (() => void) | undefined;
    let resizeObserver: ResizeObserver | undefined;
    let intersectionObserver: IntersectionObserver | undefined;
    let renderer: THREE.WebGLRenderer | undefined;
    let geometry: THREE.BufferGeometry | undefined;
    let atlas: GlyphAtlas | undefined;
    let glyphMaterial: THREE.ShaderMaterial | undefined;
    let haloMaterial: THREE.ShaderMaterial | undefined;
    let glyphPoints: THREE.Points | undefined;
    let haloPoints: THREE.Points | undefined;
    let group: THREE.Group | undefined;
    let scene: THREE.Scene | undefined;
    let camera: THREE.PerspectiveCamera | undefined;

    let visible = true;
    let hasPointer = false;
    let pointerNormX = 0.5;
    let pointerNormY = 0.5;
    let fieldPointer: FieldPointer = null;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let scatter = reducedMotion.matches ? 0 : 1;
    let yaw = 0;
    let pitch = 0;
    let lastFrameTime = performance.now();

    const initialize = async () => {
      const source = await loadKbtuData();
      if (disposed) return;

      const fontFace = new FontFace(
        "KBTU Plex Mono",
        'url("/preview/fonts/IBMPlexMono-Regular.woff2")',
      );
      await fontFace.load();
      document.fonts.add(fontFace);
      if (disposed) return;

      const field = createAmbientField(fieldCanvas, "KBTU Plex Mono");
      field?.resize();
      const floor = createFloorScene(floorCanvas, "KBTU Plex Mono");

      const glyphs = source.ramp.slice(1);
      const levelCount = source.levelAlphabet.length;

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(24, 1, 1, 8000);

      let currentVariant = chooseVariant(host.clientWidth);
      let built = createBuildingGeometry(source, currentVariant);
      geometry = built.geometry;

      atlas = createGlyphAtlas(
        glyphs,
        "KBTU Plex Mono",
        8,
        10,
        Math.min(window.devicePixelRatio || 1, 2),
        !reducedMotion.matches,
      );

      const createUniforms = (uHalo: number) => ({
        uSlot: { value: new THREE.Vector2(atlas!.slotW, atlas!.slotH) },
        uModelSize: {
          value: new THREE.Vector2(built.modelWidth, built.modelHeight),
        },
        uLevelCount: { value: levelCount },
        uScatter: { value: scatter },
        uClock: { value: performance.now() / 1000 },
        uLight: { value: new THREE.Vector3(0.2, 0.3, 0.75).normalize() },
        uHalo: { value: uHalo },
      });

      glyphMaterial = new THREE.ShaderMaterial({
        vertexShader: VERTEX_SHADER,
        fragmentShader: GLYPH_FRAGMENT_SHADER,
        uniforms: {
          ...createUniforms(0),
          uAtlas: { value: atlas.texture },
          uAtlasSize: { value: new THREE.Vector2(atlas.width, atlas.height) },
        },
        transparent: true,
        premultipliedAlpha: true,
        blending: THREE.NormalBlending,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      });

      haloMaterial = new THREE.ShaderMaterial({
        vertexShader: VERTEX_SHADER,
        fragmentShader: HALO_FRAGMENT_SHADER,
        uniforms: {
          ...createUniforms(HALO_SCALE),
          uHaloK: { value: HALO_K },
          uHaloSilver: { value: new THREE.Vector3(0.92, 0.92, 0.95) },
          uHaloRed: { value: new THREE.Vector3(1.0, 0.3, 0.32) },
        },
        transparent: true,
        premultipliedAlpha: true,
        blending: THREE.AdditiveBlending,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      });

      group = new THREE.Group();
      glyphPoints = new THREE.Points(geometry, glyphMaterial);
      glyphPoints.frustumCulled = false;
      haloPoints = new THREE.Points(geometry, haloMaterial);
      haloPoints.frustumCulled = false;
      group.add(glyphPoints, haloPoints);
      scene.add(group);

      try {
        renderer = new THREE.WebGLRenderer({
          alpha: true,
          premultipliedAlpha: true,
          antialias: false,
          powerPreference: "high-performance",
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setClearColor(0x000000, 0);
        renderer.domElement.className = styles.canvas;
        host.replaceChildren(renderer.domElement);
      } catch (error) {
        console.error(
          "Three.js KBTU renderer unavailable; using Canvas2D",
          error,
        );
        geometry.dispose();
        glyphMaterial.dispose();
        haloMaterial.dispose();
        atlas.texture.dispose();
        renderer?.dispose();
        renderer = undefined;
        cleanupFallback = drawCanvasFallback(host, source, "KBTU Plex Mono");
        floor?.resize(host.clientHeight * 0.78);
        floor?.draw(0, true, true);
        setStatus("Static ASCII fallback · WebGL2 is unavailable");
        return;
      }

      const renderFrame = (now: number) => {
        animationFrame = 0;
        if (
          disposed ||
          !visible ||
          document.hidden ||
          !renderer ||
          !group ||
          !scene ||
          !camera ||
          !glyphMaterial ||
          !haloMaterial
        ) {
          return;
        }

        const still = reducedMotion.matches;
        const dt = Math.min(
          0.05,
          Math.max(0.001, (now - lastFrameTime) / 1000),
        );
        lastFrameTime = now;

        if (still) {
          scatter = 0;
          yaw = 0;
          pitch = 0;
        } else {
          scatter += (0 - scatter) * (1 - Math.exp(-dt / 0.35));
          if (scatter < 0.002) scatter = 0;

          const targetYaw = hasPointer
            ? (pointerNormX * 2 - 1) * MAX_YAW_DEG
            : 0;
          const targetPitch = hasPointer
            ? (pointerNormY * 2 - 1) * MAX_PITCH_DEG
            : 0;
          const follow = 1 - Math.exp(-3 * dt);
          yaw += (targetYaw - yaw) * follow;
          pitch += (targetPitch - pitch) * follow;
        }

        const sway = still ? 0 : 2.5 * Math.sin(now / 1100);
        group.rotation.y = THREE.MathUtils.degToRad(yaw + sway);
        group.rotation.x = THREE.MathUtils.degToRad(pitch);

        let lx = still ? 0.25 : 0.35 * Math.sin(now / 4000);
        let ly = 0.3;
        if (hasPointer && !still) {
          lx = (pointerNormX - 0.5) * 1.4;
          ly = (0.5 - pointerNormY) * 1.4;
        }
        const clock = now / 1000;
        for (const mat of [glyphMaterial, haloMaterial]) {
          mat.uniforms.uLight.value.set(lx, ly, 0.75).normalize();
          mat.uniforms.uScatter.value = scatter;
          mat.uniforms.uClock.value = clock;
        }

        if (haloPoints) {
          haloPoints.visible = !still && scatter < 0.98;
        }

        field?.draw(still ? 0 : now, still, still ? null : fieldPointer);
        floor?.draw(still ? 0 : now, still, still);
        renderer.render(scene, camera);

        if (!still || scatter > 0) {
          animationFrame = window.requestAnimationFrame(renderFrame);
        }
      };

      const requestRender = () => {
        if (disposed || !visible || animationFrame) return;
        if (reducedMotion.matches) {
          renderFrame(performance.now());
        } else {
          animationFrame = window.requestAnimationFrame(renderFrame);
        }
      };

      const resize = () => {
        if (
          !renderer ||
          !group ||
          !glyphPoints ||
          !haloPoints ||
          !camera ||
          !glyphMaterial ||
          !haloMaterial
        ) {
          return;
        }
        const width = host.clientWidth;
        const height = host.clientHeight;
        if (!width || !height) return;

        field?.resize();

        const nextVariant = chooseVariant(width);
        if (nextVariant !== currentVariant) {
          geometry?.dispose();
          built = createBuildingGeometry(source, nextVariant);
          geometry = built.geometry;
          glyphPoints.geometry = geometry;
          haloPoints.geometry = geometry;
          currentVariant = nextVariant;
          for (const mat of [glyphMaterial, haloMaterial]) {
            mat.uniforms.uModelSize.value.set(
              built.modelWidth,
              built.modelHeight,
            );
          }
        }

        const variant = source.variants[currentVariant];
        const aspect = width / height;
        const focalPx = FOCAL_MULTIPLIER * Math.max(width, height);
        const fovRad = 2 * Math.atan(height / (2 * focalPx));
        const halfFov = fovRad / 2;

        const distance = Math.max(
          (built.modelWidth * 0.62) / (aspect * Math.tan(halfFov)),
          (built.modelHeight * 0.78) / Math.tan(halfFov),
        );

        camera.fov = THREE.MathUtils.radToDeg(fovRad);
        camera.aspect = aspect;
        camera.position.set(0, 0, distance + built.depthScale);
        camera.near = Math.max(0.1, distance * 0.01);
        camera.far = distance + built.depthScale * 3 + 500;
        camera.updateProjectionMatrix();

        const visibleWorldHeight = 2 * camera.position.z * Math.tan(halfFov);
        const buildingHeightFrac = built.modelHeight / visibleWorldHeight;
        const bottomFrac = THREE.MathUtils.clamp(
          (1 - buildingHeightFrac) * 0.55,
          0.16,
          0.36,
        );
        group.position.y =
          (-0.5 + bottomFrac) * visibleWorldHeight + built.modelHeight * 0.5;

        const horizonY = (1 - bottomFrac) * height;
        floor?.resize(horizonY);
        floor?.draw(
          reducedMotion.matches ? 0 : performance.now(),
          true,
          reducedMotion.matches,
        );

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        renderer.setPixelRatio(dpr);
        renderer.setSize(width, height, false);

        const pxPerWorld =
          renderer.domElement.height /
          (2 * camera.position.z * Math.tan(halfFov));
        const cellPxW = variant.cell_w * pxPerWorld;
        const cellPxH = variant.cell_h * pxPerWorld;

        const nextAtlas = createGlyphAtlas(
          glyphs,
          "KBTU Plex Mono",
          cellPxW,
          cellPxH,
          dpr,
          !reducedMotion.matches,
        );
        atlas?.texture.dispose();
        atlas = nextAtlas;

        for (const mat of [glyphMaterial, haloMaterial]) {
          mat.uniforms.uSlot.value.set(atlas.slotW, atlas.slotH);
        }
        glyphMaterial.uniforms.uAtlas.value = atlas.texture;
        glyphMaterial.uniforms.uAtlasSize.value.set(atlas.width, atlas.height);

        requestRender();
      };

      const onPointerMove = (event: PointerEvent) => {
        if (event.pointerType === "touch") return;
        const rect = stage.getBoundingClientRect();
        if (!rect.width || !rect.height) return;

        pointerNormX = THREE.MathUtils.clamp(
          (event.clientX - rect.left) / rect.width,
          0,
          1,
        );
        pointerNormY = THREE.MathUtils.clamp(
          (event.clientY - rect.top) / rect.height,
          0,
          1,
        );
        fieldPointer = {
          x: event.clientX - rect.left,
          y: event.clientY - rect.top,
        };
        hasPointer = true;
        requestRender();
      };

      const onPointerLeave = () => {
        hasPointer = false;
        fieldPointer = null;
        requestRender();
      };

      const onVisibilityChange = () => {
        if (!document.hidden) {
          lastFrameTime = performance.now();
          requestRender();
        }
      };

      const onMotionChange = () => {
        if (animationFrame) window.cancelAnimationFrame(animationFrame);
        animationFrame = 0;
        if (reducedMotion.matches) {
          scatter = 0;
          yaw = 0;
          pitch = 0;
        }
        resize();
      };

      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(host);
      intersectionObserver = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible) {
          lastFrameTime = performance.now();
          requestRender();
        } else if (animationFrame) {
          window.cancelAnimationFrame(animationFrame);
          animationFrame = 0;
        }
      });
      intersectionObserver.observe(host);

      stage.addEventListener("pointermove", onPointerMove, { passive: true });
      stage.addEventListener("pointerleave", onPointerLeave);
      document.addEventListener("visibilitychange", onVisibilityChange);
      reducedMotion.addEventListener("change", onMotionChange);

      resize();
      setStatus("");

      return () => {
        stage.removeEventListener("pointermove", onPointerMove);
        stage.removeEventListener("pointerleave", onPointerLeave);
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
        if (disposed) return;
        console.error("Unable to initialize the Three.js KBTU model", error);
        setStatus(
          "Could not load the KBTU ASCII model. Check local assets and try again.",
        );
      });

    return () => {
      disposed = true;
      if (animationFrame) window.cancelAnimationFrame(animationFrame);
      cleanupEvents?.();
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      cleanupFallback?.();
      geometry?.dispose();
      glyphMaterial?.dispose();
      haloMaterial?.dispose();
      atlas?.texture.dispose();
      renderer?.dispose();
    };
  }, []);

  const stage = (
    <section
      id={sectionId}
      ref={stageRef}
      className={styles.stage}
      data-theme="dark"
      aria-labelledby="kbtu-title"
    >
      <canvas ref={fieldRef} className={styles.field} aria-hidden="true" />
      <canvas ref={floorRef} className={styles.floor} aria-hidden="true" />
      <div ref={hostRef} className={styles.canvasHost} aria-hidden="true" />
      <header className={styles.header}>
        <p className={styles.eyebrow}>ASCII STUDY / 01</p>
        {standalone ? (
          <h1 id="kbtu-title">Kazakh-British Technical University</h1>
        ) : (
          <h2 id="kbtu-title">Kazakh-British Technical University</h2>
        )}
      </header>
      <p className={styles.caption}>THREE.JS · DEPTH-MAPPED GLYPH MODEL</p>
      <p className={styles.hint}>
        Move the pointer to rotate · Reduced motion supported
      </p>
      {status && (
        <p
          className={styles.status}
          role={status.startsWith("Could not") ? "alert" : "status"}
        >
          {status}
        </p>
      )}
    </section>
  );

  if (!standalone) {
    return stage;
  }

  return <main className={styles.page}>{stage}</main>;
}
