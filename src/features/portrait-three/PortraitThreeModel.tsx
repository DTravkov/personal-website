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
import { createGlyphAtlas, type GlyphAtlas } from "@/shared/webgl/glyphAtlas";
import {
  loadPortraitData,
  type PortraitAsciiData,
  type PortraitVariantName,
} from "./portraitData";
import {
  COMPOSITE_FRAGMENT_SHADER,
  COMPOSITE_VERTEX_SHADER,
  HALO_FRAGMENT_SHADER,
  POINTS_FRAGMENT_SHADER,
  POINTS_VERTEX_SHADER,
} from "./portraitShaders";
import styles from "./portrait-three.module.css";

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

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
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

function createPortraitAtlas(
  glyphs: string,
  fontFamily: string,
  cellW: number,
  cellH: number,
  dpr: number,
  glowEnabled: boolean,
): GlyphAtlas {
  return createGlyphAtlas({
    glyphs,
    colors: ATLAS_COLORS,
    fontFamily,
    glyphWidth: Math.ceil(cellW * dpr),
    glyphHeight: Math.ceil(cellH * dpr),
    dpr,
    glowPx: glowEnabled ? GLOW_PX : 0,
    extraPad: 2,
    fontScale: 0.92,
    shadowAlpha: 0.55,
    label: "portrait",
  });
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
        'url("/fonts/IBMPlexMono-Regular.woff2")',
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
        const initialAtlas = createPortraitAtlas(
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

        const nextAtlas = createPortraitAtlas(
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

  const heroContent = (
    <div
      ref={heroRef}
      className={children ? `${styles.hero} ${styles.heroHud}` : styles.hero}
      data-theme="dark"
    >
      <canvas ref={fieldRef} className={styles.heroCanvas} aria-hidden="true" />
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
