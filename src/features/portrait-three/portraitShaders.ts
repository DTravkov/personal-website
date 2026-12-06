export const GLSL_SHIM = `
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

export const POINTS_VERTEX_SHADER = `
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

export const POINTS_FRAGMENT_SHADER = `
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

export const HALO_FRAGMENT_SHADER = `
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

export const COMPOSITE_VERTEX_SHADER = `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const COMPOSITE_FRAGMENT_SHADER = `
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
