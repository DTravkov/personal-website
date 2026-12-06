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

export const VERTEX_SHADER = `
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

export const GLYPH_FRAGMENT_SHADER = `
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

export const HALO_FRAGMENT_SHADER = `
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
