#version 300 es
// Chrome Tide — standalone WebGL2 background for the portfolio.
// Low flight over a sea of liquid mercury mirroring studio light strips, with blobs and arches melted into the surface.
// Exported from ShaderPusher look "chrome-tide" (v1, preset "start"), 2026-12-07.
// Self-contained: no #include, no Resolume / FFGL / audio dependency. Output: opaque RGB, A = 1.
//
// Uniforms (the only ones):
//   u_resolution  canvas size in pixels (drawing-buffer size, i.e. after your resolution scale)
//   u_time        seconds (any origin; the scene is a seamless loop of LOOP_SECONDS, so wrapping at a multiple of it is invisible)
//   u_mouse       0..1 over the page (optional, subtle gaze parallax; leave (0,0) or (0.5,0.5) for none)
//   u_intensity   0..1 brightness of the whole picture (1 = full, ~0.5 under text, 0 = black)
precision highp float;
precision highp int;

uniform vec2  u_resolution;
uniform float u_time;
uniform vec2  u_mouse;
uniform float u_intensity;
uniform float u_awake;
uniform float u_groove;
uniform float u_break;
uniform float u_drop;
uniform float u_bass;
uniform float u_mid;
uniform float u_high;
uniform float u_beat;
uniform float u_downbeat;
uniform float u_beatPhase;
uniform float u_barPhase;
uniform float u_phrase;
out vec4 fragColor;

// ---- Web tuning ------------------------------------------------------------------------------------------------------------
#define LOOP_SECONDS   12.0            // one lap = one seamless loop (original: 8 s at 120 BPM; the web version runs 1.5x slower)
#define MOUSE_PARALLAX 1.0              // 0 = ignore u_mouse
#define TAU 6.28318530718
#define PI  3.14159265359
#define RENDERSIZE u_resolution

// ---- Frozen parameters (preset "start") ----
const int speed = 1;
const int styleMode = 0;
const float paletteVariant = 0.0;
const float swell = 0.5;
const float blobSize = 0.5;
const float stripWidth = 0.35;
const float stripPower = 1.0;
const float iridescence = 0.0;
const bool lightEnabled = true;
const float fogDensity = 0.03;
const float bpm = 120.0;
const int beatsPerLoop = 16;
const int camPathShape = 16;
const float camFlyDrift = 0.5;
const int camSpeed = 1;
const float camHeight = 1.7;
const float camFov = 55.0;
const int lensType = 0;
const float lensFov = 180.0;
const bool domeOutput = false;
const float domeFov = 210.0;
const float domeRotation = 0.0;
const float domeElevation = 5.0;
const float camPathRadius = 6.0;
const float camLookOffset = 0.0;
const float camRoll = 0.0;
const float camShake = 0.0;
const float camClearance = 0.8;
const float orthoScale = 10.0;
const float domeTilt = 0.0;
const float domeMaxRotationSpeed = 12.0;
const int alphaMode = 0;
const float saturation = 1.0;
const float contrast = 1.0;
const float exposure = 1.0;
const float brightness = 1.0;
const int tonemap = 2;
const float bloomAmount = 0.5;

// ---- Replacements for the shared chain (no audio, no dome; the beat clock becomes a slow, smooth pulse) -------------------------
float getPhase() { return fract(u_time / LOOP_SECONDS); }
float audioDrive() { return 0.0; }
#define BAR_CYCLES 1                                    // slow "bars" per loop (a pulse every 3 s): smooth, never a flash
float barPhaseNow(float ph) { return fract(ph * float(BAR_CYCLES)); }
float slowPulse(float b) { return 0.5 - 0.5 * cos(TAU * b); }
float beatPulse(float ph) { return min(0.0 * slowPulse(fract(barPhaseNow(ph) * 4.0)), 1.0); }
float barPulse(float ph) { return min(0.0 * slowPulse(barPhaseNow(ph)), 1.0); }
int   beatStep(float ph) { return 0; }
float energyNow() { return clamp(0.5, 0.0, 1.0); }
float domeCover(vec2 fc) { return 1.0; }
#define BEAT_GATE 1.0
#define uWide 0.0                                                    // (32:9 wide mode of the original: off)
#define uAspectRatio (u_resolution.x / u_resolution.y)
vec2 mouse01() { return (u_mouse.x == 0.0 && u_mouse.y == 0.0) ? vec2(0.5) : clamp(u_mouse, 0.0, 1.0); }

// ---- Scene (verbatim from the look, plus the parts of the shared chain it uses) ----
const int LENS_DOME = 13;
int domeSteps(int n) {
  return n;
}
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 linearToSrgb(vec3 c) { c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
float pixelAngleNow;
float pixelAngle() { return pixelAngleNow; }
float fovLockScale() {
  return 1.0;
}
float lensPixelAngleFor(int lens) {
  if (lens == 1 || lens == 2) return orthoScale / u_resolution.y / 15.0;
  if (lens >= 4 && lens <= 8) return radians(clamp(lensFov, 60.0, 360.0)) / u_resolution.y;
  return 2.0 * tan(radians(camFov) * 0.5) / u_resolution.y;
}
float lensPixelAngle() {
  if ((domeOutput || lensType == LENS_DOME)) return radians(domeFov) / min(u_resolution.x, u_resolution.y) * (90.0 / (90.0 - clamp(domeElevation, -45.0, 45.0)));
  float a = lensPixelAngleFor(((domeOutput || lensType == LENS_DOME) ? LENS_DOME : lensType));
  return a;
}
float contactEps(float t) { return clamp(0.5 * t * pixelAngle(), 0.0002, 0.02); }
vec3 carveP, carveV; float carveInv, carveR;
vec3 S_f0, S_stripA, S_stripB, S_horizon, S_base;
float S_gain, S_width, S_soft, S_single, S_dash, S_diff, S_irid, S_fogK, S_amb;
vec3 hueTurn(vec3 c, float a) {
  const vec3 k = vec3(0.57735);
  float ca = cos(a), sa = sin(a);
  return max(c * ca + cross(k, c) * sa + k * dot(k, c) * (1.0 - ca), 0.0);
}
void setStyle() {
  S_f0 = vec3(0.92, 0.94, 0.97); S_stripA = vec3(0.78, 0.92, 1.0); S_stripB = vec3(1.0, 0.78, 0.92);
  S_horizon = vec3(0.006, 0.010, 0.020); S_base = vec3(0.0);
  S_gain = 5.0; S_width = 1.0; S_soft = 1.0; S_single = 0.0; S_dash = 1.0; S_diff = 0.0; S_irid = 0.10; S_fogK = 1.0; S_amb = 0.0;
  if (styleMode == 1) {
    S_f0 = vec3(1.0, 0.71, 0.29); S_stripA = vec3(1.0, 0.80, 0.48); S_stripB = vec3(1.0, 0.52, 0.20);
    S_horizon = vec3(0.14, 0.040, 0.005); S_gain = 4.0; S_width = 1.8; S_soft = 2.2; S_irid = 0.0; S_fogK = 1.2;
  } else if (styleMode == 2) {
    S_f0 = vec3(0.50); S_stripA = vec3(1.0); S_stripB = vec3(0.85, 0.92, 1.0);
    S_horizon = vec3(0.040, 0.010, 0.060); S_gain = 5.5; S_width = 1.3; S_irid = 1.0;
  } else if (styleMode == 3) {
    S_f0 = vec3(0.14); S_base = vec3(0.86, 0.84, 0.80); S_diff = 1.0; S_stripA = vec3(1.0, 0.96, 0.90); S_stripB = vec3(0.90, 0.95, 1.0);
    S_horizon = vec3(0.40, 0.41, 0.46); S_gain = 3.0; S_width = 2.2; S_soft = 5.0; S_dash = 0.0; S_irid = 0.22; S_fogK = 0.6; S_amb = 0.32;
  } else if (styleMode == 4) {
    S_f0 = vec3(0.85, 0.10, 0.06); S_stripA = vec3(1.0, 0.06, 0.025); S_stripB = vec3(0.0);
    S_horizon = vec3(0.020, 0.0, 0.0); S_gain = 3.2; S_width = 0.6; S_soft = 0.8; S_irid = 0.0; S_fogK = 2.0;
  } else if (styleMode == 5) {
    S_f0 = vec3(0.55, 0.70, 0.58); S_stripA = vec3(0.12, 1.0, 0.28); S_stripB = S_stripA;
    S_horizon = vec3(0.0, 0.005, 0.0015); S_gain = 8.0; S_width = 0.4; S_soft = 0.5; S_single = 1.0; S_dash = 0.0; S_irid = 0.0; S_fogK = 1.4;
  }
  if (paletteVariant > 0.0) {
    float a = 2.4 * paletteVariant;
    S_stripA = hueTurn(S_stripA, a); S_stripB = hueTurn(S_stripB, a); S_horizon = hueTurn(S_horizon, a);
    S_f0 = mix(S_f0, hueTurn(S_f0, a), 0.6);
  }
}
float swA = 0.2, swT1 = 0.0, swT2 = 0.0, swT3 = 0.0;
float seaTop = 0.4, seaSlope = 0.3;
vec2 camXZ = vec2(0.0), ringC = vec2(0.0);
float ringA = 0.0, ringR = 1.0, ringW = 1.0;
float stripX = 0.0, tightA = 0.0, tightB = 0.0;
float stripGain = 5.0, stripWd = 1.4, fogK = 0.03;
vec3 seaFull(vec2 p) {
  const float KZ = 6.28318530718 / 48.0;
  const vec2 k1 = vec2(0.31, 2.0 * KZ), k2 = vec2(-0.52, 3.0 * KZ), k3 = vec2(0.83, -5.0 * KZ);
  float a1 = dot(p, k1) + swT1, a2 = dot(p, k2) + swT2, a3 = dot(p, k3) + swT3;
  vec3 r = swA * (vec3(sin(a1), cos(a1) * k1) + 0.6 * vec3(sin(a2), cos(a2) * k2) + 0.28 * vec3(sin(a3), cos(a3) * k3));
  if (ringA > 0.0) {
    vec2 d = p - ringC;
    float l = length(d) + 1e-4, u = (l - ringR) / ringW;
    float e = ringA * exp(-min(u * u, 30.0)), c = cos(2.2 * u), s = sin(2.2 * u);
    r += vec3(e * c, (e * (-2.0 * u * c - 2.2 * s) / ringW) * d / l);
  }
  return r;
}
float seaFade(vec2 p) { vec2 d = p - camXZ; return 1.0 - 0.85 * smoothstep(64.0, 900.0, dot(d, d)); }
float seaY(vec2 p) { return seaFull(p).x * seaFade(p); }
float hashI(ivec2 c) {
  uint h = uint(c.x + 32768) * 0x9E3779B1u ^ uint(c.y + 32768) * 0x85EBCA77u;
  h ^= h >> 15; h *= 0x2C1B3C6Du; h ^= h >> 12; h *= 0x297A2D39u; h ^= h >> 15;
  return float(h >> 8) / 16777216.0;
}
float formAt(vec3 p, ivec2 cell) {
  ivec2 w = ivec2(cell.x & 7, cell.y & 3);
  float h1 = hashI(w), h2 = hashI(w + ivec2(17, 5)), h3 = hashI(w + ivec2(3, 29));
  vec3 q = p - vec3(float(cell.x) * 12.0, 0.0, (float(cell.y) + 0.5) * 12.0);
  float tight = (((cell.x + cell.y) & 1) == 0) ? tightA : tightB;
  if (cell.x == 0) {
    if ((w.y & 1) == 1) return 1e3;
    float sa = mix(0.75, 1.15, blobSize);
    float archLift = (u_awake > 0.0001) ? u_awake * (1.15 * (1.0 - 0.72 * u_break) + 0.28 * u_drop) : 0.0;
    float R = (4.0 + 1.3 * h1) * sa * (1.0 + (u_awake > 0.0001 ? u_awake * 0.12 * (1.0 - 0.6 * u_break) : 0.0));
    float rt = (0.40 + 0.35 * h2) * sa * (1.0 - 0.35 * tight);
    q.x -= 1.4 * (h3 - 0.5); q.y += 0.15 * R * h2 - archLift;
    return length(vec2(length(q.xy) - R, q.z)) - rt;
  }
  if (h1 > 0.74) return 1e3;
  float sz = mix(0.55, 1.2, blobSize);
  if (h1 < 0.13) {
    float archLift = (u_awake > 0.0001) ? u_awake * (0.95 * (1.0 - 0.75 * u_break) + 0.22 * u_drop) : 0.0;
    float R = (1.8 + 1.4 * h2) * sz, rt = (0.32 + 0.3 * h3) * sz * (1.0 - 0.35 * tight);
    q.xz -= 1.8 * (vec2(h3, h2) - 0.5); q.y += 0.2 * R - archLift;
    vec2 a = (h3 > 0.5) ? q.xz : q.zx;
    return length(vec2(length(vec2(a.x, q.y)) - R, a.y)) - rt;
  }
  float r = (1.1 + 2.6 * h2 * sqrt(h2)) * sz;
  vec3 s = vec3(r, r * (0.9 + 1.1 * h3), r);
  s.xz *= 1.0 - 0.22 * tight; s.y *= 1.0 + 0.30 * tight;
  q.xz -= 3.0 * (vec2(h3, hashI(w + ivec2(41, 7))) - 0.5);
  float blobLift = (u_awake > 0.0001) ? (u_awake * (1.0 - u_break) * (0.65 * u_bass + 0.30 * u_drop) - u_awake * u_break * 2.8) : 0.0;
  q.y -= 0.45 * s.y + blobLift;
  return (length(q / s) - 1.0) * min(s.x, s.y);
}
float mapForms(vec3 p) {
  ivec2 b = ivec2(int(floor(p.x / 12.0)), int(floor(p.z / 12.0 - 0.5)));
  return min(min(formAt(p, b), formAt(p, b + ivec2(1, 0))), min(formAt(p, b + ivec2(0, 1)), formAt(p, b + ivec2(1, 1))));
}
float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
float mapN(vec3 p) { return smin(mapForms(p), p.y - seaFull(p.xz).x, 0.9); }
vec3 normalAt(vec3 p) {
  const vec2 e = vec2(1.0, -1.0) * 0.5773 * 0.006;
  return normalize(e.xyy * mapN(p + e.xyy) + e.yyx * mapN(p + e.yyx) + e.yxy * mapN(p + e.yxy) + e.xxx * mapN(p + e.xxx));
}
vec3 normalForms(vec3 p) {
  const vec2 e = vec2(1.0, -1.0) * 0.5773 * 0.01;
  return normalize(e.xyy * mapForms(p + e.xyy) + e.yyx * mapForms(p + e.yyx) + e.yxy * mapForms(p + e.yxy) + e.xxx * mapForms(p + e.xxx));
}
float traceScene(vec3 ro, vec3 rd, out float tEdge, out float cov) {
  tEdge = 0.0; cov = 0.0;
  float tSea = 40.0;
  if (rd.y < -1e-4) {
    float t = max((ro.y - seaTop) / -rd.y, 0.0);
    if (t < 40.0) {
      for (int i = 0; i < 7; i++) {
        vec3 p = ro + rd * t;
        t += (p.y - seaY(p.xz)) / (-rd.y + seaSlope * seaFade(p.xz));
      }
      tSea = min(t, 40.0);
    }
  }
  float t = 0.0, mBest = 1e9;
  if (ro.y > 9.5) { if (rd.y >= 0.0) return tSea; t = (ro.y - 9.5) / -rd.y; }
  int steps = domeSteps(72);
  for (int i = 0; i < 72; i++) {
    if (i >= steps || t >= tSea) break;
    vec3 p = ro + rd * t;
    if (p.y > 9.5 && rd.y > 0.0) break;
    float dB = mapForms(p);
    if (dB > 1.6 * 0.9) { t += min(0.9 * (dB - 1.25 * 0.9), 4.0); continue; }
    float eps = contactEps(t);
    float d = smin(dB, p.y - seaY(p.xz), 0.9);
    if (d < eps) { cov = (1.0 - smoothstep(1.0, 4.0, mBest)) * smoothstep(0.2, 0.8, t - tEdge); return t; }
    float m = dB / eps;
    if (m < mBest) { mBest = m; tEdge = t; }
    t += max(0.85 * d, 0.5 * eps);
  }
  cov = 1.0 - smoothstep(1.0, 4.0, mBest);
  return tSea;
}
float traceForms(vec3 ro, vec3 rd, out float cov) {
  float t = 0.2, tBest = 0.2, mBest = 1e9, late = 0.0;
  int steps = domeSteps(24);
  for (int i = 0; i < 24; i++) {
    if (i >= steps) break;
    late = float(i) / float(steps);
    vec3 p = ro + rd * t;
    if (t > 26.0 || (p.y > 9.5 && rd.y > 0.0)) break;
    float d = mapForms(p), m = d / (0.02 + 0.006 * t);
    if (m < mBest) { mBest = m; tBest = t; }
    if (m < 1.0) break;
    t += min(d, 4.0);
  }
  cov = (1.0 - smoothstep(1.0, 4.0, mBest)) * (1.0 - smoothstep(0.6, 0.95, late));
  return tBest;
}
vec3 stripLight(vec2 q, float dist, float blur) {
  if (u_awake > 0.0001) {
    // Rotate studio light strips ~15 deg per bar during groove (seamless over 8-bar phrase)
    float barStep = floor(u_phrase * 8.0) + smoothstep(0.0, 0.18, u_barPhase);
    float ang = u_awake * (1.0 - u_break) * radians(15.0) * sin(barStep * (TAU / 8.0));
    q = rot(ang) * q;
  }
  float x = q.x + stripX;
  float ci = floor(x / 10.0 + 0.5) * (1.0 - S_single);
  float fx = abs(x - ci * 10.0);
  float w = 0.5 * stripWd, s = 0.12 * S_soft + 0.012 * dist + blur;
  float mean = smoothstep(0.2 * 10.0, 0.5 * 10.0, s) * (1.0 - S_single);
  float bx = mix(1.0 - smoothstep(w - s, w + s, fx), min(2.0 * w / 10.0, 1.0), mean);
  if (S_single > 0.5) bx *= min(1.0, 2.0 * w / s);
  float odd = float(int(ci) & 1);
  float z = q.y + odd * 0.5 * 12.0;
  float fz = abs(z - floor(z / 12.0 + 0.5) * 12.0);
  float bz = mix(1.0 - smoothstep(0.36 * 12.0 - 2.0 * s, 0.36 * 12.0 + 2.0 * s, fz), 0.72, smoothstep(0.8, 2.0, s));
  bz = mix(1.0, bz, S_dash);
  vec3 c = mix(mix(S_stripA, S_stripB, odd), 0.5 * (S_stripA + S_stripB), mean);
  if (u_awake > 0.0001) {
    // Super-subtle chromatic aberration right on high-contrast black/white strip crossings
    float caShift = u_awake * (0.038 + 0.032 * u_high + 0.032 * u_beat) * (1.0 + 0.018 * dist);
    float bxR = mix(1.0 - smoothstep(w - s, w + s, abs(x + caShift - ci * 10.0)), min(2.0 * w / 10.0, 1.0), mean);
    float bxB = mix(1.0 - smoothstep(w - s, w + s, abs(x - caShift - ci * 10.0)), min(2.0 * w / 10.0, 1.0), mean);
    if (S_single > 0.5) {
      float sg = min(1.0, 2.0 * w / s);
      bxR *= sg; bxB *= sg;
    }
    vec3 bxRGB = mix(vec3(bx), vec3(bxR, bx, bxB), 0.42 * u_awake);
    c = hueTurn(c, u_awake * (0.12 * sin(TAU * u_phrase)));
    return c * bxRGB * (stripGain * bz * exp(-0.35 * fogK * dist) / (1.0 + 0.0012 * dist * dist));
  }
  return c * (stripGain * bx * bz * exp(-0.35 * fogK * dist) / (1.0 + 0.0012 * dist * dist));
}
vec3 horizonCol() { return S_horizon + S_amb * vec3(0.30, 0.31, 0.34); }
vec3 env(vec3 pos, vec3 r, float blurA) {
  float up = abs(r.y);
  float hgt = (r.y < 0.0) ? 14.0 + pos.y : 14.0 - pos.y;
  float tt = hgt / max(up, 0.03);
  vec3 c = stripLight(pos.xz + r.xz * tt, tt, 0.5 * blurA * tt) * smoothstep(0.03, 0.10, up);
  c += S_horizon * exp(-7.0 * up) + S_amb * vec3(0.30, 0.31, 0.34) * (1.0 + 1.2 * up);
  return c * mix(vec3(1.0), 0.6 * S_f0 + 0.4 * S_diff * S_base, smoothstep(-0.04, 0.04, -r.y));
}
vec3 film(float cosv, vec3 n, vec3 pos) {
  float ph = 1.5 * cosv + 0.35 * n.y + 0.10 * (sin(0.6 * pos.x) + sin(pos.z * 4.0 * 6.28318530718 / 48.0));
  return 0.25 + 1.5 * (0.5 + 0.5 * cos(6.28318530718 * (ph + vec3(0.0, 0.33, 0.67))));
}
vec3 bodyLight(vec3 n) { float u = 0.5 + 0.5 * n.y; return S_diff * S_base * (0.08 + 0.54 * u * sqrt(u)); }
vec3 fresnelOf(float cosv) { return S_f0 + (1.0 - S_f0) * pow(1.0 - cosv, 5.0); }
vec3 shadeHit(vec3 pos, vec3 n, vec3 rd, float dB, float t) {
  vec3 rr = reflect(rd, n);
  float cosv = clamp(dot(n, -rd), 0.0, 1.0);
  vec3 F = fresnelOf(cosv);
  float ir = min(S_irid + iridescence, 1.0);
  if (ir > 0.0) F *= mix(vec3(1.0), film(cosv, n, pos), ir);
  float blurA = 2.0 * pixelAngle() * t / mix(1.2, 8.0, smoothstep(0.0, 1.3 * 0.9, dB));
  vec3 refl = env(pos, rr, blurA);
  float seen = smoothstep(0.6, 1.3, dB);
  if (seen > 0.0) {
    float cov2;
    float t2 = traceForms(pos + n * 0.03, rr, cov2);
    if (cov2 > 0.0) {
      vec3 p2 = pos + rr * t2, n2 = normalForms(p2);
      float c2 = clamp(dot(n2, -rr), 0.0, 1.0);
      vec3 col2 = env(p2, reflect(rr, n2), blurA + 2.0 * pixelAngle() * (t + t2) / 1.2) * fresnelOf(c2) + bodyLight(n2);
      refl = mix(refl, col2, seen * cov2 * (1.0 - smoothstep(16.0, 26.0, t2)));
    }
  }
  return refl * F + bodyLight(n);
}
vec2 domeCoords(vec2 fragCoord) { return (fragCoord - 0.5 * u_resolution) / (0.5 * min(u_resolution.x, u_resolution.y)); }
float domeElevK() { return 90.0 / (90.0 - clamp(domeElevation, -45.0, 45.0)); }
vec3 domeDir(vec2 fragCoord) {
  vec2 c = domeCoords(fragCoord);
  if (length(c) < 1e-6) c = vec2(0.0, 1e-6);
  float theta = length(c) * radians(domeFov) * 0.5 * domeElevK();
  float az = atan(c.x, -c.y) + radians(domeRotation);
  vec3 d = vec3(sin(theta) * sin(az), cos(theta), sin(theta) * cos(az));
  float tl = radians(domeTilt);
  return vec3(d.x, d.y * cos(tl) - d.z * sin(tl), d.y * sin(tl) + d.z * cos(tl));
}
float domeYawLaps() {
  if (domeMaxRotationSpeed <= 0.0) return float(camSpeed);
  float loopSeconds = 60.0 * float(beatsPerLoop) / max(bpm, 1.0);
  return min(float(camSpeed), floor(domeMaxRotationSpeed * loopSeconds / 360.0 + 1e-5));
}
vec3 flyAxis() { return normalize(vec3(vec3(0.0, 0.0, 1.0).x, 0.0, vec3(0.0, 0.0, 1.0).z)); }
vec3 flyPos(float a) {
  float W = 1.0 - clamp(camFlyDrift, 0.0, 1.0), P = float(48.0);
  float s = P * (a / 6.28318530718 - 0.35 * W * sin(2.0 * a) / (2.0 * 6.28318530718));
  vec3 ax = flyAxis(), side = vec3(-ax.z, 0.0, ax.x);
  return vec3(0.0) + s * ax + W * float((0.25 * camPathRadius)) * sin(2.0 * a + 0.6) * side
       + vec3(0.0, camHeight * (1.0 + W * 0.12 * sin(3.0 * a + 1.3)), 0.0);
}
float flyWander(float a) {
  float amp = 0.18 * (1.0 - clamp(camFlyDrift, 0.0, 1.0));
  if ((domeOutput || lensType == LENS_DOME) && domeMaxRotationSpeed > 0.0 && camSpeed > 0) {
    float loopSeconds = 60.0 * float(beatsPerLoop) / max(bpm, 1.0);
    amp = min(amp, radians(domeMaxRotationSpeed) * loopSeconds / (2.0 * 6.28318530718 * float(camSpeed)));
  }
  return amp * sin(2.0 * a + 1.0);
}
float flyYaw(float a) { vec3 ax = flyAxis(); return atan(ax.z, ax.x) + flyWander(a); }
vec3 camPathPos(float a) {
  float R = camPathRadius;
  if (camPathShape == 16) return flyPos(a);
  return vec3(0.0, camHeight, 0.0);
}
float camCycle(float ph, float laps) {
  float u = fract(ph * laps);
  return u;
}
void camFrame(float ph, out vec3 pos, out vec3 right, out vec3 up, out vec3 fwd, out float roll, out float f, out float a) {
  a = 6.28318530718 * camCycle(ph, float(camSpeed));
  pos = camPathPos(a); float yaw;
  yaw = a + 0.5 * 3.14159265359;
  if (camPathShape == 16) yaw = flyYaw(a);
  yaw += radians(camLookOffset);
  vec3 shake = camShake * 0.12 * vec3(sin(6.28318530718 * fract(ph * 7.0)) + 0.5 * sin(6.28318530718 * fract(ph * 13.0) + 1.0),
                                      sin(6.28318530718 * fract(ph * 11.0) + 2.0) + 0.5 * sin(6.28318530718 * fract(ph * 17.0)),
                                      sin(6.28318530718 * fract(ph * 9.0) + 3.0));
  pos += shake;
  yaw += camShake * 0.03 * sin(6.28318530718 * fract(ph * 5.0) + 1.0);
  roll = radians(camRoll) + camShake * 0.02 * sin(6.28318530718 * fract(ph * 6.0) + 2.0);
  float pitch = atan(1.0 - camHeight, 6.0);
  if (camPathShape == 16) {
    float W = 1.0 - clamp(camFlyDrift, 0.0, 1.0);
    roll += W * 0.04 * sin(2.0 * a);
    pitch += W * 0.06 * sin(3.0 * a);
  }
  fwd = vec3(cos(pitch) * cos(yaw), sin(pitch), cos(pitch) * sin(yaw));
  right = normalize(cross(fwd, vec3(0.0, 1.0, 0.0)));
  up = cross(right, fwd);
  f = 0.5 / tan(radians(camFov) * 0.5);
}
void domeFrame(float ph, out vec3 fwdD, out vec3 rightD) {
  float domeCyc = (0.0 != 0.0) ? fract(camCycle(ph, domeYawLaps()) + 0.0) : camCycle(ph, domeYawLaps());
  float heading = 6.28318530718 * domeCyc + 0.5 * 3.14159265359 + radians(camLookOffset) + camShake * 0.03 * sin(6.28318530718 * fract(ph * 5.0) + 1.0);
  if (camPathShape == 16) heading = flyYaw(6.28318530718 * camCycle(ph, float(camSpeed))) + radians(camLookOffset);
  fwdD = vec3(cos(heading), 0.0, sin(heading));
  rightD = normalize(cross(fwdD, vec3(0.0, 1.0, 0.0)));
}
void camera_chain(float ph, vec2 fragCoord, out vec3 ro, out vec3 rd) {
  pixelAngleNow = lensPixelAngle();
  vec2 uv = (fragCoord - 0.5 * u_resolution) / u_resolution.y;
  vec3 pos, right, up, fwd; float roll, f, a;
  camFrame(ph, pos, right, up, fwd, roll, f, a);
  vec3 here = camPathPos(a), ahead = camPathPos(a + 0.05) - camPathPos(a - 0.05);
  vec3 dir = ahead / max(length(ahead), 1e-4);
  carveP = here - 1.5 * dir; carveV = 3.0 * dir; carveInv = 1.0 / max(dot(carveV, carveV), 1e-6);
  carveR = camClearance + 0.3 * camShake;
  if ((domeOutput || lensType == LENS_DOME)) {
    vec3 fwdD, rightD;
    domeFrame(ph, fwdD, rightD);
    vec3 d = domeDir(fragCoord);
    ro = pos;
    rd = normalize(d.x * rightD + d.y * vec3(0.0, 1.0, 0.0) + d.z * fwdD);
    return;
  }
  uv = rot(roll) * uv;
  ro = pos;
  rd = normalize(uv.x * right + uv.y * up + f * fwd);
}

void camera(float ph, vec2 fragCoord, out vec3 ro, out vec3 rd) {
  camera_chain(ph, fragCoord, ro, rd);
  vec2 m = (mouse01() - 0.5) * MOUSE_PARALLAX;                          // subtle gaze parallax: +-0.10 rad yaw, +-0.05 rad pitch
  float cy = cos(-0.10 * m.x), sy = sin(-0.10 * m.x), cp = cos(0.05 * m.y), sp = sin(0.05 * m.y);
  rd = vec3(cy * rd.x + sy * rd.z, rd.y, -sy * rd.x + cy * rd.z);
  rd = normalize(vec3(rd.x, cp * rd.y - sp * rd.z, sp * rd.y + cp * rd.z));
}

float encodeDepth(float t, vec4 hit) { return (t >= 40.0) ? 40.0 : (hit.y < 0.5 ? -t : t); }
float coverageOf(float a) {
  if (alphaMode == 0) return 1.0;
  if (a <= -40.0) return clamp(-a - 40.0, 0.0, 1.0);
  if (a >= 40.0) return 0.0;
  if (a < 0.0) return (alphaMode == 2) ? 0.0 : 1.0;
  return 1.0;
}
vec2 widePannini(vec2 fragCoord) {
  if (uWide < 0.5 || (domeOutput || lensType == LENS_DOME)) return fragCoord;
  float f = 0.5 / tan(radians(camFov) * 0.5) * fovLockScale();
  vec2 uv = (fragCoord - 0.5 * u_resolution) / u_resolution.y;
  const float K = 0.637;
  float m = max(0.5 * uAspectRatio, 2.0 * f * K);
  float t = uv.x * K / m, d = 1.0 / (1.0 - t * t);
  vec2 w = vec2(f * 2.0 * t * d, uv.y * (2.0 * f * K / m) * d);
  return 0.5 * u_resolution + w * u_resolution.y;
}
vec3 surfaceCol(vec3 ro, vec3 rd, float t, vec3 farCol) {
  vec3 pos = ro + rd * t;
  float dB = mapForms(pos);
  vec3 nor;
  if (dB < 1.3 * 0.9) nor = normalAt(pos);
  else { vec3 g = seaFull(pos.xz); nor = normalize(vec3(-g.y, 1.0, -g.z)); }
  vec3 col = shadeHit(pos, nor, rd, dB, t);
  col = mix(col, farCol, 1.0 - exp(-fogK * t));
  return mix(col, farCol, smoothstep(0.7 * 40.0, 40.0, t));
}
vec4 renderScene(vec2 fragCoord, float ph) {
  vec3 ro, rd;
  setStyle();
  float en = energyNow();
  stripGain = S_gain * stripPower * mix(0.8, 1.2, en) * (lightEnabled ? 1.0 : 0.0);
  stripWd = mix(0.5, 3.2, stripWidth) * S_width;
  fogK = fogDensity * S_fogK;
  swA = (0.04 + 0.30 * swell) * mix(0.7, 1.3, en);
  ringA = 0.0; ringR = 1.0; ringW = 1.0; tightA = 0.0; tightB = 0.0; stripX = 0.0;
  float c = fract(ph * float(speed));
  swT1 = -6.28318530718 * c; swT2 = 6.28318530718 * fract(c + 0.3); swT3 = -6.28318530718 * fract(fract(ph * float(2 * speed)) + 0.6);
  camera(ph, widePannini(fragCoord), ro, rd);
  float cover = (domeOutput || lensType == LENS_DOME) ? domeCover(fragCoord) : 1.0;
  ro.z -= 48.0 * floor(ro.z / 48.0);
  if (u_awake > 0.0001) {
    float grooveAct = u_awake * (1.0 - u_break);
    float breakAct = u_awake * u_break;
    ro.y += u_awake * (0.58 * (1.0 - 0.5 * u_break));
    stripWd *= 1.0 + u_awake * (0.32 * (1.0 - 0.55 * u_break) + 0.14 * u_drop);
    swA *= (1.0 - 0.92 * breakAct) * (1.0 + grooveAct * 0.22 * u_bass);
    tightA = grooveAct * (0.45 * u_bass + 0.25 * u_drop);
    tightB = grooveAct * (0.35 * u_beat + 0.20 * u_drop);
    ringC = vec2(ro.x, ro.z + 9.0);
    if (breakAct > 0.05) {
      // Layer C break: mirror-still mercury with a single slow drop every 2 bars (seamless envelope)
      float dropPh = fract(u_phrase * 4.0);
      ringR = 0.4 + dropPh * 10.5;
      ringW = 0.95;
      ringA = 0.28 * breakAct * smoothstep(0.0, 0.08, dropPh) * (1.0 - smoothstep(0.60, 1.0, dropPh));
    } else {
      // Layer B groove: concentric mercury ripple from center on every kick
      ringR = 0.8 + u_beatPhase * 12.5;
      ringW = 1.35;
      ringA = grooveAct * (0.12 + 0.26 * u_beat + 0.34 * u_drop) * (1.0 - 0.55 * u_beatPhase);
    }
  }
  camXZ = ro.xz;
  seaTop = 1.88 * swA + ringA;
  seaSlope = 1.09 * swA + 3.0 * ringA / ringW;
  ro.y = max(ro.y, seaTop + 0.25);
  float tEdge, cov;
  float t = traceScene(ro, rd, tEdge, cov);
  vec3 farCol = horizonCol();
  vec4 hit = vec4(0.0, 1.0, 0.0, 0.0);
  vec3 col;
  if (t < 40.0) col = surfaceCol(ro, rd, t, farCol);
  else { col = (rd.y > 0.0) ? env(ro, rd, 0.0) : farCol; t = 40.0; }
  if (cov > 0.0) col = mix(col, surfaceCol(ro, rd, tEdge, farCol), cov);
  float depth = encodeDepth(t, hit);
  if ((domeOutput || lensType == LENS_DOME) && cover <= 0.0) depth = 40.0;
  return vec4(col * cover * coverageOf(depth), depth);
}
const float POST_SANE_MAX = 65000.0;
float saneHdr1(float x) { return (abs(x) < POST_SANE_MAX) ? x : ((x >= POST_SANE_MAX) ? POST_SANE_MAX : ((x <= -POST_SANE_MAX) ? -POST_SANE_MAX : 0.0)); }
vec3 saneHdr(vec3 c) { return vec3(saneHdr1(c.r), saneHdr1(c.g), saneHdr1(c.b)); }
vec3 toneMap(vec3 c) {
  c = saneHdr(c);
  if (tonemap == 2) return clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0);
  return c;
}

// ---- Output: exposure, tone mapping and grading as in the look's preset, then sRGB. A light highlight lift stands in for the
// ---- multi-pass bloom of the original (one pass only, so the page stays cheap). A 1/255 dither keeps dark gradients from banding.
vec3 webOut(vec3 col, vec2 fc) {
  col = toneMap(col * exposure);
  col = mix(vec3(luma(col)), col, saturation);
  col = (col - 0.5) * contrast + 0.5;
  col *= brightness;
  col += max(col - vec3(0.6), 0.0) * (0.5 * bloomAmount);
  col = linearToSrgb(max(col, 0.0));
  float n = fract(52.9829189 * fract(dot(fc, vec2(0.06711056, 0.00583715))));
  return col + (n - 0.5) / 255.0;
}
void main() {
  float ph = getPhase();
  vec4 s = renderScene(gl_FragCoord.xy, ph);
  vec3 col = webOut(s.rgb, gl_FragCoord.xy);
  fragColor = vec4(clamp(col, 0.0, 1.0) * clamp(u_intensity, 0.0, 1.0), 1.0);
}
