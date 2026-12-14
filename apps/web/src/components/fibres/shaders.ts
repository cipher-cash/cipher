// GLSL for the fibre stage. Strand seeds are hashed from gl_InstanceID, so strands need no vertex
// buffers and the bead shader can re-trace any strand exactly.

const COMMON = /* glsl */ `#version 300 es
precision highp float;
precision highp int;

uniform mat4 uVP;
uniform vec2 uRes;      // drawing-buffer pixels
uniform float uDPR;
uniform float uTime;
uniform float uCount;   // strands in this object

// fan (mode 0)
uniform vec3 uOrigin;   // fan origin (world)
uniform vec3 uStemA;    // stem start (world); stem ends at uOrigin
uniform float uStemLen;
uniform float uLen;
uniform float uSpread;
uniform float uGrow;    // revealed fraction of stem + fan
uniform float uWave;
uniform float uCurl;
uniform float uDroop;
uniform float uLayers;  // 1 = hero layering, 0 = brush (split above/below)
uniform float uWallX;   // world x of the particle wall
uniform float uWallJit; // per-strand ragged offset (world)
uniform float uWallFloor;
uniform float uWallSoft;
uniform float uDensity;
uniform float uScale;   // world scale of current-camera objects
uniform float uLens;    // 1: a few strands pass close to the lens

const float PI = 3.14159265;

vec4 hash4(float n) {
  vec4 p = fract(vec4(n) * vec4(0.1031, 0.1030, 0.0973, 0.1099) + vec4(0.37, 0.11, 0.73, 0.53));
  p += dot(p, p.wzxy + 33.33);
  return fract((p.xxyz + p.yzzw) * p.zywx);
}

float fanAngle(vec4 A, vec4 B) {
  float u = A.x * 2.0 - 1.0;
  if (uLayers > 0.5) {
    float a = sign(u) * pow(abs(u), 0.7);
    if (B.w < 0.55) a = (floor((a * 0.5 + 0.5) * 6.999) / 6.0) * 2.0 - 1.0 + (A.y - 0.5) * 0.06;
    return a * uSpread * 0.5;
  }
  float side = A.x < 0.5 ? 1.0 : -1.0;
  return side * (0.05 + abs(u) * uSpread * 0.5);
}

float heading(float sm, float L, vec4 A, vec4 B, float th0) {
  float s0 = L * (0.1 + 0.22 * B.w);
  float q = sm / s0;
  float bend = mix(1.0 - exp(-q), 1.0 - exp(-q * q), B.w);
  float f = sm / L;
  float phi = th0 * bend + th0 * 0.12 * f;
  phi += uCurl * A.w * (1.0 - B.z) * th0 * 0.55 * A.z * f * 2.0;
  float freq = 1.6 + 2.0 * B.z;
  float amp = uWave * (0.5 + A.z);
  phi += amp * sin(f * 6.0 * freq + B.x * 6.2831 - uTime * (0.5 + B.y) * 1.4) * smoothstep(0.0, 0.35, f);
  phi -= uDroop * f * f * (0.6 + 0.8 * A.y);
  return max(phi, -1.62);
}

// Point at arc length s along strand (A, B): straight shared stem, then the integrated fan path.
vec3 fanPoint(float s, vec4 A, vec4 B) {
  if (s < uStemLen) return mix(uStemA, uOrigin, s / max(uStemLen, 1e-5));
  s -= uStemLen;
  float L = uLen * (0.75 + 0.25 * A.w);
  float th0 = fanAngle(A, B);
  float az = (B.y - 0.5) * 1.4 * 0.35;
  vec3 p = uOrigin;
  if (uLens > 0.5 && B.z > 0.965) p.z += 2.2 + 2.0 * A.w; // a few strands pass close to the lens
  float ds = L / 20.0;
  for (int i = 0; i < 20; i++) {
    float si = float(i) * ds;
    if (si >= s) break;
    float h = min(ds, s - si);
    float phi = heading(si + h * 0.5, L, A, B, th0);
    p += vec3(-cos(phi) * cos(az), sin(phi), cos(phi) * sin(az)) * h;
  }
  return p;
}

float fanTotal(vec4 A) { return uStemLen + uLen * (0.75 + 0.25 * A.w); }
`;

export const STRAND_VS = /* glsl */ `${COMMON}
uniform int uMode;       // 0 fan, 1 beam/hourglass/tube, 2 iris
uniform float uWidth;
uniform float uDof;
uniform float uFocus;
uniform float uShown;
uniform float uStemAlpha;

// beam / hourglass / tube (mode 1)
uniform vec3 uAnchor;
uniform float uBeamLen;
uniform float uHornR;
uniform float uRoll;
uniform float uHour;
uniform float uTwist;
uniform float uRingR;
uniform vec3 uHourC;
uniform float uHourH;
uniform float uSnap;
uniform float uTube;
uniform vec3 uTubeT;    // translation
uniform float uTubeS;
uniform float uTubeTilt;
uniform float uTubeR;
uniform vec2 uHalf;     // HW, HH
uniform vec3 uPath[16];

// iris (mode 2)
uniform vec3 uIrisC;
uniform float uRin;
uniform float uRout;
uniform float uTilt;

out vec2 vX;      // x: across ribbon (-1..1), y: along (0..1)
out float vA;
out vec3 vCol;
out float vHot;

vec3 rotZ(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z); }
vec3 rotX(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z); }

vec3 catmull(float u) {
  float t = clamp(u, 0.0, 1.0) * 13.0;
  int i = int(min(floor(t), 12.0));
  float f = t - float(i);
  vec3 p0 = uPath[i], p1 = uPath[i + 1], p2 = uPath[i + 2], p3 = uPath[min(i + 3, 15)];
  return 0.5 * ((2.0 * p1) + (-p0 + p2) * f + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * f * f + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * f * f * f);
}

vec3 beamPoint(float u, vec4 A, vec4 B) {
  float ph = mix(A.x * 6.2831, floor(A.x * 72.0) / 72.0 * 6.2831, uSnap);
  float wob = 0.03 * sin(u * 9.0 + B.x * 6.28 - uTime * 1.3) * (1.0 - uHour);
  // horn: grows from the anchor along an axis that rolls with uRoll
  float ang = PI - 0.5 * uRoll;
  vec3 ax = vec3(cos(ang), sin(ang), 0.0);
  vec3 pr = vec3(-ax.y, ax.x, 0.0);
  float r = uHornR * (0.02 + 1.4 * pow(u, 1.25)) * (0.7 + 0.6 * A.y) + wob;
  vec3 horn = uAnchor + ax * u * uBeamLen + (pr * cos(ph) + vec3(0, 0, 1) * sin(ph)) * r;
  // ruled hourglass: straight strands between two twisted rings on the same rolling axis
  vec3 r1 = (pr * cos(ph) + vec3(0, 0, 1) * sin(ph)) * uRingR;
  vec3 r2 = (pr * cos(ph + uTwist) + vec3(0, 0, 1) * sin(ph + uTwist)) * uRingR;
  vec3 hour = uHourC + mix(r1 - ax * uHourH, r2 + ax * uHourH, u);
  vec3 p = mix(horn, hour, uHour);
  if (uTube > 0.0) {
    float e = 0.004;
    vec3 c = catmull(u);
    vec3 tg = normalize(catmull(u + e) - catmull(u - e));
    vec3 n1 = normalize(cross(tg, vec3(0, 0, 1)));
    vec3 n2 = cross(tg, n1);
    float braid = ph + u * 18.0;
    vec3 q = c * vec3(uHalf, 1.0) + (n1 * cos(braid) + n2 * sin(braid)) * uTubeR;
    q = rotX(q * uTubeS, uTubeTilt) + uTubeT;
    p = mix(p, q, uTube);
  }
  return p;
}

vec3 irisPoint(float u, vec4 A, vec4 B) {
  float a = (float(gl_InstanceID) + A.x * 0.6) / uCount * 6.2831;
  float r = mix(uRin, uRout * (0.86 + 0.24 * B.x), u);
  vec3 p = vec3(cos(a) * r, sin(a) * r, -0.25 * r);
  return rotX(p, uTilt) + uIrisC;
}

vec3 pointAt(float u, vec4 A, vec4 B) {
  if (uMode == 0) return fanPoint(u * fanTotal(A) * uGrow, A, B);
  if (uMode == 1) return beamPoint(u * uGrow, A, B);
  return irisPoint(u, A, B);
}

void main() {
  float id = float(gl_InstanceID);
  vec4 A = hash4(id * 1.37 + 0.5);
  vec4 B = hash4(id * 2.91 + 17.0);
  int seg = gl_VertexID / 2;
  float side = (gl_VertexID % 2 == 0) ? -1.0 : 1.0;
  float u = float(seg) / 96.0;
  float du = 1.0 / 96.0;

  vec4 c0 = uVP * vec4(pointAt(max(u - du, 0.0), A, B), 1.0);
  vec4 c1 = uVP * vec4(pointAt(u, A, B), 1.0);
  vec4 c2 = uVP * vec4(pointAt(min(u + du, 1.0), A, B), 1.0);
  vec2 s0 = c0.xy / c0.w * uRes, s2 = c2.xy / c2.w * uRes;
  vec2 tg = s2 - s0;
  tg = length(tg) < 1e-4 ? vec2(1, 0) : normalize(tg);
  vec2 nrm = vec2(-tg.y, tg.x);

  float w = max(c1.w, 0.05);
  float base = uWidth * uDPR * (6.0 / w) * (0.55 + 0.9 * A.y);
  float blur = abs(w - uFocus) * uDof * uDPR;
  float px = base + blur;
  c1.xy += nrm * side * px / uRes * c1.w;
  gl_Position = c1;
  vX = vec2(side, u);

  float a = base / px;
  float keep = step(id / uCount, uShown) * step(B.y, uDensity);
  vec3 hi = vec3(0.9365, 0.8105, 0.5788);   // #f7e6c4 squared
  vec3 gold = vec3(0.8264, 0.5459, 0.1534); // #e7bd64
  vec3 deep = vec3(0.4174, 0.1866, 0.0446); // #a56e36
  float bright = 0.55 + 0.9 * A.z;
  vHot = 0.0;

  if (uMode == 0) {
    float sAbs = u * fanTotal(A) * uGrow;
    float total = fanTotal(A) * uGrow;
    float tip = 1.0 - smoothstep(0.94, 1.0, u);
    float outer = abs(A.x * 2.0 - 1.0);
    vCol = mix(gold, deep, clamp(sAbs / fanTotal(A) * 0.8 + outer * 0.35, 0.0, 1.0));
    vec3 wp = pointAt(u, A, B);
    float edge = uWallX + (B.x - 0.5) * 2.0 * uWallJit;
    float lit = mix(uWallFloor, 1.0, smoothstep(edge - uWallSoft, edge + uWallSoft, wp.x));
    float stem = sAbs < uStemLen ? uStemAlpha : 1.0;
    vA = a * keep * tip * lit * stem * bright * step(0.001, total);
  } else if (uMode == 1) {
    float tip = 1.0 - smoothstep(0.94, 1.0, u);
    float ph = A.x * 6.2831;
    float rim = pow(abs(cos(ph)), 2.0);
    float satin = mix(1.0, mix(1.5, 0.12, rim), uTube);
    vCol = mix(gold, deep, clamp(u * 0.7 + (1.0 - satin) * 0.3, 0.0, 1.0));
    float root = smoothstep(0.0, 0.12, u);
    vA = a * keep * mix(tip * root, 1.0, uTube) * bright * satin;
  } else {
    vCol = mix(mix(hi, gold, smoothstep(0.0, 0.35, u)), deep, smoothstep(0.5, 1.0, u));
    vHot = 1.0 - smoothstep(0.0, 0.25, u);
    vA = a * keep * mix(1.1, 0.7, u) * bright;
  }
}
`;

export const STRAND_FS = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
in vec2 vX;
in float vA;
in vec3 vCol;
in float vHot;
uniform float uAlpha;
out vec4 o;
void main() {
  float x = vX.x;
  float body = exp(-x * x * 2.4);
  float core = exp(-x * x * 14.0);
  vec3 hi = vec3(0.9365, 0.8105, 0.5788);
  vec3 c = vCol * body * 0.55 + hi * core * (0.35 + vHot);
  o = vec4(c * vA * uAlpha, 1.0);
}
`;

// Sprites: kind 0 = wall/twinkle beads re-traced on fan strands, 1 = bokeh, 2 = single glow.
export const SPRITE_VS = /* glsl */ `${COMMON}
uniform int uKind;
uniform float uSprites;
uniform float uBeadOn;
uniform float uWallBeadFrac;
uniform float uMaxPx;
uniform vec3 uGlowP;
uniform float uGlowPx;
uniform float uBokehShift;
out vec2 vQ;
out float vB;

void main() {
  float id = float(gl_InstanceID);
  vec4 R = hash4(id * 3.17 + 91.0);
  vec2 corner = vec2(gl_VertexID % 2 == 0 ? -1.0 : 1.0, gl_VertexID < 2 ? -1.0 : 1.0);
  vQ = corner;
  vec4 clip;
  float px;
  vB = 0.0;

  if (uKind == 0) {
    float sid = floor(R.x * uCount);
    vec4 A = hash4(sid * 1.37 + 0.5);
    vec4 B = hash4(sid * 2.91 + 17.0);
    float total = fanTotal(A) * uGrow;
    float edge = uWallX + (B.x - 0.5) * 2.0 * uWallJit - 0.008 * uScale * 3.0;
    vec3 p = vec3(0.0);
    float found = 0.0;
    if (R.y < uWallBeadFrac) {
      vec3 prev = fanPoint(0.0, A, B);
      for (int i = 1; i <= 28; i++) {
        vec3 q = fanPoint(total * float(i) / 28.0, A, B);
        if (found < 0.5 && (prev.x - edge) * (q.x - edge) <= 0.0 && prev.x != q.x) {
          p = mix(prev, q, (edge - prev.x) / (q.x - prev.x));
          found = 1.0;
        }
        prev = q;
      }
      p.x += (R.w - 0.5) * 0.01;
    } else {
      p = fanPoint(total * (0.55 + 0.45 * R.z), A, B);
      found = (0.5 + 0.5 * sin(uTime * (1.5 + 3.0 * R.w) + R.z * 40.0)) * 0.6
        * step(edge - 0.4 * uScale, p.x);
    }
    clip = uVP * vec4(p, 1.0);
    float w = max(clip.w, 0.05);
    float r = R.z;
    px = min((3.0 + r * r * 10.0) * (6.0 / w), uMaxPx) * uDPR;
    vB = found * (0.7 + 1.2 * R.w) * uBeadOn * step(sid / uCount, uDensity);
    if (R.w > 0.93) { px = min(px * 7.0, 110.0 * uDPR); vB *= 0.16; }
  } else if (uKind == 1) {
    float r = R.z;
    vec2 sp = vec2(fract(R.x - uTime * (0.004 + 0.01 * R.w) + uBokehShift), R.y + 0.03 * sin(uTime * 0.4 + R.w * 9.0));
    clip = vec4(sp * 2.0 - 1.0, 0.0, 1.0);
    px = (10.0 + r * r * 150.0) * uDPR;
    vB = 0.42;
  } else {
    clip = uVP * vec4(uGlowP, 1.0);
    px = uGlowPx * uDPR;
    vB = 1.0;
  }
  clip.xy += corner * px / uRes * clip.w;
  gl_Position = clip;
}
`;

export const SPRITE_FS = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
in vec2 vQ;
in float vB;
uniform float uAlpha;
uniform int uKind;
out vec4 o;
void main() {
  float d = dot(vQ, vQ);
  if (d > 1.0) discard;
  vec3 hi = vec3(0.9365, 0.8105, 0.5788);
  vec3 gold = vec3(0.8264, 0.5459, 0.1534);
  float soft = uKind == 1 ? smoothstep(1.0, 0.55, d) * 0.5 + smoothstep(1.0, 0.0, d) * 0.5 : exp(-d * 4.0);
  vec3 c = uKind == 1 ? gold * 0.35 : mix(gold, hi, exp(-d * 9.0));
  o = vec4(c * soft * vB * uAlpha, 1.0);
}
`;

export const QUAD_VS = /* glsl */ `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

export const COPY_FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
out vec4 o;
void main() { o = texture(uTex, vUv); }
`;

export const BLUR_FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uDir;
out vec4 o;
void main() {
  float w[5] = float[](0.227027, 0.1945946, 0.1216216, 0.054054, 0.016216);
  vec3 c = texture(uTex, vUv).rgb * w[0];
  for (int i = 1; i < 5; i++) {
    c += texture(uTex, vUv + uDir * float(i)).rgb * w[i];
    c += texture(uTex, vUv - uDir * float(i)).rgb * w[i];
  }
  o = vec4(c, 1.0);
}
`;

export const COMPOSITE_FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uSharp;
uniform sampler2D uB4;
uniform sampler2D uB8;
out vec4 o;
void main() {
  vec3 c = texture(uSharp, vUv).rgb + texture(uB4, vUv).rgb * 0.26 + texture(uB8, vUv).rgb * 0.34;
  vec3 stage = vec3(0.003, 0.0013, 0.0003); // #0e0904 squared
  vec3 lin = 1.0 - (1.0 - stage) * exp(-c * 0.95);
  o = vec4(sqrt(lin), 1.0);
}
`;
