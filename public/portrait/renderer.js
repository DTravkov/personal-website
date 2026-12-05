
(() => {
  "use strict";
  const root = document.documentElement;
  const mqReduce = matchMedia("(prefers-reduced-motion: reduce)");
  // Кэш: reduced() зовут в каждом кадре каждого холста.
  let isReduced = mqReduce.matches;
  mqReduce.addEventListener("change", (e) => {
    isReduced = e.matches;
  });
  const reduced = () => isReduced;
  const css = (n) => getComputedStyle(root).getPropertyValue(n).trim();
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const hash = (x, y) => {
    let h = (x * 374761393 + y * 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  const rgba = (hex, a) => {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  };
  // Шрифт не меняется за жизнь страницы: читаем переменную один раз, а не getComputedStyle в каждом кадре.
  let mono = "";
  const MONO = () => mono || (mono = css("--font-family-mono"));
  // Строки, которые рисует или вставляет JS (2h). Тексты страницы переведены в en.html и kk.html (scripts/proto-i18n.py).
  const LANG = ["en", "kk"].includes(root.lang) ? root.lang : "ru";
  const I18N = {
    ru: {
      copied: "Почта скопирована",
      copiedBtn: "Скопировано",
      copyFail:
        "Не удалось скопировать почту. Адрес выделен, скопируйте его вручную",
      no: "нет",
      yes: "да",
      lmsTitle: "LMS 0.1 · университет",
      lmsMenu: ["Студенты", "Курсы", "Оценки", "Выход"],
      lmsHead: [
        ["ID", "Студент", "Группа"],
        ["Код", "Курс", "Кредиты"],
        ["ID", "Курс", "Прогресс"],
      ],
      lmsLog: "журнал",
      lmsKeys: "[j/k] выбрать  [enter] открыть  [q] выход",
      idea: "идея",
      me: "я",
      friend: "друг",
      online: "2 онлайн · синхронизация ws",
    },
    en: {
      copied: "Email copied",
      copiedBtn: "Copied",
      copyFail: "Couldn’t copy the email. It’s selected, so copy it manually",
      no: "no",
      yes: "yes",
      lmsTitle: "LMS 0.1 · university",
      lmsMenu: ["Students", "Courses", "Grades", "Exit"],
      lmsHead: [
        ["ID", "Student", "Group"],
        ["Code", "Course", "Credits"],
        ["ID", "Course", "Progress"],
      ],
      lmsLog: "log",
      lmsKeys: "[j/k] select  [enter] open  [q] quit",
      idea: "idea",
      me: "me",
      friend: "friend",
      online: "2 online · ws sync",
    },
    kk: {
      copied: "Пошта көшірілді",
      copiedBtn: "Көшірілді",
      copyFail:
        "Поштаны көшіру мүмкін болмады. Мекенжай белгіленді, оны қолмен көшіріңіз",
      no: "жоқ",
      yes: "иә",
      lmsTitle: "LMS 0.1 · университет",
      lmsMenu: ["Студенттер", "Курстар", "Бағалар", "Шығу"],
      lmsHead: [
        ["ID", "Студент", "Топ"],
        ["Код", "Курс", "Кредит"],
        ["ID", "Курс", "Үлгерім"],
      ],
      lmsLog: "журнал",
      lmsKeys: "[j/k] таңдау  [enter] ашу  [q] шығу",
      idea: "идея",
      me: "мен",
      friend: "дос",
      online: "2 желіде · ws синхрондау",
    },
  };
  const T = I18N[LANG];
  const GREYS = [
    "#6c6c6c",
    "#848484",
    "#9c9c9c",
    "#b4b4b4",
    "#d0d0d0",
    "#f0f0f0",
  ];
  const SHORT = " .:~+*od8@";
  const perf = {
    portrait: 0,
    field: 0,
    tear: 0,
    obj: {},
    reveal: 0,
    scene: {},
  };
  window.__perf = perf;
  const fontsReady = () =>
    Promise.race([
      (document.fonts
        ? Promise.all([
            document.fonts.load(`16px ${MONO()}`, "Аә@#"),
            document.fonts.ready,
          ])
        : Promise.resolve()
      ).catch(() => {}),
      new Promise((r) => setTimeout(r, 1500)),
    ]);

  // Одна петля прокрутки: всё, что зависит от scrollY, считается в одном rAF.
  const onScroll = new Set();
  let scrollRaf = 0;
  // Плавный скролл вызывает scrollTick сам сразу после scrollTo; событие scroll в том же положении второй раз не считает.
  let lastY = NaN,
    lastH = 0,
    scrollAt = -1e9;
  const scrollTick = (force) => {
    scrollRaf = 0;
    if (force !== true && scrollY === lastY && innerHeight === lastH) return;
    if (scrollY !== lastY) scrollAt = performance.now();
    lastY = scrollY;
    lastH = innerHeight;
    for (const fn of onScroll) fn();
  };
  addEventListener(
    "scroll",
    () => {
      if (!scrollRaf) scrollRaf = requestAnimationFrame(scrollTick);
    },
    { passive: true },
  );
  addEventListener("resize", () => {
    cancelAnimationFrame(scrollRaf);
    scrollRaf = requestAnimationFrame(() => scrollTick(true));
  });
  // Пока страница едет, фоновые ASCII-холсты рисуют не чаще 12 кадров в секунду: видеокарта занята прокруткой,
  // переходами и появлением текста, а глаз в движении разницы не видит. Через 200 мс после остановки — снова полная частота.
  const SCROLL_FPS = 12;
  const capFps = (f) =>
    performance.now() - scrollAt < 200 ? Math.min(f, SCROLL_FPS) : f;

  /* ================= портрет в объёме и наведение как у 6g (07, 3.c, прототип 2c) ================= */
  // Портрет — облако глифов с глубиной из scripts/ascii-depth.py. Голова поворачивается за курсором (λ = 3/с, как камера 6g),
  // покачивается и «дышит», свет идёт от курсора. Наведение повторяет модель 6g-studio: поле 240 × 240 поверх экрана,
  // мазок смещает картинку портрета и прибавляет к ней цвет по скорости. Код свой, числа — из их бандла (03, 07).
  const P = window.PORTRAIT;
  const RAMP = P.ramp,
    EDGE = P.edgeGlyphs,
    N = RAMP.length;
  const GLOW = 3;
  const DATA = {};
  for (const name of Object.keys(P.variants)) {
    const v = P.variants[name];
    const n = v.cols * v.rows;
    const L = new Uint8Array(n),
      E = new Uint8Array(n),
      D = new Float32Array(n);
    let filled = 0;
    for (let y = 0; y < v.rows; y++) {
      const lr = v.levels[y],
        er = v.edges[y],
        dr = v.depth ? v.depth[y] : null;
      for (let x = 0; x < v.cols; x++) {
        const i = y * v.cols + x,
          l = P.levelAlphabet.indexOf(lr[x]);
        L[i] = l;
        E[i] = er.charCodeAt(x) - 48;
        D[i] = dr ? parseInt(dr.substr(x * 2, 2), 16) / 255 : 0.5;
        if (l > 0) filled++;
      }
    }
    // Точки от дальних к ближним: порядок считаем один раз, при поворотах до ±15° он не ломается.
    const pts = [];
    for (let i = 0; i < n; i++) if (L[i] > 0) pts.push(i);
    pts.sort((a, b) => D[a] - D[b]);
    // Нормали из глубины для света.
    const NX = new Float32Array(n),
      NY = new Float32Array(n),
      NZ = new Float32Array(n);
    const at = (x, y) =>
      x < 0 || y < 0 || x >= v.cols || y >= v.rows || L[y * v.cols + x] === 0
        ? null
        : D[y * v.cols + x];
    for (const i of pts) {
      const x = i % v.cols,
        y = (i / v.cols) | 0,
        d = D[i];
      const gx = ((at(x + 1, y) ?? d) - (at(x - 1, y) ?? d)) * 14,
        gy = ((at(x, y + 1) ?? d) - (at(x, y - 1) ?? d)) * 14;
      const k = 1 / Math.hypot(gx, gy, 1);
      NX[i] = -gx * k;
      NY[i] = -gy * k;
      NZ[i] = k;
    }
    DATA[name] = {
      cols: v.cols,
      rows: v.rows,
      cellW: v.cell_w,
      cellH: v.cell_h,
      L,
      E,
      D,
      NX,
      NY,
      NZ,
      pts,
      filled,
    };
  }
  const GLYPHS = RAMP.slice(1) + EDGE.slice(1);
  const GI = new Map([...GLYPHS].map((g, i) => [g, i]));
  // Живое поле за портретом: шрифт, высота строки, глифы по яркости, тёмные ступени, радиус подсветки у курсора.
  const FIELD = {
    font: 13,
    ch: 18,
    fps: 24,
    interlace: 3,
    glyphs: " .·:-=+*",
    tiers: ["#1d1d20", "#28282c", "#35353a", "#45454c", "#5e5e66"],
    radius: 180,
  };
  // Объём (план 2c, A2).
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
  };
  // Наведение 6g: числа из их бандла. Масштаб 0,6, сетка round(202 / (0,6 · 1,4)) = 240.
  const TRAIL = {
    scale: 0.6,
    grid: 240,
    brush: 0.05,
    strength: 0.7,
    decay: 0.83,
    warp: 0.5,
    blur: 0.02,
    intensity: 5.5,
    bloom: 0.05,
    near: 0.2,
    power: 0.9,
    falloff: 2.6,
    gain: 2,
    k: 0.3,
    speed: 101,
    gap: 0.1,
    diag: 0.92,
    bloomPow: 1.4,
  };
  const TRAIL_RAMP = ["#ff4242", "#ff429e", "#ff295e"];
  const DEG = Math.PI / 180;

  // Поле следа на CPU: R, G — смещение, B — сила. Считаем и заливаем в текстуру только изменённую рамку.
  function createTrail() {
    const G = TRAIL.grid,
      s = G * TRAIL.brush * TRAIL.scale;
    const data = new Float32Array(4 * G * G);
    let x0 = G,
      x1 = -1,
      y0 = G,
      y1 = -1,
      prev = null,
      on = false;
    const changed = { x0: 0, x1: G - 1, y0: 0, y1: G - 1 };
    // Щели крестом по осям кисти, кроме диагоналей: отсюда «лепестки» мазка.
    const mask = (a, b) => {
      const axis = Math.abs(a) <= TRAIL.gap || Math.abs(b) <= TRAIL.gap ? 1 : 0;
      const d1 = 1 - Math.abs((a - b) * Math.SQRT1_2) >= TRAIL.diag ? 1 : 0;
      const d2 = 1 - Math.abs((a + b) * Math.SQRT1_2) >= TRAIL.diag ? 1 : 0;
      return Math.min(1, 1 - axis + Math.min(1, d1 + d2));
    };
    function stamp(px, py, vx, vy, frames, w) {
      // px, py — 0..2 сверху вниз; в текстуре ось y идёт снизу вверх.
      const cx = px * 0.5 * G - s * 0.5,
        cy = (2 - py) * 0.5 * G + s * 0.5;
      const ux = TRAIL.speed * vx,
        d = -vy * TRAIL.speed;
      const f = Math.pow(Math.hypot(ux, d), TRAIL.power);
      const pX = Math.sign(ux) * Math.pow(Math.abs(ux), TRAIL.power),
        pY = Math.sign(d) * Math.pow(Math.abs(d), TRAIL.power);
      const h = Math.hypot(pX, pY) || 1,
        dx = pX / h,
        dy = pY / h;
      const ax = Math.max(0, Math.floor(cx - s)),
        bx = Math.min(G - 1, Math.ceil(cx + s)),
        ay = Math.max(0, Math.floor(cy - s)),
        by = Math.min(G - 1, Math.ceil(cy + s));
      if (ax > bx || ay > by) return;
      x0 = Math.min(x0, ax);
      x1 = Math.max(x1, bx);
      y0 = Math.min(y0, ay);
      y1 = Math.max(y1, by);
      for (let x = ax; x <= bx; x++)
        for (let y = ay; y <= by; y++) {
          const nx = x + 0.5 - cx,
            ny = y + 0.5 - cy,
            r2 = nx * nx + ny * ny;
          if (r2 >= s * s || r2 <= 0) continue;
          const wgt =
            mask(nx / s, ny / s) *
            Math.pow(1 - Math.sqrt(r2) / s, TRAIL.falloff) *
            TRAIL.gain;
          if (wgt <= 0) continue;
          const p = TRAIL.k * TRAIL.strength * wgt * f * frames * w,
            o = 4 * (x + G * y);
          // Картинка тянется вслед за курсором по обеим осям.
          data[o] -= p * dx;
          data[o + 1] -= p * dy;
          data[o + 2] = Math.min(1, data[o + 2] + p);
        }
    }
    return {
      G,
      data,
      changed,
      get on() {
        return on;
      },
      reset() {
        prev = null;
      },
      // ptr — {x, y} в 0..2 или null; near — рамка портрета с запасом, в 0..2.
      update(dt, ptr, near) {
        changed.x0 = changed.y0 = G;
        changed.x1 = changed.y1 = -1;
        const frames = dt * 60;
        if (frames <= 0) return false;
        if (ptr && !prev) prev = { ...ptr };
        const vx = ptr && prev ? (ptr.x - prev.x) / frames : 0,
          vy = ptr && prev ? (ptr.y - prev.y) / frames : 0;
        if (ptr) prev = { ...ptr };
        const moving =
          (vx !== 0 || vy !== 0) &&
          ptr &&
          ptr.x > near.x0 &&
          ptr.x < near.x1 &&
          ptr.y > near.y0 &&
          ptr.y < near.y1;
        if (!moving && x0 > x1) return false;
        const k = Math.pow(TRAIL.decay, frames);
        let maxB = 0;
        for (let y = y0; y <= y1; y++)
          for (let o = 4 * (x0 + G * y), e = 4 * (x1 + G * y); o <= e; o += 4) {
            const a = (data[o] *= k),
              b = (data[o + 1] *= k),
              c = (data[o + 2] *= k);
            const m = Math.max(Math.abs(a), Math.abs(b), c);
            if (m > maxB) maxB = m;
          }
        if (moving) {
          const n = Math.round(1 / TRAIL.scale);
          for (let i = 1; i <= n; i++)
            stamp(
              ptr.x - vx * frames * (1 - i / n),
              ptr.y - vy * frames * (1 - i / n),
              vx,
              vy,
              frames,
              1 / (TRAIL.scale * n),
            );
        } else if (maxB < 0.001) {
          for (let y = y0; y <= y1; y++)
            data.fill(0, 4 * (x0 + G * y), 4 * (x1 + G * y + 1));
          Object.assign(changed, { x0, x1, y0, y1 });
          x0 = y0 = G;
          x1 = y1 = -1;
          on = false;
          return true;
        }
        on = x0 <= x1;
        Object.assign(changed, { x0, x1, y0, y1 });
        return true;
      },
    };
  }

  // Пятна ореола: два слоя value noise по сетке ячеек, плывут в разные стороны.
  const GLSL_SHIM = `
  float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), u.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), u.x), u.y); }
  float shim(vec2 c, float t) { return smoothstep(0.32, 0.82, 0.65 * vn(c * 0.045 + t * vec2(0.11, 0.07)) + 0.35 * vn(c * 0.12 - t * vec2(0.06, 0.13))); }`;
  const VS_POINTS = `#version 300 es
  precision highp float;
  in vec2 aCell; in float aD; in vec3 aN; in vec2 aLE; in vec4 aR; in float aPart;
  uniform vec2 uRes, uCell, uCenter, uSlot; uniform float uDpr, uPad, uCols, uRows, uN;
  uniform vec4 uRot; uniform float uFocal, uDepthPx, uBreath; uniform vec3 uLight;
  uniform float uScatter, uH, uPW, uT, uKind, uHalo, uClock;
  out vec2 vGlyph; out float vAlpha; out float vShim;
  float eo(float t) { return 1.0 - pow(1.0 - t, 3.0); }
  ${GLSL_SHIM}
  void main() {
    vShim = shim(aCell, uClock);
    float lvl = aLE.x, e = aLE.y;
    if (uKind > 0.5) {
      bool full = uKind < 1.5;
      float lt = uT - aCell.y * ((full ? 480.0 : 120.0) / uRows);
      vec2 s1 = full ? vec2(300.0, 400.0) : vec2(0.0, 200.0), s2 = full ? vec2(600.0, 500.0) : vec2(100.0, 200.0);
      vec2 s3 = full ? vec2(1000.0, 300.0) : vec2(200.0, 200.0), sh = full ? vec2(1300.0, 200.0) : vec2(200.0, 200.0);
      float p1 = clamp((lt - s1.x) / s1.y, 0.0, 1.0), p2 = eo(clamp((lt - s2.x) / s2.y, 0.0, 1.0));
      float p3 = clamp((lt - s3.x) / s3.y, 0.0, 1.0), ph = clamp((lt - sh.x) / sh.y, 0.0, 1.0);
      if (p1 <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
      float sil = min(lvl, 1.0 + (lvl > 3.0 ? 2.0 : lvl > 1.0 ? 1.0 : 0.0));
      float o = floor(sil + (lvl - sil) * p2 + 0.5);
      if (lvl >= uN - 3.0 && ph < 1.0) o = min(o, uN - 4.0);
      lvl = o; e = p3 >= 1.0 ? e : 0.0;
    }
    float ca = uRot.x, sa = uRot.y, cb = uRot.z, sb = uRot.w;
    vec3 P = vec3((aCell.x + 0.5 - uCols * 0.5) * uCell.x, (aCell.y + 0.5 - uRows * 0.5) * uCell.y, (aD - 0.5) * uDepthPx);
    float x1 = P.x * ca + P.z * sa, z1 = -P.x * sa + P.z * ca;
    float y2 = P.y * cb - z1 * sb, z2 = P.y * sb + z1 * cb;
    float s = uFocal / (uFocal - z2) * uBreath;
    vec2 sp = uCenter + vec2(x1, y2) * s;
    float nx = aN.x * ca + aN.z * sa, nz0 = -aN.x * sa + aN.z * ca;
    vec3 n = vec3(nx, aN.y * cb - nz0 * sb, aN.y * sb + nz0 * cb);
    float lam = max(0.0, dot(n, uLight));
    lvl = clamp(floor(lvl * (0.45 + 0.75 * lam) + 0.5), 1.0, uN - 1.0);
    float ry = aCell.y / uRows;
    float alpha = ry < 0.04 ? ry / 0.04 : ry > 0.85 ? (1.0 - ry) / 0.15 : 1.0;
    float ci = -1.0;
    if (uScatter > 0.0) {
      float q = uScatter, baseA = (1.0 - q) * (1.0 - q);
      float pa = aPart > 0.5 ? clamp((q - aR.y * 0.35) * 3.0, 0.0, 1.0) * (1.0 - q) : 0.0;
      if (pa > 0.01) { sp.x += (aR.z - 0.5) * 0.25 * q * uPW; sp.y -= q * (0.35 + aR.x * 0.9) * uH; alpha = max(alpha * baseA, pa); if (aR.w < 0.12) ci = 7.0; }
      else { alpha *= baseA; sp.y -= q * uH * 0.12; }
    }
    if (ci < 0.0) ci = min(5.0, floor(lvl * 6.0 / uN));
    vGlyph = vec2(e > 0.5 ? uN - 1.0 + e - 1.0 : lvl - 1.0, ci);
    vAlpha = alpha;
    vec2 c = (sp - uCell * 0.5) * uDpr - uPad + uSlot * 0.5;
    gl_Position = vec4(c.x / uRes.x * 2.0 - 1.0, 1.0 - c.y / uRes.y * 2.0, 0.0, 1.0);
    gl_PointSize = max(uSlot.x, uSlot.y);
    // Проход ореола: только яркие глифы, точка крупнее.
    if (uHalo > 0.0) { if (lvl < uN * 0.55 && ci < 6.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; } else gl_PointSize *= uHalo; }
  }`;
  // Ореол (glow): мягкий диск под глифом, аддитивно. Сила зависит от яркости глифа.
  // Сила ореола неравномерна: пятна (vShim) медленно плывут по фигуре, glow «переливается» (план 2f).
  const FS_HALO = `#version 300 es
  precision highp float;
  in vec2 vGlyph; in float vAlpha; in float vShim;
  uniform float uN, uHaloK; uniform vec3 uHaloA, uHaloR;
  out vec4 o;
  void main() {
    vec2 d = gl_PointCoord * 2.0 - 1.0; float r2 = dot(d, d);
    if (r2 > 1.0) discard;
    float a = (1.0 - r2); a = a * a * uHaloK * vAlpha * clamp(vGlyph.x / uN, 0.0, 1.0) * (0.3 + 1.1 * vShim);
    vec3 c = vGlyph.y > 5.5 ? uHaloR : uHaloA;
    o = vec4(c * a, a);
  }`;
  const HALO = { scale: 2.2, k: 0.055 };
  const FS_POINTS = `#version 300 es
  precision highp float;
  in vec2 vGlyph; in float vAlpha;
  uniform sampler2D uAtlas; uniform vec2 uSlot, uAtlasSize;
  out vec4 o;
  void main() {
    float S = max(uSlot.x, uSlot.y);
    vec2 l = gl_PointCoord * S - (S - uSlot) * 0.5;
    if (l.x < 0.0 || l.y < 0.0 || l.x > uSlot.x || l.y > uSlot.y) discard;
    o = texture(uAtlas, (vGlyph * uSlot + l) / uAtlasSize) * vAlpha;
  }`;
  const VS_QUAD = `#version 300 es
  in vec2 aPos; void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;
  // Композит как у 6g: поле размыто 9 отсчётами, картинка читается со сдвигом, цвет по скорости прибавляется к видимому цвету.
  const FS_COMPOSITE = `#version 300 es
  precision highp float;
  uniform sampler2D uAvatar, uTrail; uniform vec2 uViewport; uniform float uOn, uBlur, uWarp;
  uniform vec3 uLow, uMid, uHigh; uniform vec2 uGlow; uniform float uBloomPow;
  out vec4 o;
  vec4 field(vec2 uv) {
    float r = uBlur;
    return (texture(uTrail, uv + vec2(-r, -r)) + texture(uTrail, uv + vec2(r, -r)) + texture(uTrail, uv + vec2(-r, r)) + texture(uTrail, uv + vec2(r, r))
      + 2.0 * (texture(uTrail, uv + vec2(0.0, -r)) + texture(uTrail, uv + vec2(-r, 0.0)) + texture(uTrail, uv + vec2(r, 0.0)) + texture(uTrail, uv + vec2(0.0, r)))
      + 4.0 * texture(uTrail, uv)) / 16.0;
  }
  vec3 trailColor(float b) {
    float sp = clamp(b, 0.0, 1.0);
    vec3 ramp = mix(mix(uLow, uMid, smoothstep(0.0, 0.5, sp)), uHigh, smoothstep(0.5, 1.0, sp));
    float glow = clamp(pow(uGlow.y / max(1.0 - sp, 0.001), uBloomPow), 0.0, 4.0);
    return ramp * sp * (1.0 + glow) * uGlow.x;
  }
  vec4 avatarAt(vec2 at) { if (at.x < 0.0 || at.y < 0.0 || at.x > 1.0 || at.y > 1.0) return vec4(0.0); return texture(uAvatar, at); }
  void main() {
    vec2 uv = gl_FragCoord.xy / uViewport;
    bool on = uOn > 0.5;
    vec4 f = on ? field(uv) : vec4(0.0);
    vec4 a = avatarAt(uv + f.rg * uWarp);
    if (a.a < 0.002) discard;
    vec3 rgb = a.rgb / a.a;
    if (on) {
      // Глифы почти белые, и простое сложение упирается в белый. Под следом глиф сначала темнеет
      // до тона фигуры 6g (~0,25 яркости), потом прибавляется их цвет: выходит тот же лососево-красный.
      float t = smoothstep(0.0, 0.12, f.b);
      rgb = mix(rgb, rgb * 0.3, t);
      rgb = clamp(rgb + trailColor(f.b), 0.0, 1.0);
    }
    o = vec4(rgb * a.a, a.a);
  }`;

  function createGL(canvas) {
    const gl = canvas.getContext("webgl2", {
      premultipliedAlpha: true,
      antialias: false,
      alpha: true,
    });
    if (!gl) return null;
    const program = (vs, fs) => {
      const sh = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
          throw new Error(gl.getShaderInfoLog(s));
        return s;
      };
      const p = gl.createProgram();
      gl.attachShader(p, sh(gl.VERTEX_SHADER, vs));
      gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
      // Одинаковые слоты атрибутов у точек и ореола: оба рисуются одним VAO.
      ["aCell", "aD", "aN", "aLE", "aR", "aPart", "aPos"].forEach((nm, i) =>
        gl.bindAttribLocation(p, i, nm),
      );
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS))
        throw new Error(gl.getProgramInfoLog(p));
      const U = {};
      for (
        let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
        i < n;
        i++
      ) {
        const nm = gl.getActiveUniform(p, i).name;
        U[nm] = gl.getUniformLocation(p, nm);
      }
      return { p, U };
    };
    const pts = program(VS_POINTS, FS_POINTS),
      comp = program(VS_QUAD, FS_COMPOSITE),
      halo = program(VS_POINTS, FS_HALO);
    const tex = (filter) => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
    // Точки.
    const vaoP = gl.createVertexArray(),
      bufP = gl.createBuffer();
    gl.bindVertexArray(vaoP);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufP);
    // Ореол рисуется тем же VAO: атрибуты обеих программ на одних и тех же слотах.
    [
      ["aCell", 2, 0],
      ["aD", 1, 2],
      ["aN", 3, 3],
      ["aLE", 2, 6],
      ["aR", 4, 8],
      ["aPart", 1, 12],
    ].forEach(([nm, size, off]) => {
      const loc = gl.getAttribLocation(pts.p, nm);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 52, off * 4);
      const lh = gl.getAttribLocation(halo.p, nm);
      if (lh >= 0 && lh !== loc) throw new Error("ореол: атрибуты не совпали");
    });
    // Квад на весь экран.
    const vaoQ = gl.createVertexArray(),
      bufQ = gl.createBuffer();
    gl.bindVertexArray(vaoQ);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufQ);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );
    const locQ = gl.getAttribLocation(comp.p, "aPos");
    gl.enableVertexAttribArray(locQ);
    gl.vertexAttribPointer(locQ, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    const atlasTex = tex(gl.NEAREST),
      avatarTex = tex(gl.NEAREST),
      trailTex = tex(gl.NEAREST);
    const fbo = gl.createFramebuffer();
    let count = 0,
      G = 0;
    const hex3 = (h) => {
      const n = parseInt(h.slice(1), 16);
      return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
    };
    gl.useProgram(comp.p);
    gl.uniform3f(comp.U.uLow, ...hex3(TRAIL_RAMP[0]));
    gl.uniform3f(comp.U.uMid, ...hex3(TRAIL_RAMP[1]));
    gl.uniform3f(comp.U.uHigh, ...hex3(TRAIL_RAMP[2]));
    gl.uniform2f(comp.U.uGlow, TRAIL.intensity, TRAIL.bloom);
    gl.uniform1f(comp.U.uBloomPow, TRAIL.bloomPow);
    gl.uniform1f(comp.U.uBlur, TRAIL.blur * TRAIL.scale);
    gl.uniform1f(comp.U.uWarp, TRAIL.warp * TRAIL.scale);
    gl.uniform1i(comp.U.uAvatar, 1);
    gl.uniform1i(comp.U.uTrail, 2);
    gl.useProgram(halo.p);
    gl.uniform1f(halo.U.uHaloK, HALO.k);
    gl.uniform3f(halo.U.uHaloA, 0.92, 0.92, 0.95);
    gl.uniform3f(halo.U.uHaloR, 1, 0.3, 0.32);
    return {
      setPoints(v) {
        const a = new Float32Array(v.pts.length * 13);
        v.pts.forEach((i, k) => {
          const x = i % v.cols,
            y = (i / v.cols) | 0;
          a.set(
            [
              x,
              y,
              v.D[i],
              v.NX[i],
              v.NY[i],
              v.NZ[i],
              v.L[i],
              v.E[i],
              hash(i, 12),
              hash(i, 13),
              hash(i, 14),
              hash(i, 15),
              hash(i, 11) < 0.11 ? 1 : 0,
            ],
            k * 13,
          );
        });
        gl.bindBuffer(gl.ARRAY_BUFFER, bufP);
        gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW);
        count = v.pts.length;
      },
      setAtlas(atlas, slotW, slotH, pad) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, atlasTex);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          atlas,
        );
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.useProgram(pts.p);
        gl.uniform1i(pts.U.uAtlas, 0);
        gl.uniform2f(pts.U.uAtlasSize, atlas.width, atlas.height);
        gl.uniform2f(pts.U.uSlot, slotW, slotH);
        gl.uniform1f(pts.U.uPad, pad);
      },
      resize() {
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, avatarTex);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA8,
          canvas.width,
          canvas.height,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          null,
        );
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(
          gl.FRAMEBUFFER,
          gl.COLOR_ATTACHMENT0,
          gl.TEXTURE_2D,
          avatarTex,
          0,
        );
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      },
      setTrail(trail) {
        G = trail.G;
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, trailTex);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA32F,
          G,
          G,
          0,
          gl.RGBA,
          gl.FLOAT,
          trail.data,
        );
      },
      uploadTrail(trail) {
        const { x0, x1, y0, y1 } = trail.changed;
        if (x0 > x1) return;
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, trailTex);
        gl.pixelStorei(gl.UNPACK_ROW_LENGTH, G);
        gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x0);
        gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y0);
        gl.texSubImage2D(
          gl.TEXTURE_2D,
          0,
          x0,
          y0,
          x1 - x0 + 1,
          y1 - y0 + 1,
          gl.RGBA,
          gl.FLOAT,
          trail.data,
        );
        gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
        gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0);
        gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
      },
      draw(u, trailOn) {
        // Проход 1: портрет в текстуру.
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(pts.p);
        const U = pts.U;
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, atlasTex);
        gl.uniform2f(U.uRes, canvas.width, canvas.height);
        gl.uniform1f(U.uDpr, u.dpr);
        gl.uniform2f(U.uCell, u.cw, u.chh);
        gl.uniform2f(U.uCenter, u.cx, u.cy);
        gl.uniform1f(U.uCols, u.cols);
        gl.uniform1f(U.uRows, u.rows);
        gl.uniform1f(U.uN, N);
        gl.uniform4f(U.uRot, u.ca, u.sa, u.cb, u.sb);
        gl.uniform1f(U.uFocal, u.f);
        gl.uniform1f(U.uDepthPx, u.dz);
        gl.uniform1f(U.uBreath, u.breath);
        gl.uniform3f(U.uLight, u.lx, u.ly, u.lz);
        gl.uniform1f(U.uScatter, u.scatter);
        gl.uniform1f(U.uH, u.H);
        gl.uniform1f(U.uPW, u.PW);
        gl.uniform1f(U.uT, u.t);
        gl.uniform1f(U.uKind, u.kind);
        gl.uniform1f(U.uHalo, 0);
        gl.bindVertexArray(vaoP);
        if (count) gl.drawArrays(gl.POINTS, 0, count);
        // Ореол поверх, аддитивно: те же точки, крупнее и мягче (glow, план 2e).
        if (u.halo && count) {
          gl.useProgram(halo.p);
          const H = halo.U;
          for (const [k, v] of Object.entries({
            uRes: [canvas.width, canvas.height],
            uCell: [u.cw, u.chh],
            uCenter: [u.cx, u.cy],
            uSlot: [u.slotW, u.slotH],
          }))
            gl.uniform2f(H[k], v[0], v[1]);
          for (const [k, v] of Object.entries({
            uDpr: u.dpr,
            uPad: u.pad,
            uCols: u.cols,
            uRows: u.rows,
            uN: N,
            uFocal: u.f,
            uDepthPx: u.dz,
            uBreath: u.breath,
            uScatter: u.scatter,
            uH: u.H,
            uPW: u.PW,
            uT: u.t,
            uKind: u.kind,
            uHalo: HALO.scale,
            uClock: performance.now() / 1000,
          }))
            if (H[k]) gl.uniform1f(H[k], v);
          gl.uniform4f(H.uRot, u.ca, u.sa, u.cb, u.sb);
          gl.uniform3f(H.uLight, u.lx, u.ly, u.lz);
          gl.blendFunc(gl.ONE, gl.ONE);
          gl.drawArrays(gl.POINTS, 0, count);
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        }
        // Проход 2: композит со следом на экран.
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.disable(gl.BLEND);
        gl.useProgram(comp.p);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, avatarTex);
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, trailTex);
        gl.uniform2f(comp.U.uViewport, canvas.width, canvas.height);
        gl.uniform1f(comp.U.uOn, trailOn ? 1 : 0);
        gl.bindVertexArray(vaoQ);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindVertexArray(null);
      },
    };
  }

  /* ================= живое ASCII-поле (hero, сплэш, КБТУ, лого) ================= */
  // Сетка символов на весь холст, две медленные волны идут по диагонали и «переливаются». У курсора ярче,
  // редкие красные искры со свечением. mask(px, py) → 0..1 приглушает поле (под портретом). strength — общая яркость.
  function createField(canvas, { strength = 1, mask = null } = {}) {
    const ctx = canvas.getContext("2d");
    let f = null,
      W = 0,
      H = 0,
      dpr = 1;
    function layout(w, h, d) {
      W = w;
      H = h;
      dpr = d;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = `${FIELD.font}px ${MONO()}`;
      const fcw = ctx.measureText("M").width;
      f = {
        cw: fcw,
        cols: Math.ceil(W / fcw),
        rows: Math.ceil(H / FIELD.ch),
        last: -1e9,
        ph: 0,
      };
      const n = f.cols * f.rows;
      f.n0 = new Float32Array(n);
      f.m = new Float32Array(n);
      f.spark = new Float32Array(n);
      for (let y = 0; y < f.rows; y++)
        for (let x = 0; x < f.cols; x++) {
          const i = y * f.cols + x;
          f.n0[i] = noise2(x * 0.06, y * 0.11);
          f.m[i] = (mask ? mask(x * fcw, y * FIELD.ch) : 1) * strength;
          f.spark[i] = hash(x + 11, y + 5) < 0.004 ? 1 + hash(y, x) * 6 : 0;
        }
      f.chs = new Array(f.cols);
      f.tr = new Uint8Array(f.cols);
      f.any = new Uint8Array(10);
    }
    // ptr — {x, y} в пикселях холста или null. force — весь кадр сразу (статичный кадр, первый кадр).
    function draw(t, force, ptr) {
      if (!f) return false;
      if (!force && t - f.last < 1000 / capFps(FIELD.fps)) return false;
      f.last = t;
      const t0 = performance.now(),
        s = t / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Через строку на третью: за кадр перерисовывается треть строк, каждая обновляется 8 раз в секунду. Волны медленные, глазу не заметно.
      const L = force ? 1 : FIELD.interlace,
        ph = force ? 0 : (f.ph = (f.ph + 1) % L);
      if (L === 1) ctx.clearRect(0, 0, W, H);
      ctx.font = `${FIELD.font}px ${MONO()}`;
      ctx.textBaseline = "top";
      const { cols, rows, cw: fcw, n0, m, spark, chs, tr, any } = f,
        G = FIELD.glyphs,
        NG = G.length,
        TIERS = FIELD.tiers.length;
      const r2 = FIELD.radius * FIELD.radius,
        RED = 9,
        NONE = 255;
      for (let y = ph; y < rows; y += L) {
        if (L > 1) ctx.clearRect(0, y * FIELD.ch, W, FIELD.ch);
        any.fill(0);
        for (let x = 0; x < cols; x++) {
          const i = y * cols + x;
          if (
            spark[i] &&
            m[i] > 0.3 &&
            Math.sin(s * 1.3 + spark[i] * 3) > 0.55
          ) {
            chs[x] = G[NG - 1 - ((spark[i] | 0) % 3)];
            tr[x] = RED;
            any[RED] = 1;
            continue;
          }
          let v =
            0.5 +
            0.33 * Math.sin(x * 0.11 + y * 0.07 - s * 0.55 + n0[i] * 7) +
            0.22 * Math.sin(x * 0.035 - y * 0.12 + s * 0.31);
          v = v * v * m[i] * (0.6 + 0.95 * n0[i]);
          if (ptr) {
            const ddx = x * fcw - ptr.x,
              ddy = y * FIELD.ch - ptr.y,
              d2 = ddx * ddx + ddy * ddy;
            if (d2 < r2) {
              const k = 1 - d2 / r2;
              v += 0.55 * k * k;
            }
          }
          const lvl = Math.min(NG - 1, (v * NG) | 0);
          if (lvl <= 0) {
            tr[x] = NONE;
            continue;
          }
          const k = Math.min(TIERS - 1, (((lvl - 1) * TIERS) / (NG - 1)) | 0);
          chs[x] = G[lvl];
          tr[x] = k;
          any[k] = 1;
        }
        for (let k = 0; k < TIERS; k++) {
          if (!any[k]) continue;
          let line = "";
          for (let x = 0; x < cols; x++) line += tr[x] === k ? chs[x] : " ";
          ctx.fillStyle = FIELD.tiers[k];
          ctx.fillText(line, 0, y * FIELD.ch);
        }
        // Свечение только у красных искр и по одному знаку: размытие строки во всю ширину стоило ~8 мс на кадр.
        if (any[RED]) {
          ctx.fillStyle = "#e84e53";
          ctx.shadowColor = "rgba(232,78,83,0.9)";
          ctx.shadowBlur = 10;
          for (let x = 0; x < cols; x++)
            if (tr[x] === RED) ctx.fillText(chs[x], x * fcw, y * FIELD.ch);
          ctx.shadowBlur = 0;
        }
      }
      perf.field = performance.now() - t0;
      return true;
    }
    return { layout, draw };
  }
  // Поле со своим циклом: рисует, только пока видно и не закрыто следующей секцией. pointerEl — откуда брать курсор.
  function createFieldLayer(
    canvas,
    { strength = 0.6, pointerEl = null, mask = null } = {},
  ) {
    const field = createField(canvas, { strength, mask });
    let raf = 0,
      visible = false,
      ptr = null,
      ready = false;
    const layout = () => {
      const W = canvas.clientWidth,
        H = canvas.clientHeight;
      if (!W || !H) return;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      field.layout(W, H, dpr);
      ready = true;
      field.draw(performance.now(), true, null);
    };
    const frame = (now) => {
      raf = 0;
      if (!visible || document.hidden || !ready) return;
      if (window.PROTO.covered && window.PROTO.covered(canvas)) {
        window.PROTO.sleep(kick);
        return;
      }
      field.draw(reduced() ? 0 : now, reduced(), ptr);
      if (!reduced()) raf = requestAnimationFrame(frame);
    };
    const kick = () => {
      if (!raf && visible) raf = requestAnimationFrame(frame);
    };
    if (pointerEl) {
      pointerEl.addEventListener(
        "pointermove",
        (e) => {
          if (e.pointerType === "touch") return;
          const r = canvas.getBoundingClientRect();
          ptr = { x: e.clientX - r.left, y: e.clientY - r.top };
        },
        { passive: true },
      );
      pointerEl.addEventListener("pointerleave", () => {
        ptr = null;
      });
    }
    new IntersectionObserver(([en]) => {
      visible = en.isIntersecting;
      if (visible) kick();
    }).observe(canvas);
    document.addEventListener("visibilitychange", kick);
    let rt;
    new ResizeObserver(() => {
      clearTimeout(rt);
      rt = setTimeout(layout, 120);
    }).observe(canvas);
    layout();
    return { kick, layout };
  }

  function createHeroScene(hero, starCanvas, glCanvas, box) {
    const sctx = starCanvas.getContext("2d");
    let gl = null;
    try {
      gl = createGL(glCanvas);
    } catch (err) {
      console.warn("WebGL2 портрета не собрался, рисуем статичный кадр", err);
      gl = null;
    }
    const trail = createTrail();
    if (gl) gl.setTrail(trail);
    let v,
      gridName = "",
      cw = 1,
      chh = 1,
      dpr = 1,
      atlas,
      slotW,
      slotH,
      pad;
    let W = 0,
      H = 0,
      PX = 0,
      PY = 0,
      PW = 0,
      PH = 0;
    let running = false,
      last = 0,
      visible = true,
      intro = null,
      onIntro = null,
      onPose = null;
    let scatter = 0;
    let yaw = 0,
      pitch = 0,
      tYaw = 0,
      tPitch = 0,
      hasPointer = false,
      mx = 0,
      my = 0,
      ptr = null,
      drag = null;

    function buildAtlas() {
      const gw = Math.ceil(cw * dpr),
        gh = Math.ceil(chh * dpr);
      pad = Math.ceil(GLOW * dpr) + 2;
      slotW = gw + 2 * pad;
      slotH = gh + 2 * pad;
      const colors = [...GREYS, ...TRAIL_RAMP];
      atlas = document.createElement("canvas");
      atlas.width = slotW * GLYPHS.length;
      atlas.height = slotH * colors.length;
      const a = atlas.getContext("2d");
      a.font = `${Math.max(4, Math.round(gh * 0.92))}px ${MONO()}`;
      a.textAlign = "center";
      a.textBaseline = "middle";
      colors.forEach((c, ci) => {
        a.fillStyle = c;
        a.shadowColor = rgba(c, 0.55);
        a.shadowBlur = GLOW * dpr;
        for (let gi = 0; gi < GLYPHS.length; gi++)
          a.fillText(
            GLYPHS[gi],
            gi * slotW + slotW / 2,
            ci * slotH + slotH / 2,
          );
      });
    }
    function layout() {
      const hr = hero.getBoundingClientRect(),
        br = box.getBoundingClientRect();
      W = hero.clientWidth;
      H = hero.clientHeight;
      PX = br.left - hr.left;
      PY = br.top - hr.top;
      PW = br.width || 300;
      const want = PW < 480 ? "A100" : "A130";
      if (want !== gridName) {
        gridName = want;
        v = DATA[want];
        if (gl) gl.setPoints(v);
      }
      cw = PW / v.cols;
      chh = (cw * v.cellH) / v.cellW;
      PH = chh * v.rows;
      dpr = Math.min(devicePixelRatio || 1, 2);
      for (const c of [starCanvas, glCanvas]) {
        c.width = Math.round(W * dpr);
        c.height = Math.round(H * dpr);
      }
      layoutField();
      buildAtlas();
      if (gl) {
        gl.setAtlas(atlas, slotW, slotH, pad);
        gl.resize();
      }
      trail.reset();
    }
    // Живое поле (createField): под портретом приглушено эллипсом по рамке с мягким краем.
    const field = createField(starCanvas, {
      mask: (px, py) => {
        const dx = (px - (PX + PW / 2)) / (PW * 0.52),
          dy = (py - (PY + PH / 2)) / (PH * 0.56);
        return 0.12 + 0.88 * clamp01((Math.hypot(dx, dy) - 0.75) / 0.45);
      },
    });
    function layoutField() {
      field.layout(W, H, dpr);
    }
    const drawField = (t, force) =>
      field.draw(t, force, hasPointer ? { x: mx, y: my } : null);
    // Без WebGL2: один статичный кадр анфас на Canvas2D, без следа.
    function drawFallback() {
      const t0 = performance.now();
      sctx.setTransform(1, 0, 0, 1, 0, 0);
      const { cols, rows, L, E } = v;
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
          const i = y * cols + x,
            lvl = L[i];
          if (!lvl) continue;
          const e = E[i],
            ci = Math.min(5, ((lvl * 6) / N) | 0),
            g = e ? EDGE[e] : RAMP[lvl];
          sctx.drawImage(
            atlas,
            GI.get(g) * slotW,
            ci * slotH,
            slotW,
            slotH,
            (PX + x * cw) * dpr - pad,
            (PY + y * chh) * dpr - pad,
            slotW,
            slotH,
          );
        }
      perf.portrait = performance.now() - t0;
    }
    function draw(now, dt) {
      const t0 = performance.now();
      const still = reduced();
      const t = still ? 0 : now;
      drawField(t, !gl || still);
      if (!gl) {
        drawFallback();
        return;
      }
      const tNow = intro ? now - intro.start : 0;
      const sway = still
        ? 0
        : VOL.swayYaw * Math.sin((t / VOL.swayPeriod) * 6.283);
      const swayP = still
        ? 0
        : 1.2 * Math.sin((t / (VOL.swayPeriod * 1.3)) * 6.283);
      const a = (yaw + sway) * DEG,
        b = (pitch + swayP) * DEG;
      let lx,
        ly,
        lz = 0.7;
      if (hasPointer) {
        lx = (mx - (PX + PW / 2)) / PW;
        ly = (my - (PY + PH / 2)) / PH;
      } else {
        lx = 0.45 * Math.sin(t / 5000);
        ly = -0.25;
      }
      const ln = 1 / Math.hypot(lx, ly, lz);
      // Поле следа: штамп только рядом с портретом (рамка плюс 10 % экрана), как у 6g.
      let trailOn = false;
      if (!still && scatter === 0) {
        const near = {
          x0: (PX / W - TRAIL.near / 2) * 2,
          x1: ((PX + PW) / W + TRAIL.near / 2) * 2,
          y0: (PY / H - TRAIL.near / 2) * 2,
          y1: ((PY + PH) / H + TRAIL.near / 2) * 2,
        };
        if (!window.__freezeTrail && trail.update(dt / 1000, ptr, near))
          gl.uploadTrail(trail);
        trailOn = trail.on;
      }
      gl.draw(
        {
          dpr,
          cw,
          chh,
          cx: PX + PW / 2,
          cy: PY + PH / 2,
          cols: v.cols,
          rows: v.rows,
          ca: Math.cos(a),
          sa: Math.sin(a),
          cb: Math.cos(b),
          sb: Math.sin(b),
          f: VOL.focal * PW,
          dz: VOL.depth * PW,
          breath:
            1 +
            (still ? 0 : VOL.breath * Math.sin((t / VOL.breathPeriod) * 6.283)),
          lx: lx * ln,
          ly: ly * ln,
          lz: lz * ln,
          scatter,
          H,
          PW,
          t: tNow,
          kind: intro ? (intro.kind === "full" ? 1 : 2) : 0,
          slotW,
          slotH,
          pad,
          halo: !still,
        },
        trailOn,
      );
      if (intro)
        onIntro &&
          onIntro(clamp01(tNow / (intro.kind === "full" ? 1600 : 400)));
      if (intro && tNow > (intro.kind === "full" ? 1500 + 480 : 400 + 120)) {
        const done = intro.onDone;
        intro = null;
        onIntro && onIntro(1);
        done && done();
      }
      perf.portrait = performance.now() - t0;
    }
    function frame(now) {
      running = false;
      if (!visible || document.hidden || !v) {
        last = 0;
        return;
      }
      // Первый экран закреплён на время перехода и потом лежит под «Обо мне»: под закрытой секцией не рисуем.
      if (window.PROTO.covered && window.PROTO.covered(hero)) {
        last = 0;
        window.PROTO.sleep(kick);
        return;
      }
      const dt = last ? Math.min(64, now - last) : 16.667;
      last = now;
      // Затухание к целевой позе, λ = 3/с, как камера 6g. Не зависит от частоты кадров.
      const k = 1 - Math.exp((-VOL.lambda * dt) / 1000);
      yaw += (tYaw - yaw) * k;
      pitch += (tPitch - pitch) * k;
      draw(now, dt);
      onPose && onPose(yaw, mx, my, hasPointer);
      if ((!reduced() && gl) || intro) {
        running = true;
        requestAnimationFrame(frame);
      } else last = 0;
    }
    function kick() {
      if (!running) {
        running = true;
        requestAnimationFrame(frame);
      }
    }
    const local = (e) => {
      const r = hero.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const onMove = (e) => {
      if (reduced() || !v) return;
      const p = local(e);
      mx = p.x;
      my = p.y;
      ptr = { x: clamp01(p.x / W) * 2, y: clamp01(p.y / H) * 2 };
      if (e.pointerType === "touch") {
        if (drag)
          tYaw = Math.max(
            -VOL.yaw,
            Math.min(VOL.yaw, drag.yaw + ((p.x - drag.x) / PW) * 40),
          );
      } else {
        hasPointer = true;
        tYaw =
          Math.max(-1, Math.min(1, (p.x - (PX + PW / 2)) / (W / 2))) * VOL.yaw;
        tPitch =
          -Math.max(-1, Math.min(1, (p.y - (PY + PH / 2)) / (H / 2))) *
          VOL.pitch;
      }
      kick();
    };
    hero.addEventListener("pointermove", onMove, { passive: true });
    hero.addEventListener(
      "pointerdown",
      (e) => {
        if (e.pointerType === "touch") {
          const p = local(e);
          drag = { x: p.x, yaw: tYaw };
        }
        onMove(e);
      },
      { passive: true },
    );
    const leave = () => {
      ptr = null;
      trail.reset();
      drag = null;
      hasPointer = false;
      tYaw = 0;
      tPitch = 0;
    };
    hero.addEventListener("pointerleave", leave);
    hero.addEventListener("pointercancel", leave);
    hero.addEventListener("pointerup", (e) => {
      if (e.pointerType !== "mouse") {
        ptr = null;
        trail.reset();
        drag = null;
      }
    });
    new IntersectionObserver(([en]) => {
      visible = en.isIntersecting;
      if (visible) kick();
    }).observe(hero);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) kick();
    });
    mqReduce.addEventListener("change", () => {
      yaw = pitch = tYaw = tPitch = 0;
      kick();
    });
    let rt;
    new ResizeObserver(() => {
      clearTimeout(rt);
      rt = setTimeout(() => {
        layout();
        kick();
      }, 120);
    }).observe(hero);
    layout();
    return {
      get filled() {
        return v.filled;
      },
      get webgl() {
        return !!gl;
      },
      get trailMax() {
        let m = 0;
        for (let i = 2; i < trail.data.length; i += 4)
          m = Math.max(m, trail.data[i]);
        return m;
      },
      holdIntro(kind) {
        if (!reduced() && gl) {
          intro = { start: 1e12, kind };
          kick();
        }
      },
      playIntro(kind, onDone) {
        if (reduced() || !gl) {
          intro = null;
          kick();
          onIntro && onIntro(1);
          onDone && onDone();
          return;
        }
        intro = { start: performance.now(), kind, onDone };
        kick();
      },
      finishIntro() {
        if (intro) {
          intro.start = -1e9;
          kick();
        }
      },
      setScatter(q) {
        q = reduced() ? 0 : Math.round(q * 200) / 200;
        if (q !== scatter) {
          scatter = q;
          kick();
        }
      },
      set onIntro(fn) {
        onIntro = fn;
      },
      set onPose(fn) {
        onPose = fn;
      },
    };
  }

  /* ================= первый экран ================= */
  function initHero() {
    const hero = document.querySelector(".hero");
    const box = document.querySelector(".portrait-box");
    const portrait = createHeroScene(
      hero,
      hero.querySelector(".hero-canvas"),
      hero.querySelector(".hero-gl"),
      box,
    );
    window.__hero = portrait;
    // Сборка портрета (07, 3.a): полная один раз за сессию, дальше короткая. Портрет ждёт под сплэшем
    // и начинает собираться, когда кромка сплэша пошла вверх (2f: лоадер в слоте портрета заменён сплэшем).
    const kind = root.dataset.intro === "short" ? "short" : "full";
    portrait.holdIntro(kind);
    window.PROTO.splash.exiting.then(() => portrait.playIntro(kind));

    // Уход со сцены: по scrollY, а не по рамке hero. Во время перехода hero стоит на месте (закреплённый кадр),
    // а портрет рассыпается, пока поднимается кромка.
    onScroll.add(() => {
      portrait.setScatter(clamp01(scrollY / (innerHeight * 0.45)));
    });

    // Часы Алматы: настоящее время, обновление раз в секунду.
    const clock = document.querySelector(".clock");
    if (clock) {
      const tf = new Intl.DateTimeFormat(LANG, {
        timeZone: "Asia/Almaty",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      });
      const tick = () => {
        clock.textContent = tf.format(new Date());
      };
      tick();
      setInterval(tick, 1000);
    }
  }

  /* ================= навигация ================= */
  function initNav() {
    const header = document.querySelector(".site-header");
    // Фон шапки по скроллу: первый экран закреплён на время перехода (blocks.js), поэтому IntersectionObserver тут врёт.
    // С закреплением hero уходит, когда кромка дошла до верха (40 % экрана), без него — когда низ hero под шапкой.
    const hero = document.querySelector(".hero");
    const solid = () => {
      // tears-on ставит blocks.js, только если переходы реально включены (не forced colors, не сбой раскладки).
      const pinned =
        !matchMedia("(pointer: coarse)").matches &&
        root.classList.contains("tears-on");
      const edge = pinned ? innerHeight * 0.4 : hero.offsetHeight - 64;
      header.toggleAttribute("data-solid", scrollY > edge);
    };
    onScroll.add(solid);
    solid();
    const links = [...document.querySelectorAll("a[data-sec]")];
    const io = new IntersectionObserver(
      (ens) => {
        for (const en of ens)
          if (en.isIntersecting)
            for (const a of links)
              a.dataset.sec === en.target.id
                ? a.setAttribute("aria-current", "location")
                : a.removeAttribute("aria-current");
      },
      { rootMargin: "-40% 0px -55% 0px" },
    );
    [
      "about",
      "education",
      "courses",
      "life",
      "projects",
      "plans",
      "contacts",
    ].forEach((id) => io.observe(document.getElementById(id)));

    // Мобильное меню на <dialog> (08, раздел 4).
    const btn = document.querySelector("button.menu-btn"),
      sheet = document.getElementById("menu-sheet");
    // Меню (2g): на весь экран. Открывается рваной кромкой снизу вверх за 450 мс, закрывается назад за 300 мс.
    // Фокус и Esc — нативные у <dialog>; Esc тоже закрывает с анимацией.
    const edge = sheet.querySelector(".sheet-edge");
    let anim = null,
      closing = null;
    let openGen = 0;
    const open = () => {
      if (sheet.open) return;
      openGen++;
      anim = null;
      closing = null;
      sheet.showModal();
      btn.setAttribute("aria-expanded", "true");
      if (reduced()) return;
      sheet.setAttribute("data-anim", "");
      sheet.style.clipPath = "inset(100% 0 0 0)";
      anim = tearWipe(sheet, edge, {
        dur: 450,
        show: true,
        amp: 0.09,
        alive: () => sheet.open,
      }).then(() => {
        anim = null;
      });
    };
    const close = () => {
      if (!sheet.open) return Promise.resolve();
      if (reduced()) {
        sheet.close();
        return Promise.resolve();
      }
      // Повторный клик во время закрытия ждёт ту же анимацию.
      // Закрыли иначе (второй Esc) — alive() даёт false, цепочка останавливается и не закроет меню, открытое заново.
      const gen = openGen;
      return (
        closing ||
        (closing = (anim || Promise.resolve())
          .then(() =>
            tearWipe(sheet, edge, {
              dur: 300,
              show: true,
              reverse: true,
              amp: 0.09,
              alive: () => sheet.open && gen === openGen,
            }),
          )
          .then(() => {
            sheet.close();
            closing = null;
          }))
      );
    };
    btn.addEventListener("click", open);
    sheet
      .querySelector(".sheet-close")
      .addEventListener("click", () => close());
    sheet.addEventListener("cancel", (e) => {
      e.preventDefault();
      close();
    });
    sheet.addEventListener("close", () => {
      btn.setAttribute("aria-expanded", "false");
      sheet.style.clipPath = "";
      sheet.removeAttribute("data-anim");
      anim = null;
      closing = null;
    });
    sheet.addEventListener("click", (e) => {
      const a = e.target.closest('a[href^="#"]');
      if (!a) return;
      e.preventDefault();
      if (closing) return; // второй тап во время закрытия не делает второй переход
      const target = document.querySelector(a.getAttribute("href"));
      close().then(() => {
        const h = target.querySelector("h1, h2") || target;
        h.setAttribute("tabindex", "-1");
        h.focus({ preventScroll: true });
        (window.PROTO.jump || ((el) => el.scrollIntoView()))(target);
        history.replaceState(null, "", a.getAttribute("href"));
      });
    });
    new IntersectionObserver(([en]) => {
      en.isIntersecting
        ? btn.setAttribute("data-hidden", "")
        : btn.removeAttribute("data-hidden");
    }).observe(document.querySelector(".site-footer"));

    // Скопировать почту.
    const toast = document.querySelector(".toast");
    let tt;
    const say = (m) => {
      toast.textContent = m;
      clearTimeout(tt);
      tt = setTimeout(() => {
        toast.textContent = "";
      }, 3000);
    };
    const copyBtn = document.getElementById("copy-email"),
      copyLabel = copyBtn.textContent;
    let ct;
    copyBtn.addEventListener("click", async () => {
      const email = document.getElementById("email");
      try {
        // Адрес берём из ссылки, а не из текста: во время перебора букв текст ещё не настоящий.
        await navigator.clipboard.writeText(
          email.getAttribute("href").replace(/^mailto:/, ""),
        );
        say(T.copied);
        // Кнопка сама подтверждает 1,5 с, тост дублирует для скринридера.
        copyBtn.textContent = T.copiedBtn;
        copyBtn.dataset.done = "";
        clearTimeout(ct);
        ct = setTimeout(() => {
          copyBtn.textContent = copyLabel;
          delete copyBtn.dataset.done;
        }, 1500);
      } catch {
        const r = document.createRange();
        r.selectNodeContents(email);
        const s = getSelection();
        s.removeAllRanges();
        s.addRange(r);
        say(T.copyFail);
      }
    });
  }

  /* ================= смена языка: рваный лист (07, 3.f; 2f) ================= */
  // Тёмный лист с рваной кромкой поднимается снизу (520 мс, кривая (1 − e^(−k·n)) / (1 − e^(−n))), потом переход.
  // На новой странице его продолжает короткий сплэш, он и уходит кромкой вверх — одна анимация без белого провала (п. 15 отзыва на 2e).
  // Шум ячеек считается один раз на размер экрана: в 2e он считался на каждом кадре, и кадр стоил больше 16 мс.
  function initCurtain() {
    const cv = document.querySelector(".curtain"),
      ctx = cv.getContext("2d");
    let busy = false,
      cache = null;
    const expo = (k, ms) => {
      const n = ms / 500;
      return (1 - Math.exp(-k * n)) / (1 - Math.exp(-n));
    };
    const close = () =>
      new Promise((res) => {
        const dpr = Math.min(devicePixelRatio || 1, 2),
          W = innerWidth,
          H = innerHeight,
          CW = 12,
          CH = 18;
        const cols = Math.ceil(W / CW),
          rows = Math.ceil(H / CH),
          amp = 0.12;
        if (!cache || cache.cols !== cols || cache.rows !== rows) {
          const nz = new Float32Array(cols * rows);
          for (let y = 0; y < rows; y++)
            for (let x = 0; x < cols; x++)
              nz[y * cols + x] = amp * 2 * (noise2(x * 0.09, y * 0.14) - 0.5);
          cache = { cols, rows, nz };
        }
        const nz = cache.nz;
        cv.width = W * dpr;
        cv.height = H * dpr;
        cv.hidden = false;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.font = `500 13px ${MONO()}`;
        ctx.textBaseline = "top";
        const dur = 520,
          s0 = performance.now();
        const f = (now) => {
          const k = clamp01((now - s0) / dur),
            p = expo(k, dur),
            e = -amp + (1 + 2 * amp) * p;
          ctx.clearRect(0, 0, W, H);
          for (let y = 0; y < rows; y++) {
            const fy = 1 - ((y + 0.5) * CH) / H;
            if (fy > e + amp) continue;
            for (let x = 0; x < cols; x++) {
              const th = e + nz[y * cols + x];
              if (fy >= th) continue;
              ctx.fillStyle = "#0b0b0c";
              ctx.fillRect(x * CW, y * CH, CW, CH);
              if (fy > th - 0.025) {
                ctx.fillStyle = hash(x, y) < 0.3 ? "#e84e53" : "#ededed";
                ctx.fillText(
                  "#%@&$"[(hash(y, x) * 5) | 0],
                  x * CW + 2,
                  y * CH + 2,
                );
              }
            }
          }
          if (k < 1) requestAnimationFrame(f);
          else res();
        };
        requestAnimationFrame(f);
      });
    // Назад из кэша страниц: шторка ещё закрыта, busy = true. Открываем страницу заново.
    addEventListener("pageshow", (e) => {
      if (e.persisted) {
        cv.hidden = true;
        busy = false;
      }
    });
    for (const a of document.querySelectorAll("a[data-switch]")) {
      a.addEventListener("click", (e) => {
        if (reduced()) return; // без анимации — обычный переход
        e.preventDefault();
        if (busy) return;
        busy = true;
        const dlg = document.getElementById("menu-sheet");
        if (dlg && dlg.open) dlg.close();
        close().then(() => {
          try {
            sessionStorage.setItem("lang-switch", a.dataset.switch);
          } catch (err) {
            /* без sessionStorage просто короткий сплэш не включится */
          }
          location.href = `${a.getAttribute("href")}${location.hash}`;
        });
      });
    }
  }

  /* ================= снег (2g, п. 14 отзыва на 2f) ================= */
  // Свой ASCII-снег. Глифы · . + * по глубине d = rand^1.6: дальние мельче, тусклее и медленнее, 3 % ближних красные.
  // Ветер — сумма двух медленных синусов, скролл даёт параллакс. На тёмной секции глиф светлый, на светлой — тёмный.
  // Выключен по умолчанию, выбор хранится в localStorage (ключ snow). Под reduced motion — один статичный кадр.
  function initSnow() {
    const btns = [...document.querySelectorAll("[data-snow]")];
    if (!btns.length || matchMedia("(forced-colors: active)").matches) return;
    btns.forEach((b) => {
      b.hidden = false;
    });
    const cv = document.createElement("canvas");
    cv.className = "snow";
    cv.setAttribute("aria-hidden", "true");
    cv.hidden = true;
    document.body.append(cv);
    const ctx = cv.getContext("2d");
    const GL = ["·", ".", "+", "*"],
      COL = ["#dfe2ea", "#2a2a2e", "#e84e53"];
    let W = 0,
      H = 0,
      dpr = 1,
      AS = 0,
      atlas = null,
      raf = 0,
      last = 0,
      t = 0,
      fade = 0,
      fadeTarget = 0,
      lastY = scrollY,
      bands = [];
    const flakes = [];
    const read = () => {
      try {
        return localStorage.getItem("snow") === "on";
      } catch (err) {
        return false;
      }
    };
    const save = (v) => {
      try {
        localStorage.setItem("snow", v ? "on" : "off");
      } catch (err) {
        /* без localStorage выбор живёт до перезагрузки */
      }
    };
    const spawn = (f, top) => {
      const d = Math.pow(Math.random(), 1.6);
      return Object.assign(f, {
        d,
        x: Math.random() * W,
        y: top ? -Math.random() * 40 : Math.random() * H,
        g: Math.min(3, Math.floor(d * 4)),
        s: (8 + 8 * d) / 16,
        v: 14 + 46 * d + Math.random() * 6,
        ph: Math.random() * 6.28,
        rate: 0.5 + Math.random() * 0.9,
        amp: 4 + Math.random() * 5 + d * 10,
        a: 0.35 + 0.55 * d,
        red: d > 0.75 && Math.random() < 0.18,
      });
    };
    function layout() {
      // Ширина без полосы прокрутки: холст fixed на 100 % её не включает.
      dpr = Math.min(devicePixelRatio || 1, 2);
      W = root.clientWidth;
      H = root.clientHeight;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      AS = Math.ceil(20 * dpr);
      atlas = document.createElement("canvas");
      atlas.width = AS * GL.length;
      atlas.height = AS * COL.length;
      const a = atlas.getContext("2d");
      a.font = `500 ${Math.round(16 * dpr)}px ${MONO()}`;
      a.textAlign = "center";
      a.textBaseline = "middle";
      COL.forEach((c, ci) => {
        a.fillStyle = c;
        GL.forEach((g, gi) =>
          a.fillText(g, gi * AS + AS / 2, ci * AS + AS / 2),
        );
      });
      const n = Math.min(160, Math.round((W * H) / 9000));
      while (flakes.length < n) flakes.push(spawn({}, false));
      flakes.length = n;
    }
    // Тема под снежинкой: секции в окне, сверху вниз; накрывающая (позже в DOM) важнее.
    // Список секций и их тем один на страницу. Прямоугольники перечитываем только пока страница двигается:
    // скролл и ещё 30 кадров после него, пока доезжает кромка перехода.
    const SECS = [
      ...document.querySelectorAll("main > section, .site-footer"),
    ].map((el) => [el, el.closest("[data-theme]")?.dataset.theme || "dark"]);
    let moving = 0;
    const readBands = () => {
      bands = [];
      for (const [el, th] of SECS) {
        const r = el.getBoundingClientRect();
        if (r.bottom > 0 && r.top < H) bands.push([r.top, r.bottom, th]);
      }
    };
    const themeAt = (y) => {
      for (let i = bands.length - 1; i >= 0; i--)
        if (y >= bands[i][0] && y < bands[i][1]) return bands[i][2];
      return "dark";
    };
    function frame(now) {
      raf = 0;
      if (document.hidden || root.dataset.splash) return;
      const tc = performance.now(),
        still = reduced(),
        dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      t += dt;
      fade = still
        ? fadeTarget
        : fade +
          (fadeTarget - fade) * (1 - Math.exp(-dt / (fadeTarget ? 0.35 : 0.2)));
      if (Math.abs(fade - fadeTarget) < 0.01) fade = fadeTarget;
      const dy = scrollY - lastY;
      lastY = scrollY;
      const wind = 10 * Math.sin(t * 0.07) + 6 * Math.sin(t * 0.19 + 1.7);
      if (dy || !bands.length) moving = 30;
      if (moving > 0) {
        moving--;
        readBands();
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      for (const f of flakes) {
        if (!still) {
          f.ph += dt * f.rate;
          f.y += f.v * dt - dy * (0.1 + 0.25 * f.d);
          f.x += (wind * (0.6 + 0.6 * f.d) + Math.cos(f.ph) * f.amp * 0.6) * dt;
          if (f.y > H + 20) spawn(f, true);
          else if (f.y < -60) f.y = H + 10;
          if (f.x < -30) f.x += W + 60;
          else if (f.x > W + 30) f.x -= W + 60;
        }
        const ci = f.red ? 2 : themeAt(f.y) === "light" ? 1 : 0,
          sz = AS * f.s;
        ctx.globalAlpha = f.a * fade;
        ctx.drawImage(
          atlas,
          f.g * AS,
          ci * AS,
          AS,
          AS,
          f.x * dpr - sz / 2,
          f.y * dpr - sz / 2,
          sz,
          sz,
        );
      }
      ctx.globalAlpha = 1;
      perf.snow = performance.now() - tc;
      if (!fade && !fadeTarget) {
        cv.hidden = true;
        return;
      }
      if (!still || fade !== fadeTarget) raf = requestAnimationFrame(frame);
    }
    const kick = () => {
      if (!raf && (fade || fadeTarget)) {
        last = performance.now();
        lastY = scrollY;
        moving = 30;
        raf = requestAnimationFrame(frame);
      }
    };
    const set = (v) => {
      fadeTarget = v ? 1 : 0;
      save(v);
      btns.forEach((b) => b.setAttribute("aria-pressed", String(v)));
      if (v) {
        if (!W) layout();
        cv.hidden = false;
      }
      kick();
    };
    btns.forEach((b) =>
      b.addEventListener("click", () =>
        set(b.getAttribute("aria-pressed") !== "true"),
      ),
    );
    let rt;
    addEventListener("resize", () => {
      clearTimeout(rt);
      rt = setTimeout(() => {
        if (W) {
          layout();
          kick();
        }
      }, 150);
    });
    document.addEventListener("visibilitychange", kick);
    // Под сплэшем снег ждёт: начинает, когда сплэш ушёл.
    window.PROTO.splash.done.then(kick);
    // Атлас глифов пересобираем, когда загрузился IBM Plex Mono: до этого он нарисован запасным шрифтом.
    fontsReady().then(() => {
      if (W) {
        layout();
        kick();
      }
    });
    if (reduced()) addEventListener("scroll", kick, { passive: true });
    if (read()) set(true);
  }

  /* ================= рваная кромка на весь экран (сплэш, меню) ================= */
  // Сетка 12 × 18 px, порог ячейки = кромка + шум (амплитуда amp). Кромка идёт снизу вверх.
  // show = false: элемент виден выше кромки и уходит вверх (сплэш). show = true: виден ниже кромки и растёт снизу (меню).
  // reverse — та же анимация назад. Над краем видимой части — бахрома из глифов на canvas edge, 30 % красных.
  const wipeNoise = { key: "", nz: null };
  function tearWipe(
    el,
    edge,
    {
      dur = 900,
      show = false,
      reverse = false,
      amp = 0.11,
      alive = () => true,
    } = {},
  ) {
    return new Promise((res) => {
      const W = innerWidth,
        H = innerHeight,
        CW = 12,
        CH = 18,
        cols = Math.ceil(W / CW),
        rows = Math.ceil(H / CH),
        dpr = Math.min(devicePixelRatio || 1, 2);
      const key = `${cols}x${rows}x${amp}`;
      if (wipeNoise.key !== key) {
        const nz = new Float32Array(cols * rows);
        for (let y = 0; y < rows; y++)
          for (let x = 0; x < cols; x++)
            nz[y * cols + x] = amp * 2 * (noise2(x * 0.085, y * 0.13) - 0.5);
        wipeNoise.key = key;
        wipeNoise.nz = nz;
      }
      const nz = wipeNoise.nz,
        ectx = edge && edge.getContext("2d");
      // Буфер холста бахромы переразмечаем, только если окно изменилось.
      if (ectx) {
        if (
          edge.width !== Math.round(W * dpr) ||
          edge.height !== Math.round(H * dpr)
        ) {
          edge.width = Math.round(W * dpr);
          edge.height = Math.round(H * dpr);
        }
        ectx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ectx.font = `500 13px ${MONO()}`;
        ectx.textBaseline = "top";
      }
      const s0 = performance.now(),
        ease = (k) =>
          k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      const f = (now) => {
        if (!alive()) return;
        const k = clamp01((now - s0) / dur),
          p = ease(reverse ? 1 - k : k),
          e = -amp + (1 + 2 * amp) * p;
        let d = "",
          full = -1;
        if (ectx) ectx.clearRect(0, 0, W, H);
        // Строки целиком по видимую сторону кромки сливаем в один прямоугольник; клетки считаем только в полосе кромки.
        const flushFull = (y) => {
          if (full >= 0) {
            d += `M0 ${full * CH}H${W}V${y * CH}H0Z`;
            full = -1;
          }
        };
        for (let y = 0; y < rows; y++) {
          const fy = 1 - ((y + 0.5) * CH) / H,
            out = fy > e + amp || fy < e - amp;
          if (out && fy > e + amp !== show) {
            if (full < 0) full = y;
            continue;
          }
          flushFull(y);
          if (out) continue;
          let run = -1;
          for (let x = 0; x <= cols; x++) {
            const th = x < cols ? e + nz[y * cols + x] : 9,
              vis = x < cols && (show ? fy < th : fy >= th);
            if (vis && run < 0) run = x;
            if (!vis && run >= 0) {
              d += `M${run * CW} ${y * CH}H${x * CW}V${(y + 1) * CH}H${run * CW}Z`;
              run = -1;
            }
            if (ectx && vis && Math.abs(fy - th) < 0.03) {
              ectx.fillStyle = hash(x, y) < 0.3 ? "#e84e53" : "#ededed";
              ectx.fillText(
                "#%@&$8"[(hash(y, x) * 6) | 0],
                x * CW + 2,
                y * CH + 2,
              );
            }
          }
        }
        flushFull(rows);
        el.style.clipPath = d ? `path(evenodd, '${d}')` : "inset(0 0 100% 0)";
        if (k < 1) {
          requestAnimationFrame(f);
          return;
        }
        if (ectx) ectx.clearRect(0, 0, W, H);
        if (show && !reverse) el.style.clipPath = "";
        res();
      };
      requestAnimationFrame(f);
    });
  }

  /* ================= сплэш (2f, п. 16 отзыва на 2e) ================= */
  // Счётчик 000 → 100 и полоса идут по реальным вехам загрузки:
  // шрифты, первый кадр портрета, блоки, прогрев сцен и шейдеров. Полный показ не короче 1,6 с, короткий — 0,6 с.
  // Уход: рваная кромка вверх по сетке 12 × 18, как у переходов, 900 мс. Под reduced motion и без JS сплэша нет.
  function initSplash() {
    const el = document.querySelector(".splash");
    let resolveDone, resolveExit;
    const done = new Promise((r) => {
        resolveDone = r;
      }),
      exiting = new Promise((r) => {
        resolveExit = r;
      });
    const api = { done, exiting, mark() {} };
    if (!el || !root.dataset.splash || reduced()) {
      delete root.dataset.splash;
      resolveExit();
      resolveDone();
      return api;
    }
    const full = root.dataset.splash === "full",
      MIN = full ? 1000 : 400;
    const count = el.querySelector(".splash-count"),
      bar = el.querySelector(".splash-bar");
    const [on, front, off] = bar.querySelectorAll("span");
    const edge = el.querySelector(".splash-edge");
    createFieldLayer(el.querySelector(".splash-field"), { strength: 0.5 });
    // Колесо и клавиши прокрутки не двигают страницу под сплэшем.
    const stop = (e) => {
      if (root.dataset.splash) e.preventDefault();
    };
    const KEYS = new Set([
      " ",
      "PageUp",
      "PageDown",
      "Home",
      "End",
      "ArrowUp",
      "ArrowDown",
    ]);
    const key = (e) => {
      if (root.dataset.splash && KEYS.has(e.key)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    addEventListener("wheel", stop, { passive: false, capture: true });
    addEventListener("touchmove", stop, { passive: false, capture: true });
    addEventListener("keydown", key, { capture: true });
    // Фокус не уходит за сплэш: страница под ним inert, пока не пошла кромка.
    const under = [...document.body.children].filter(
      (n) => n !== el && !n.matches("script"),
    );
    under.forEach((n) => {
      n.inert = true;
    });
    const free = () =>
      under.forEach((n) => {
        n.inert = false;
      });
    const t0 = performance.now();
    let target = 0.04,
      shown = 0,
      last = t0,
      leaving = false,
      finished = false,
      chW = 0;
    api.mark = (p) => {
      target = Math.max(target, p);
    };
    const finish = () => {
      if (finished) return;
      finished = true;
      delete root.dataset.splash;
      el.style.clipPath = "";
      removeEventListener("wheel", stop, { capture: true });
      removeEventListener("touchmove", stop, { capture: true });
      removeEventListener("keydown", key, { capture: true });
      free();
      try {
        sessionStorage.setItem("splash-seen", "1");
      } catch (err) {
        /* без sessionStorage каждый раз полный */
      }
      resolveExit();
      resolveDone();
    };
    const drawBar = (p) => {
      if (!chW) {
        const c = document.createElement("canvas").getContext("2d");
        c.font = getComputedStyle(bar).font;
        chW = c.measureText("0").width || 8;
      }
      const n = Math.max(10, Math.floor(bar.clientWidth / chW) - 1),
        k = Math.round(p * (n - 1));
      on.textContent = "=".repeat(k);
      front.textContent = p < 1 ? ">" : "=";
      off.textContent = "-".repeat(Math.max(0, n - k - 1));
    };
    const exit = () => {
      resolveExit();
      free();
      tearWipe(el, edge, { dur: 900, alive: () => !finished }).then(finish);
    };
    const loop = (now) => {
      if (finished) return;
      // Сторож boot-скрипта снял сплэш раньше — просто заканчиваем.
      if (!root.dataset.splash) {
        finish();
        return;
      }
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const cap = Math.min(target, (now - t0) / MIN);
      shown += (cap - shown) * (1 - Math.exp(-dt / 0.16));
      if (Math.abs(cap - shown) < 0.004) shown = cap;
      if (full) {
        count.textContent = String(Math.round(shown * 100)).padStart(3, "0");
        drawBar(shown);
      }
      if (shown >= 1 && !leaving) {
        leaving = true;
        setTimeout(exit, full ? 400 : 80);
      }
      if (!leaving) requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    return api;
  }

  // Значимый шум для кромки: value noise, 5 октав (как у unbelievablycrap: масштаб 12,2, лакунарность 2,03).
  function vnoise(x, y) {
    const xi = Math.floor(x),
      yi = Math.floor(y),
      xf = x - xi,
      yf = y - yi;
    const u = xf * xf * (3 - 2 * xf),
      v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi),
      b = hash(xi + 1, yi),
      c = hash(xi, yi + 1),
      d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function noise2(x, y) {
    let s = 0,
      amp = 0.5,
      f = 1,
      norm = 0;
    for (let o = 0; o < 5; o++) {
      s += amp * vnoise(x * f + o * 17.3, y * f + o * 9.1);
      norm += amp;
      amp *= 0.5;
      f *= 2.03;
    }
    return s / norm;
  }

  // Общее для blocks.js: портрет и шапка живут здесь, блоки — там.
  window.PROTO = {
    LANG,
    T,
    root,
    reduced,
    mqReduce,
    capFps,
    css,
    clamp01,
    easeOut,
    hash,
    rgba,
    MONO,
    GREYS,
    perf,
    fontsReady,
    onScroll,
    scrollTick,
    noise2,
    VS_POINTS,
    FS_POINTS,
    FS_HALO,
    HALO,
    GLSL_SHIM,
    createField,
    createFieldLayer,
    RAMP,
    GLOW,
    DEG,
    VOL,
    jump: null,
  };

  // The React component provides only the hero DOM. Keep this renderer scoped
  // to that scene: navigation, splash, curtain and snow belong to the legacy
  // page and must not attach global UI to the Next.js application.
  window.PROTO.splash = { exiting: Promise.resolve(), mark() {} };
  fontsReady().then(() => {
    initHero();
    scrollTick(true);
  });
})();
