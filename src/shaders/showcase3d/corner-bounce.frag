#version 300 es
// Corner Bounce — standalone WebGL2 background for the portfolio.
// A yellow cube bounces endlessly in a big dark wireframe room; each impact briefly lights the wall edges.
// Exported from ShaderPusher look "corner-bounce" (v6, preset "glass-corner"), 2026-12-07.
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
#define LOOP_SECONDS   72.0            // one lap = one seamless loop (original: 48 s at 120 BPM; the web version runs 1.5x slower)
#define MOUSE_PARALLAX 1.0              // 0 = ignore u_mouse
#define TAU 6.28318530718
#define PI  3.14159265359
#define RENDERSIZE u_resolution

// ---- Frozen parameters (preset "glass-corner") ----
const int speed = 1;
const int shapeType = 0;
const float shapeSize = 1.2;
const float cornerFlash = 0.5;
const float stickiness = 0.6;
const float stretch = 0.7;
const float glowBounce = 1.0;
const int rippleShape = 1;
const float traceLength = 0.07;
const int traceStyle = 0;
const float skid = 0.5;
const float shapeLight = 1.0;
const float edgeGlow = 0.25;
const vec4 bgColor = vec4(0.085, 0.066, 0.055, 1.0);
const bool monochrome = false;
const float paletteVariant = 0.0;
const float bpm = 120.0;
const int beatsPerLoop = 96;
const int camPathShape = 4;
const int camSpeed = 1;
const float camHeight = 1.7;
const float camFov = 50.0;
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
const vec4 color1 = vec4(0.95, 0.55, 0.15, 1.0);
const vec4 color2 = vec4(0.9, 0.2, 0.35, 1.0);
const vec4 color3 = vec4(0.2, 0.6, 0.95, 1.0);
const vec4 color4 = vec4(0.3, 0.9, 0.6, 1.0);
const int paletteCount = 4;
const float bloomAmount = 0.5;

// ---- Replacements for the shared chain (no audio, no dome; the beat clock becomes a slow, smooth pulse) -------------------------
float getPhase() { return fract(u_time / LOOP_SECONDS); }
float audioDrive() { return 0.0; }
#define BAR_CYCLES 3                                    // slow "bars" per loop (a pulse every 6 s): smooth, never a flash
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
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 srgbToLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 linearToSrgb(vec3 c) { c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
vec3 linearToOklab(vec3 c) {
  c = max(c, 0.0);
  float l = pow(0.4122214708 * c.r + 0.5363325363 * c.g + 0.0514459929 * c.b, 1.0 / 3.0);
  float m = pow(0.2119034982 * c.r + 0.6806995451 * c.g + 0.1073969566 * c.b, 1.0 / 3.0);
  float s = pow(0.0883024619 * c.r + 0.2817188376 * c.g + 0.6299787005 * c.b, 1.0 / 3.0);
  return vec3(0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
              1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
              0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s);
}
vec3 oklabToLinearRaw(vec3 c) {
  float l = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z;
  float m = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z;
  float s = c.x - 0.0894841775 * c.y - 1.2914855480 * c.z;
  l = l * l * l; m = m * m * m; s = s * s * s;
  return vec3(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
             -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
             -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s);
}
vec3 oklabToLinear(vec3 lab) {
  vec3 c = oklabToLinearRaw(lab);
  if (min(c.r, min(c.g, c.b)) >= 0.0) return c;
  vec3 grey = oklabToLinearRaw(vec3(lab.x, 0.0, 0.0));
  float t = 1.0;
  for (int i = 0; i < 2; i++) {
    vec3 d = c - grey;
    float k = (c.r < c.g && c.r < c.b) ? grey.r / max(grey.r - c.r, 1e-6) : (c.g < c.b) ? grey.g / max(grey.g - c.g, 1e-6) : grey.b / max(grey.b - c.b, 1e-6);
    t *= clamp(k, 0.0, 1.0);
    c = oklabToLinearRaw(vec3(lab.x, lab.yz * t));
    if (min(c.r, min(c.g, c.b)) >= -1e-5) break;
  }
  return max(c, 0.0);
}
vec3 oklabMix(vec3 a, vec3 b, float t) {
  vec3 la = linearToOklab(a), lb = linearToOklab(b);
  float ca = length(la.yz), cb = length(lb.yz);
  float ha = (ca > 1e-4) ? atan(la.z, la.y) : 0.0, hb = (cb > 1e-4) ? atan(lb.z, lb.y) : 0.0;
  if (ca <= 1e-4) ha = hb;
  if (cb <= 1e-4) hb = ha;
  float dh = hb - ha;
  dh -= 6.28318530718 * floor(dh / 6.28318530718 + 0.5);
  float h = ha + dh * t, c = mix(ca, cb, t);
  return oklabToLinear(vec3(mix(la.x, lb.x, t), c * cos(h), c * sin(h)));
}
vec3 oklchRotate(vec3 c, float a) {
  vec3 lab = linearToOklab(c);
  float cs = cos(a), sn = sin(a);
  return oklabToLinear(vec3(lab.x, lab.y * cs - lab.z * sn, lab.y * sn + lab.z * cs));
}
vec3 colorMix(vec3 a, vec3 b, float t) {
  return oklabMix(a, b, t);
}
vec3 colorTurn(vec3 c, float a) {
  return oklchRotate(c, a);
}
vec3 pick(int i) {
  if (i == 0) return srgbToLinear(color1.rgb);
  if (i == 1) return srgbToLinear(color2.rgb);
  if (i == 2) return srgbToLinear(color3.rgb);
  return srgbToLinear(color4.rgb);
}
int paletteN() { return (paletteCount < 2) ? 2 : (paletteCount > 4) ? 4 : paletteCount; }
vec3 palette(float t) {
  int n = paletteN();
  float f = fract(t + 0.5 * paletteVariant) * float(n);
  int i = int(floor(f));
  int j = (i + 1 >= n) ? 0 : i + 1;
  vec3 c = colorMix(pick(i), pick(j), smoothstep(0.0, 1.0, fract(f)));
  if (paletteVariant > 0.0) c = colorTurn(c, 6.28318530718 * paletteVariant / 6.0);
  if (u_awake > 0.0001) {
    c = colorTurn(c, u_awake * (0.20 + 0.18 * sin(TAU * u_phrase) - 0.16 * u_break));
  }
  return c;
}
vec3 paletteMean() {
  int n = paletteN();
  vec3 s = pick(0) + pick(1);
  if (n > 2) s += pick(2);
  if (n > 3) s += pick(3);
  return s / float(n);
}
float pixelAngleNow;
float pixelAngle() { return pixelAngleNow; }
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
float roomK = 1.0;
vec3 roomHalf() {
  if (uWide > 0.5 && !(domeOutput || lensType == LENS_DOME)) {
    float wideK = max(1.0, uAspectRatio / (16.0 / 9.0));
    return vec3(vec3(8.0, 4.5, 8.0).x * wideK, vec3(8.0, 4.5, 8.0).yz) * roomK;
  }
  return vec3(8.0, 4.5, 8.0) * roomK;
}
vec3 roomCentre() { return vec3(0.0, roomHalf().y, 0.0); }
vec3 bounceC() { return vec3(12.0, 7.0 + 14464.0 / 32768.0, 3.0 + 11200.0 / 32768.0) * float(max(speed, 1)); }
vec3 bounceQ() {
  vec3 c = bounceC();
  vec3 q = floor(c + 0.5);
  if (mod(q.y + q.z, 2.0) > 0.5) q.z += (c.z >= q.z) ? 1.0 : -1.0;
  return q;
}
vec3 bounceQ2(float ph) {
  vec3 q = 0.5 * bounceQ();
  return fract(ph * q);
}
vec3 bQ, bQ2, bW;
vec3 flMin, flMax;
float flAll;
vec3 wAt(float dt) { return fract(bW - dt * bQ); }
float shapeR() { return shapeSize * roomK; }
vec3 shScale = vec3(1.0);
vec3 shapeExt() {
  float r = shapeR();
  if (shapeType == 3) return vec3(r, r, 0.3 * r);
  return vec3(r);
}
float tri(float u) { return 1.0 - abs(1.0 - 2.0 * u); }
vec3 shapePos(vec3 w) {
  vec3 L = roomHalf() - shapeExt();
  return roomCentre() - L + 2.0 * L * vec3(tri(w.x), tri(w.y), tri(w.z));
}
vec3 shapeVel(vec3 w) {
  vec3 L = roomHalf() - shapeExt();
  vec3 s = vec3(w.x < 0.5 ? 1.0 : -1.0, w.y < 0.5 ? 1.0 : -1.0, w.z < 0.5 ? 1.0 : -1.0);
  return 4.0 * L * bQ * s;
}
float glueHold() { return clamp(stickiness, 0.0, 1.0) * 1.5 / float(beatsPerLoop); }
float springAt(float tb) { return exp(-tb / 0.35) * cos(6.28318530718 * tb / 1.1); }
void glueAxis(float w, float n, float L, float ext, out float cOff, out float k) {
  float side = (w < 0.5) ? 0.0 : 1.0;
  float T = 0.5 / n, v = (w - 0.5 * side) / n;
  float H = min(glueHold(), 0.4 * T);
  float D0 = 2.0 * L * v / T, a, b;
  if (v < H) { a = 0.0; b = 2.0 * ext + stretch * D0; }
  else {
    float x = (v - H) / (T - H);
    float DH = 2.0 * L * H / T, sp = springAt((v - H) * float(beatsPerLoop)) * (1.0 - x) * (1.0 - x);
    a = D0 - DH * sp; b = D0 + 2.0 * ext - DH * (1.0 - stretch) * sp;
  }
  float mid = 0.5 * (a + b) - ext;
  cOff = (side < 0.5) ? mid - D0 : -(mid - D0);
  k = max((b - a) / (2.0 * ext), 0.2);
}
vec3 shapeBodyAt(vec3 w, out vec3 scl) {
  vec3 c = shapePos(w);
  scl = vec3(1.0);
  if (stickiness <= 0.0) return c;
  vec3 e = shapeExt(), L = roomHalf() - e;
  for (int i = 0; i < 3; i++) {
    float off, k;
    glueAxis(w[i], bQ[i], L[i], e[i], off, k);
    c[i] += off;
    vec3 f = vec3(inversesqrt(k)); f[i] = k;
    scl *= f;
  }
  return c;
}
vec3 shapeBody(out vec3 scl) { return shapeBodyAt(bW, scl); }
bool inBubble = false;
float bubbleLift(vec3 c) {
  float lo = shapeExt().y, top = min(camHeight + 3.5, 6.2) * roomK;
  float a = lo + (top - lo) * (1.0 - smoothstep(1.5 * roomK, 6.0 * roomK, length(c.xz - roomCentre().xz))) - c.y, k = 0.4;
  return (a <= -k) ? 0.0 : (a >= k) ? a : (a + k) * (a + k) / (4.0 * k);
}
float bubbleFade(vec3 c) { return inBubble ? 1.0 - smoothstep(0.0, 0.3, bubbleLift(c)) : 1.0; }
float sdBox(vec3 p, vec3 b) { vec3 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0); }
float shapeRotA = 0.0, shapeRotB = 0.0;
float shapeSDF0(vec3 p) {
  if (abs(shapeRotA) > 0.0001 || abs(shapeRotB) > 0.0001) {
    p.xz = rot(shapeRotA) * p.xz;
    p.yz = rot(shapeRotB) * p.yz;
  }
  float r = shapeR();
  if (shapeType == 1) return length(p) - r;
  if (shapeType == 2) { vec3 q = abs(p); return (q.x + q.y + q.z - r) * 0.57735027; }
  if (shapeType == 3) { vec2 q = vec2(length(p.xy) - 0.7 * r, p.z); return length(q) - 0.3 * r; }
  return sdBox(p, vec3(0.88 * r)) - 0.12 * r;
}
float shapeSDF(vec3 p) { return shapeSDF0(p / shScale) * min(shScale.x, min(shScale.y, shScale.z)); }
vec3 shapeNormal(vec3 p) {
  const vec2 e = vec2(1.0, -1.0) * 0.5773 * 0.003;
  return normalize(e.xyy * shapeSDF(p + e.xyy) + e.yyx * shapeSDF(p + e.yyx) + e.yxy * shapeSDF(p + e.yxy) + e.xxx * shapeSDF(p + e.xxx));
}
vec2 traceShape(vec3 ro, vec3 rd, vec3 c, out vec3 nor) {
  nor = vec3(0.0, 0.0, -1.0);
  float rb = shapeR() * ((shapeType == 0) ? 1.66 : 1.02) * max(shScale.x, max(shScale.y, shScale.z)) + 0.05;
  vec3 oc = ro - c;
  float b = dot(oc, rd), cc = dot(oc, oc) - rb * rb, h = b * b - cc;
  if (h < 0.0) return vec2(40.0, 0.0);
  h = sqrt(h);
  float t = max(-b - h, 0.0), tEnd = -b + h;
  if (tEnd < 0.0) return vec2(40.0, 0.0);
  float dMin = 1e9, tMin = t;
  for (int i = 0; i < 56; i++) {
    float d = shapeSDF(ro + rd * t - c);
    float fp = t * pixelAngle();
    if (d - fp * 0.5 < dMin) { dMin = d - fp * 0.5; tMin = t; }
    if (d < 0.25 * fp) {
      float rl = length(rd / shScale);
      for (int k = 0; k < 6; k++) t += shapeSDF0((ro + rd * t - c) / shScale) / rl;
      tMin = t;
      dMin = -fp;
      break;
    }
    if (t > tEnd) break;
    t += max(d, 1.5 * fp);
  }
  float fpM = max(tMin * pixelAngle(), 1e-4);
  float cov = clamp(0.5 - dMin / fpM, 0.0, 1.0);
  if (cov <= 0.0) return vec2(40.0, 0.0);
  nor = shapeNormal(ro + rd * tMin - c);
  return vec2(tMin, cov);
}
vec3 monoOf(vec3 c) { return monochrome ? vec3(luma(c)) : c; }
vec3 bgLin() { return monoOf(srgbToLinear(bgColor.rgb)); }
float monoInk() { return (luma(bgLin()) > 0.18) ? 0.012 : 0.9; }
vec3 hitColour(float j) { vec3 c = palette(0.25 * j + 0.125); return monochrome ? vec3(monoInk() * (0.85 + 0.3 * luma(c))) : c; }
float hitIndexAt(float dt) {
  vec3 h = floor(4.0 * fract(bQ2 - (dt - 2e-4) * 0.5 * bQ));
  return h.x + h.y + h.z;
}
vec3 shapeColour() {
  vec3 T = 0.5 / bQ, age = fract(2.0 * bW) * T;
  vec3 h = floor(4.0 * bQ2);
  vec3 r = smoothstep(vec3(0.0), min(vec3(0.5 / float(beatsPerLoop)), 0.45 * T), age);
  return hitColour(h.x + h.y + h.z - 3.0 + r.x + r.y + r.z);
}
float hashI(ivec2 c, int s) {
  uint h = uint(c.x + 32768) * 0x9E3779B1u ^ uint(c.y + 32768) * 0x85EBCA77u ^ uint(s) * 0xC2B2AE3Du;
  h ^= h >> 15; h *= 0x2C1B3C6Du; h ^= h >> 12; h *= 0x297A2D39u; h ^= h >> 15;
  return float(h >> 8) / 16777216.0;
}
float vnoise(vec2 p, int s) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  ivec2 c = ivec2(i);
  return mix(mix(hashI(c, s), hashI(c + ivec2(1, 0), s), f.x), mix(hashI(c + ivec2(0, 1), s), hashI(c + ivec2(1, 1), s), f.x), f.y);
}
float flashEnv(float ageLoop) {
  float b = ageLoop * float(beatsPerLoop);
  return smoothstep(0.0, 0.15, b) * exp(-1.7 * b);
}
float nearWall(int j, float dt) {
  float T = 0.5 / bQ[j], w = fract(bW[j] - dt * bQ[j]);
  float e = abs(fract(2.0 * w + 0.5) - 0.5) * T;
  return 1.0 - smoothstep(0.0, min(0.75 / float(beatsPerLoop), 0.25 * T), e);
}
void flashSet() {
  flAll = 0.0; flMin = vec3(0.0); flMax = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    float T = 0.5 / bQ[i], a0 = fract(2.0 * bW[i]) * T;
    float s0 = (bW[i] < 0.5) ? 0.0 : 1.0;
    int j1 = (i == 0) ? 1 : 0, j2 = (i == 2) ? 1 : 2;
    for (int k = 0; k < 2; k++) {
      float age = a0 + float(k) * T;
      float env = flashEnv(age) * (1.0 - smoothstep(T, 2.0 * T, age));
      float n1 = nearWall(j1, age), n2 = nearWall(j2, age);
      flAll += env * (n1 * n2 + 0.22 * (n1 + n2 - 2.0 * n1 * n2)) / (1.0 + n1 + n2);
      float s = (k == 0) ? s0 : 1.0 - s0;
      flMin[i] += env * 0.45 * (1.0 - s); flMax[i] += env * 0.45 * s;
    }
  }
}
vec2 edgeFlash(float ph, int ax, int sd) {
  vec2 base = vec2(flAll, (sd == 0) ? flMin[ax] : flMax[ax]) * cornerFlash;
  if (u_awake <= 0.0001) return base;
  float grooveAct = u_awake * (1.0 - u_break);
  float breakMute = 1.0 - 0.94 * u_awake * u_break;
  float impact = grooveAct * (0.22 * u_beat + 0.32 * u_drop);
  float floorBias = (ax == 1 && sd == 0) ? 1.55 : 0.55;
  return base * breakMute + vec2(impact * 0.25, impact * floorBias) * cornerFlash;
}
float shapeFlash() {
  float base = (flAll + flMin.x + flMin.y + flMin.z + flMax.x + flMax.y + flMax.z) * cornerFlash;
  if (u_awake <= 0.0001) return base;
  float grooveAct = u_awake * (1.0 - u_break);
  return base * (1.0 - 0.92 * u_awake * u_break) + grooveAct * (0.18 * u_beat + 0.28 * u_drop) * cornerFlash;
}
void bounceSet(float ph) { bQ = bounceQ(); bQ2 = bounceQ2(ph); bW = fract(2.0 * bQ2); flashSet(); }
vec2 faceMarks(int ax, int s, vec2 q, float ph, float fp, out vec3 col) {
  col = vec3(0.0);
  vec2 acc = vec2(0.0);
  if (traceLength <= 0.0) return acc;
  float T = 1.0 / bQ[ax];
  float a0 = fract(bW[ax] - 0.5 * float(s)) * T;
  float life = min(traceLength, 15.5 * T);
  float r = shapeR();
  float wsum = 0.0;
  for (int m = 0; m < 16; m++) {
    float age = a0 + float(m) * T;
    float ageN = age / life;
    if (ageN >= 1.0) break;
    vec3 P = shapePos(wAt(age)), V = shapeVel(wAt(age - 1e-4));
    float bf = (ax == 1 && s == 0) ? bubbleFade(P) : 1.0;
    if (bf <= 0.0) continue;
    vec2 c = (ax == 0) ? P.yz : (ax == 1) ? P.xz : P.xy;
    vec2 vt = (ax == 0) ? V.yz : (ax == 1) ? V.xz : V.xy;
    float vn = abs((ax == 0) ? V.x : (ax == 1) ? V.y : V.z);
    float sp = length(vt);
    vec2 dir = (sp > 1e-4) ? vt / sp : vec2(1.0, 0.0);
    vec2 per = vec2(-dir.y, dir.x);
    float len = skid * 3.0 * r * sp / (sp + vn);
    vec2 d = q - c;
    if (dot(d, d) > (len + 2.3 * r) * (len + 2.3 * r)) continue;
    float along = dot(d, dir), x = clamp(along, 0.0, len);
    vec2 l = d - dir * x;
    float sd;
    if (shapeType == 0) { vec2 b = abs(l) - vec2(0.9 * r); sd = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0); }
    else if (shapeType == 1) sd = length(l) - 0.42 * r;
    else if (shapeType == 2) sd = (abs(l.x) + abs(l.y) - 0.38 * r) * 0.7071;
    else sd = (ax == 2) ? abs(length(l) - 0.7 * r) - 0.17 * r : length(l) - 0.22 * r;
    sd -= 0.25 * r * ageN;
    float w = max(0.02, fp) + 0.45 * r * ageN;
    float fill = 1.0 - smoothstep(-w, w, sd);
    if (fill <= 0.0) continue;
    float bw = 0.07 * r;
    float band = (1.0 - smoothstep(bw - w, bw + w, abs(sd + bw))) * min(bw / w, 1.0);
    float mk = max(0.3 * fill, band);
    float t01 = (len > 1e-3) ? clamp(along / len, 0.0, 1.0) : 0.0;
    mk *= 1.0 - 0.75 * t01 * t01;
    float st = dot(d, per) / (0.07 * max(r, 0.3));
    float stA = (1.0 - smoothstep(0.02, 0.05, fp / max(r, 0.3))) * (1.0 - smoothstep(0.0, 0.5, ageN));
    vec2 sd0 = c * vec2(1.37, 0.91) + vec2(float(ax * 2 + s) * 3.1, 0.0);
    mk *= 1.0 - 0.45 * stA * (0.5 + 0.5 * cos(6.28318530718 * st + 6.0 * fract(dot(c, vec2(0.371, 0.613)))));
    mk *= 0.75 + 0.25 * vnoise(q * 3.0 + sd0, 11);
    float er = smoothstep(0.2, 1.0, ageN);
    vec2 qn = q + sd0 * 5.3;
    float fo = 0.35 * (1.0 - smoothstep(0.035, 0.09, fp));
    float nse = (0.65 * vnoise(qn * 2.6, 5) + fo * vnoise(qn * 7.0, 6)) / (0.65 + fo) * 0.92 + 0.04;
    float fw = 0.06 + 5.0 * fp + 0.12 * ageN;
    float keep = smoothstep(er - fw, er + fw, nse) * (1.0 - smoothstep(0.8, 1.0, ageN));
    float rim = (smoothstep(er - 0.04 - 2.0 * fw, er - 0.04, nse) - keep) * smoothstep(0.2, 0.3, ageN);
    float att = smoothstep(0.0, 0.004, age);
    float a = mk * att * (keep + 0.6 * max(rim, 0.0)) * bf;
    float hot = mk * att * exp(-age * float(beatsPerLoop) * 1.2) * bf;
    col += hitColour(hitIndexAt(age)) * a;
    acc += vec2(a, hot);
    wsum += a;
  }
  if (wsum > 0.0) col /= wsum;
  acc.x = min(acc.x, 1.0);
  return acc;
}
vec3 glowWave(int ax, int s, vec2 q, float ph, float fp) {
  if (glowBounce <= 0.0) return vec3(0.0);
  float T = 1.0 / bQ[ax];
  vec3 R = roomHalf(), c3 = roomCentre();
  vec2 lo = (ax == 0) ? (c3 - R).yz : (ax == 1) ? (c3 - R).xz : (c3 - R).xy;
  vec2 hi = (ax == 0) ? (c3 + R).yz : (ax == 1) ? (c3 + R).xz : (c3 + R).xy;
  float H = min(glueHold(), 0.2 * T);
  float a0 = fract(bW[ax] - 0.5 * float(s)) * T;
  vec3 acc = vec3(0.0);
  for (int k = 0; k < 2; k++) {
    float ageC = a0 + float(k) * T, age = ageC - H;
    float tb = age * float(beatsPerLoop);
    float life = min(4.0, 0.95 * (2.0 * T - H) * float(beatsPerLoop));
    if (tb <= 0.0 || tb > life) continue;
    vec3 sclE, P = shapeBodyAt(wAt(age), sclE);
    float bf = (ax == 1 && s == 0) ? bubbleFade(P) : 1.0;
    vec2 c = (ax == 0) ? P.yz : (ax == 1) ? P.xz : P.xy;
    vec2 hE = shapeR() * ((ax == 0) ? sclE.yz : (ax == 1) ? sclE.xz : sclE.xy);
    float rE = 0.5 * (hE.x + hE.y), g = 1.0 + 1.5 * tb / rE;
    vec2 hR = hE * g;
    float rc = 0.12 * min(hR.x, hR.y);
    float wd = max(0.16 + 0.05 * tb, fp);
    float ring = 0.0;
    for (int ix = -1; ix <= 1; ix++) for (int iy = -1; iy <= 1; iy++) {
      vec2 im = c;
      if (ix < 0) im.x = 2.0 * lo.x - c.x; if (ix > 0) im.x = 2.0 * hi.x - c.x;
      if (iy < 0) im.y = 2.0 * lo.y - c.y; if (iy > 0) im.y = 2.0 * hi.y - c.y;
      vec2 dq = abs(q - im), b = dq - hR + rc;
      float d = (rippleShape == 1) ? length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - rc : (length(dq / hR) - 1.0) * min(hR.x, hR.y);
      ring += exp(-d * d / (wd * wd)) * ((ix == 0 && iy == 0) ? 1.0 : 0.7);
    }
    float env = smoothstep(0.0, 0.2, tb) * exp(-0.8 * tb) * (1.0 - smoothstep(0.8 * life, life, tb));
    acc += hitColour(hitIndexAt(ageC)) * ring * env * bf * (0.25 / max(wd / 0.25, 1.0));
  }
  return acc * glowBounce * 2.4;
}
float roomExit(vec3 ro, vec3 rd, out int ax, out int sd) {
  vec3 R = roomHalf(), c = roomCentre();
  vec3 s = vec3(rd.x >= 0.0 ? 1.0 : -1.0, rd.y >= 0.0 ? 1.0 : -1.0, rd.z >= 0.0 ? 1.0 : -1.0);
  vec3 tt = (c + s * R - ro) / max(abs(rd), vec3(1e-6)) * s;
  float t = tt.x; ax = 0;
  if (tt.y < t) { t = tt.y; ax = 1; }
  if (tt.z < t) { t = tt.z; ax = 2; }
  sd = (ax == 0) ? int(s.x > 0.0) : (ax == 1) ? int(s.y > 0.0) : int(s.z > 0.0);
  return t;
}
vec2 faceUV(vec3 p, int ax) { return (ax == 0) ? p.yz : (ax == 1) ? p.xz : p.xy; }
float borderDist(vec2 q, int ax) {
  vec3 R = roomHalf(), c = roomCentre();
  vec2 c2 = (ax == 0) ? c.yz : (ax == 1) ? c.xz : c.xy;
  vec2 h2 = (ax == 0) ? R.yz : (ax == 1) ? R.xz : R.xy;
  vec2 e = h2 - abs(q - c2);
  return min(e.x, e.y);
}
vec3 shadeShape(vec3 scol, vec3 n, vec3 rd, float fs) {
  float key = max(dot(n, normalize(vec3(-0.45, 0.75, -0.5))), 0.0);
  float rim = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
  return scol * (0.45 + 1.1 * key + 0.6 * rim) * (1.4 + 1.5 * fs);
}
vec3 edgeColour() { return monochrome ? vec3(monoInk()) : mix(paletteMean(), vec3(1.0), 0.55); }
vec3 edgeInk(vec3 col, float base, float fla) {
  vec3 ink = edgeColour();
  col = mix(col, ink, clamp(base, 0.0, 1.0));
  if (monochrome && monoInk() < 0.5) return mix(col, ink, clamp(fla, 0.0, 1.0));
  return col + ink * fla;
}
vec3 shadeWall(vec3 p, int ax, int sd, vec3 rd, float t, float ph, vec3 sc, vec3 scol) {
  vec2 q = faceUV(p, ax);
  vec3 N = vec3(0.0); N[ax] = (sd == 0) ? 1.0 : -1.0;
  float fp = t * pixelAngle() / max(abs(dot(N, rd)), 0.08);
  float e = borderDist(q, ax);
  float tone = (ax == 1) ? ((sd == 0) ? 1.15 : 0.72) : (ax == 2 && sd == 1) ? 0.92 : 1.0;
  float ao = mix(0.5, 1.0, smoothstep(0.0, 3.0, e));
  vec3 col = bgLin() * tone * ao;
  vec3 d = sc - p;
  float dd = dot(d, d), r = shapeR();
  float lam = max(dot(N, d) * inversesqrt(max(dd, 1e-4)), 0.0);
  col += scol * (shapeLight * mix(0.6, 1.4, energyNow()) * 0.5 * r * r / (dd + r * r)) * (0.35 + 0.65 * lam) * ao;
  float lw = 0.035, w = max(lw, fp);
  float line = (1.0 - smoothstep(0.0, w, e)) * (lw / w);
  vec2 fl = edgeFlash(ph, ax, sd);
  float fla = fl.x + fl.y;
  float spillK = (u_awake > 0.0001) ? 0.05 : 0.18;
  float spillR = (u_awake > 0.0001) ? 0.55 : 0.9;
  col = edgeInk(col, edgeGlow * mix(0.6, 1.4, energyNow()) * line, fla * (3.0 * line + spillK * exp(-e / spillR)));
  // Layer B Beat 1: back wall illuminates gently on downbeat and drop (safe local glow, no full-screen flash)
  if (u_awake > 0.0001 && ax == 2 && sd == 1) {
    float grooveAct = u_awake * (1.0 - u_break);
    float wallPulse = grooveAct * (0.085 * u_downbeat + 0.11 * u_drop);
    if (wallPulse > 0.001) {
      float edgeAccent = 0.25 + 0.75 * exp(-e / 1.4);
      col += scol * wallPulse * edgeAccent;
    }
  }
  col += glowWave(ax, sd, q, ph, fp) * (1.0 - 0.90 * u_awake * u_break);
  vec3 mc;
  vec2 mk = faceMarks(ax, sd, q, ph, fp, mc);
  if (mk.x > 0.0 || mk.y > 0.0) {
    if (traceStyle == 1) col = col * (1.0 - 0.9 * min(1.6 * mk.x, 1.0)) + mc * 0.05 * mk.x + mc * mk.y * 0.6;
    else col += mc * (0.3 * mk.x + 1.2 * mk.y);
  }
  return col;
}
vec3 carveP, carveV;
float carveInv, carveR;
float windowDist() {
  float k = 1.0;
  return vec3(8.0, 4.5, 8.0).y * k / (0.92 * tan(0.5 * radians(camFov)));
}
vec3 customCamPos(float a) {
  float sw = 0.05 * camPathRadius;
  if (camPathShape == 5) return vec3(sw * sin(a), camHeight + 0.4 * sw * sin(2.0 * a), 0.0);
  float wakeDrop = (u_awake > 0.0001) ? u_awake * (0.95 * (1.0 - 0.55 * u_break)) : 0.0;
  return vec3(sw * sin(a), vec3(8.0, 4.5, 8.0).y + 0.4 * sw * sin(2.0 * a) - wakeDrop, -vec3(8.0, 4.5, 8.0).z - windowDist());
}
float customCamYaw(float a) { return 0.5 * 3.14159265359 + 0.003 * camPathRadius * sin(a + 0.7); }
float customCamRoll(float a) { return 0.0; }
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
vec3 camPathPos(float a) {
  float R = camPathRadius;
  if ((camPathShape >= 4)) return customCamPos(a);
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
  if ((camPathShape >= 4)) yaw = customCamYaw(a);
  yaw += radians(camLookOffset);
  vec3 shake = camShake * 0.12 * vec3(sin(6.28318530718 * fract(ph * 7.0)) + 0.5 * sin(6.28318530718 * fract(ph * 13.0) + 1.0),
                                      sin(6.28318530718 * fract(ph * 11.0) + 2.0) + 0.5 * sin(6.28318530718 * fract(ph * 17.0)),
                                      sin(6.28318530718 * fract(ph * 9.0) + 3.0));
  pos += shake;
  yaw += camShake * 0.03 * sin(6.28318530718 * fract(ph * 5.0) + 1.0);
  roll = radians(camRoll) + camShake * 0.02 * sin(6.28318530718 * fract(ph * 6.0) + 2.0);
  if ((camPathShape >= 4)) roll += customCamRoll(a);
  float pitch = atan(1.0 - camHeight, 6.0);
  fwd = vec3(cos(pitch) * cos(yaw), sin(pitch), cos(pitch) * sin(yaw));
  right = normalize(cross(fwd, vec3(0.0, 1.0, 0.0)));
  up = cross(right, fwd);
  f = 0.5 / tan(radians(camFov) * 0.5);
}
void domeFrame(float ph, out vec3 fwdD, out vec3 rightD) {
  float domeCyc = (0.0 != 0.0) ? fract(camCycle(ph, domeYawLaps()) + 0.0) : camCycle(ph, domeYawLaps());
  float heading = 6.28318530718 * domeCyc + 0.5 * 3.14159265359 + radians(camLookOffset) + camShake * 0.03 * sin(6.28318530718 * fract(ph * 5.0) + 1.0);
  if ((camPathShape >= 4)) heading = customCamYaw(6.28318530718 * camCycle(ph, float(camSpeed))) + radians(camLookOffset);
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

float coverageOf(float a) {
  if (alphaMode == 0) return 1.0;
  if (a <= -40.0) return clamp(-a - 40.0, 0.0, 1.0);
  if (a >= 40.0) return 0.0;
  if (a < 0.0) return (alphaMode == 2) ? 0.0 : 1.0;
  return 1.0;
}
vec4 renderScene(vec2 fragCoord, float ph) {
  vec3 ro, rd;
  roomK = 1.0 + 0.07 * beatPulse(ph);
  shapeRotA = 0.0; shapeRotB = 0.0;
  camera(ph, fragCoord, ro, rd);
  float cover = (domeOutput || lensType == LENS_DOME) ? domeCover(fragCoord) : 1.0;
  bool inside = (domeOutput || lensType == LENS_DOME) || camPathShape == 5;
  if ((domeOutput || lensType == LENS_DOME)) ro = vec3(0.0, camHeight, 0.0);
  else {
    vec3 cp, right, up, fwd; float roll, f, a;
    camFrame(ph, cp, right, up, fwd, roll, f, a);
    float want = inside ? 0.6 * atan(vec3(8.0, 4.5, 8.0).y - camHeight, vec3(8.0, 4.5, 8.0).z) : (u_awake > 0.0001 ? radians(4.5 * u_awake * (1.0 - 0.5 * u_break)) : 0.0);
    float tilt = want - atan(1.0 - camHeight, 6.0);
    rd = normalize(rd * cos(tilt) + cross(right, rd) * sin(tilt) + right * dot(right, rd) * (1.0 - cos(tilt)));
  }
  bounceSet(ph);
  vec3 sc = shapeBody(shScale), scol = shapeColour();
  if (u_awake > 0.0001) {
    float grooveAct = u_awake * (1.0 - u_break);
    float breakAct = u_awake * u_break;
    // Layer A/B: beat-locked floor bounce (impact on u_beatPhase = 0/1, high parabolic apex at 0.5)
    float yFloor = shapeExt().y;
    float yCeil = 2.0 * roomHalf().y - shapeExt().y;
    float arc = 4.0 * u_beatPhase * (1.0 - u_beatPhase);
    float peakH = mix(yFloor + 0.72 * (yCeil - yFloor), yCeil * 0.96, clamp(0.35 * u_bass + 0.55 * u_drop, 0.0, 1.0));
    float yBeat = mix(yFloor, peakH, arc);
    sc.y = mix(sc.y, yBeat, grooveAct);
    // Squash on floor impact, stretch slightly toward apex
    float squash = 1.0 - (0.24 * u_beat + 0.14 * u_drop) * (1.0 - arc) + 0.12 * arc;
    vec3 beatScl = vec3(inversesqrt(max(squash, 0.5)), squash, inversesqrt(max(squash, 0.5)));
    shScale = mix(shScale, beatScl, grooveAct);
    // Layer C break: low-gravity floating center rotation
    if (breakAct > 0.001) {
      vec3 floatPos = roomCentre() + vec3(
        1.1 * sin(TAU * fract(ph * 2.0)),
        0.70 + 0.42 * sin(TAU * fract(ph * 3.0 + u_barPhase)),
        0.7 * cos(TAU * fract(ph * 2.0))
      );
      sc = mix(sc, floatPos, breakAct);
      shScale = mix(shScale, vec3(1.0), breakAct);
      shapeRotA = TAU * fract(ph * 4.0 + u_phrase) * breakAct;
      shapeRotB = (0.55 + 0.35 * sin(TAU * fract(ph * 3.0))) * breakAct;
    }
  }
  inBubble = inside;
  if (inBubble) sc.y += bubbleLift(sc);
  float fs = shapeFlash();
  vec3 R = roomHalf(), c = roomCentre();
  vec3 col;
  float depth;
  vec3 glass = vec3(0.0);
  float glassDark = 0.0;
  float t0 = 0.0;
  bool seeRoom = true;
  if (!inside) {
    float tf = (c.z - R.z - ro.z) / max(rd.z, 1e-5);
    vec3 pf = ro + rd * tf;
    vec2 q = pf.xy;
    float e = borderDist(q, 2);
    float fp = tf * pixelAngle() / max(rd.z, 0.08);
    float w = max(0.035, fp);
    float inOpen = clamp(0.5 + e / fp, 0.0, 1.0);
    float line = (1.0 - smoothstep(0.0, w, abs(e))) * (0.035 / w);
    vec2 fl = edgeFlash(ph, 2, 0);
    float frameSpillK = (u_awake > 0.0001) ? 0.04 : 0.18;
    float frameSpillR = (u_awake > 0.0001) ? 0.55 : 0.9;
    float frameBase = edgeGlow * mix(0.6, 1.4, energyNow()) * line, frameFlash = (fl.x + fl.y) * (3.0 * line + frameSpillK * exp(-abs(e) / frameSpillR));
    vec3 mc;
    vec2 mk = faceMarks(2, 0, q, ph, fp, mc);
    mk *= inOpen;
    if (traceStyle == 1) { glassDark = 0.9 * min(1.6 * mk.x, 1.0); glass = mc * mk.y * 0.6; }
    else glass = mc * (0.3 * mk.x + 1.2 * mk.y);
    glass += glowWave(2, 0, q, ph, fp) * inOpen;
    col = bgLin() * 0.35;
    depth = tf;
    t0 = tf;
    seeRoom = inOpen > 0.0;
    if (seeRoom) {
      int ax, sd;
      float tw = roomExit(pf, rd, ax, sd) + tf;
      vec3 room = shadeWall(ro + rd * tw, ax, sd, rd, tw, ph, sc, scol);
      vec3 nS;
      vec2 hs = traceShape(ro, rd, sc, nS);
      if (hs.x < 40.0) room = mix(room, shadeShape(scol, nS, rd, fs), hs.y);
      col = mix(col, room, inOpen);
      depth = mix(tf, (hs.y > 0.5) ? hs.x : tw, inOpen);
    }
    col = edgeInk(col * (1.0 - glassDark) + glass, frameBase, frameFlash);
  } else {
    int ax, sd;
    float tw = roomExit(ro, rd, ax, sd);
    col = shadeWall(ro + rd * tw, ax, sd, rd, tw, ph, sc, scol);
    vec3 nS;
    vec2 hs = traceShape(ro, rd, sc, nS);
    if (hs.x < 40.0) col = mix(col, shadeShape(scol, nS, rd, fs), hs.y);
    depth = (hs.y > 0.5) ? hs.x : tw;
  }
  depth = min(depth, 40.0 - 0.01);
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
