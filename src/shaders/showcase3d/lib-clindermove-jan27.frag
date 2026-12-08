#version 300 es
// Rotating Translucent Cylinder Wheel — standalone WebGL2 background for the portfolio.
// A wheel of big translucent round-ended cylinders turning slowly in violet, pink and royal-blue light.
// Exported from ShaderPusher look "lib-clindermove-jan27" (v8, preset "default"), 2026-12-07.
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

// ---- Frozen parameters (preset "default") ----
const int paletteMode = 3;
const vec4 backgroundColor = vec4(0.0, 0.06, 0.07, 1.0);
const bool monochrome = false;
const int spokeCount = 16;
const float cylRadius = 0.8;
const int wheelSpeed = 1;
const float glowAmt = 0.6;
const int lightShift = 1;
const bool contraRot = true;
const float paletteVariant = 0.588639127994012;
const float bpm = 120.0;
const int beatsPerLoop = 96;
const int camPathShape = 4;
const int camSpeed = 1;
const float camHeight = 1.0;
const float camFov = 60.0;
const int lensType = 0;
const float lensFov = 180.0;
const bool domeOutput = false;
const float domeFov = 210.0;
const float domeRotation = 0.0;
const float domeElevation = 5.0;
const float camPathRadius = 7.0;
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
int domeSteps(int n) {
  return n;
}
int marchSteps() { return domeSteps(64); }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 srgbToLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 linearToSrgb(vec3 c) { c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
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
vec3 carveP, carveV;
float carveInv, carveR;
float sinw(float x) { return sin(6.28318530718 * fract(x * (1.0 / 6.28318530718))); }
float cosw(float x) { return cos(6.28318530718 * fract(x * (1.0 / 6.28318530718))); }
vec3 customCamPos(float a) {
  vec3 p = vec3(4.35 + 0.25 * sinw(a), 0.1 * cosw(a), -4.0);
  if (u_awake > 0.0001) {
    // Layer A wake-up: move slightly closer so the wheel fills more of the frame
    p.x -= u_awake * (0.68 * (1.0 - 0.45 * u_break));
    p.z += u_awake * (1.55 * (1.0 - 0.65 * u_break) + 0.35 * u_drop);
  }
  return p;
}
float customCamYaw(float a) { return 0.5 * 3.14159265359 - 0.7; }
float customCamRoll(float a) { return 0.35; }
float customCamPitch(float a) { return 0.0; }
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
  if ((camPathShape >= 4)) pitch = customCamPitch(a);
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
float gBeat = 0.0;
float gWheel = 0.0;
float ringR(int k) { return 1.8 * pow(1.8, float(k)); }
float hashInt(uint n) {
  n = (n ^ (n >> 16u)) * 2246822519u;
  n = (n ^ (n >> 13u)) * 3266489917u;
  n = n ^ (n >> 16u);
  return float(n >> 8u) / 16777216.0;
}
float hRod(int k, int i, int c) { return hashInt(uint(k + 1) * 73856093u ^ uint(i + 1) * 19349663u ^ uint(c + 1) * 2654435761u); }
vec3 lightKey(int mode, int j) {
  if (mode == 0) {
    if (j == 0) return vec3(0.02, 0.42, 0.34);
    if (j == 1) return vec3(0.02, 0.36, 0.95);
    if (j == 2) return vec3(1.00, 0.42, 0.08);
    return vec3(0.62, 0.40, 1.00);
  }
  if (mode == 1) {
    if (j == 0) return vec3(1.00, 0.45, 0.08);
    if (j == 1) return vec3(0.95, 0.20, 0.05);
    if (j == 2) return vec3(1.00, 0.70, 0.25);
    return vec3(0.80, 0.30, 0.15);
  }
  if (mode == 2) {
    if (j == 0) return vec3(0.55, 0.60, 0.65);
    if (j == 1) return vec3(0.80, 0.82, 0.85);
    if (j == 2) return vec3(0.45, 0.47, 0.52);
    return vec3(0.70, 0.72, 0.75);
  }
  if (j == 0) return vec3(0.10, 0.95, 0.80);
  if (j == 1) return vec3(0.75, 0.20, 1.00);
  if (j == 2) return vec3(0.15, 0.55, 1.00);
  return vec3(1.00, 0.30, 0.60);
}
vec3 lightCol(float x) {
  float f = fract(x) * 4.0;
  int j = int(floor(f));
  float u = f - float(j);
  u = u * u * (3.0 - 2.0 * u);
  return mix(lightKey(paletteMode, j & 3), lightKey(paletteMode, (j + 1) & 3), u);
}
vec4 map(vec3 p) {
  float rad = length(p.xy);
  float a0 = atan(p.y, p.x);
  float fsc = float(spokeCount);
  float sec = 6.28318530718 / fsc;
  vec4 best = vec4(1e9, 0.0, 0.0, 0.0);
  float breakSpread = (u_awake * u_break > 0.0001) ? (1.0 + 0.28 * u_awake * u_break) : 1.0;
  int kc = clamp(int(floor(log2(max(rad / breakSpread, 1e-3) * (1.0 / 1.8)) * 1.17925 + 0.43)), 0, 6 - 1);
  int no = 6 - kc;
  for (int j = 0; j < 6; j++) {
    int k = (j < no) ? kc + j : 6 - 1 - j;
    float R = ringR(k) * breakSpread;
    float dir = (contraRot && (k & 1) == 1) ? -1.0 : 1.0;
    float ang = a0 - dir * gWheel - 0.5 * sec * float(k & 1);
    float f0 = floor(ang / sec + 0.5);
    float cr = cylRadius * (1.0 + 0.5 * gBeat) * 0.45 * R * sec;
    if (abs(rad - R) - ((domeOutput || lensType == LENS_DOME) ? 1.2 * cr : cr + 0.5 * R * sec) > best.x) continue;
    int s0 = (domeOutput || lensType == LENS_DOME) ? -2 : -1;
    int s1 = (domeOutput || lensType == LENS_DOME) ? 2 : 1;
    for (int s = -2; s <= 2; s++) {
      if (s < s0 || s > s1) continue;
      float fi = f0 + float(s);
      float la = ang - fi * sec;
      int iw = int(fi - fsc * floor((fi + 0.5) / fsc));
      float h1 = hRod(k, iw, 0), h2 = hRod(k, iw, 1);
      float zc = 4.0 + 10.0 * h1, hl = 3.0 + 6.0 * h2;
      float crr = cr * (0.45 + 0.55 * h2 * h2 + 0.2 * h1);
      if (u_awake > 0.0001) {
        float grooveAct = u_awake * (1.0 - u_break);
        hl *= 1.0 + u_awake * (0.24 * (1.0 - u_break) + 0.36 * u_bass * (1.0 - u_break) + 0.24 * u_drop);
        zc += (h1 - 0.5) * 4.6 * u_awake * u_break;
        crr *= 1.0 - 0.22 * u_awake * u_break;
      }
      vec3 q = vec3(rad * cos(la) - R, rad * sin(la), p.z - zc);
      q.z -= clamp(q.z, -hl, hl);
      float d = length(q) - crr;
      if (d < best.x) best = vec4(d, float(k), float(iw), h1);
    }
  }
  return best;
}
vec3 mapN(vec3 p) {
  const vec2 e = vec2(1.0, -1.0) * 0.5773 * 0.004;
  return normalize(e.xyy * map(p + e.xyy).x + e.yyx * map(p + e.yyx).x + e.yxy * map(p + e.yxy).x + e.xxx * map(p + e.xxx).x);
}
vec4 renderScene(vec2 fragCoord, float ph) {
  vec3 ro, rd;
  gBeat = beatPulse(ph);
  gWheel = 6.28318530718 * fract(ph * float(wheelSpeed));
  if (u_awake > 0.0001) {
    float grooveAct = u_awake * (1.0 - u_break);
    gBeat = grooveAct * (0.06 * u_beat + 0.10 * u_drop);
    // Layer B groove: beat-stepped snap rotation (continuous at all phase/awake transitions); Layer C break: halts
    float secStep = TAU / float(spokeCount);
    float beatSnap = secStep * 1.45 * (pow(clamp(u_beatPhase, 0.0, 1.0), 0.30) - u_beatPhase);
    gWheel = gWheel * (1.0 - 0.88 * u_awake * u_break) + grooveAct * beatSnap;
  }
  camera(ph, fragCoord, ro, rd);
  float cover = (domeOutput || lensType == LENS_DOME) ? domeCover(fragCoord) : 1.0;
  if ((domeOutput || lensType == LENS_DOME)) rd = normalize(vec3(rd.x, rd.z, rd.y));
  float lx = lightShift > 0 ? fract(ph * float(lightShift)) : 0.0;
  lx = fract(lx + 0.25 * paletteVariant + (u_awake > 0.0001 ? u_awake * (0.065 * sin(TAU * u_phrase) - 0.04 * u_break) : 0.0));
  float mott = sin(9.0 * rd.x + 2.5 * sin(7.0 * rd.y + 1.3)) * sin(6.0 * rd.y - 3.0 * rd.x + 0.7);
  float offAx = 1.0 - clamp(rd.z, 0.0, 1.0);
  float lxs = fract(lx + 0.16 * rd.x * ((domeOutput || lensType == LENS_DOME) ? 0.6 : 1.0) + 0.05 * mott - 0.10 * smoothstep(0.1, 0.6, offAx) + 1.0);
  vec3 L = srgbToLinear(lightCol(lxs));
  vec3 Lb = srgbToLinear(lightCol(fract(lxs - 0.09 + 1.0)));
  vec3 base = srgbToLinear(backgroundColor.rgb);
  if (monochrome) { L = vec3(0.6); base = vec3(0.003); }
  float hubA = clamp(rd.z, 0.0, 1.0);
  float ra = atan(rd.y, rd.x) - gWheel;
  float shaft = pow(0.5 + 0.5 * cos(ra * float(spokeCount) * 2.0 + 1.7 * sin(3.0 * ra)), 6.0) * smoothstep(0.0, 0.5, 1.0 - hubA);
  float hub = pow(hubA, 40.0);
  float t = 0.0, glow = 0.0, bestCov = 0.0;
  vec4 hit = vec4(0.0), hNear = vec4(0.0);
  bool got = false;
  vec3 pNear = ro;
  float tNear = 0.0;
  float fpx = max(pixelAngle(), 1e-5);
  int steps = (domeOutput || lensType == LENS_DOME) ? min(192, marchSteps() * 3) : min(112, marchSteps() * 2);
  for (int i = 0; i < 192; i++) {
    if (i >= steps) break;
    vec3 p = ro + rd * t;
    vec4 h = map(p);
    float foot = max(t * fpx, 1e-4);
    float st = (domeOutput || lensType == LENS_DOME) ? 0.5 * h.x : max(0.55 * h.x, 0.25 * foot);
    glow += exp(-max(h.x, 0.0) * 2.5) * min(max(st, (domeOutput || lensType == LENS_DOME) ? 0.005 : 0.0), 1.0) * (1.0 / 6.0);
    float cov = 1.0 - smoothstep(0.0, 1.5 * foot, h.x);
    if (cov > bestCov) { bestCov = cov; pNear = p; hNear = h; tNear = t; }
    if (h.x < ((domeOutput || lensType == LENS_DOME) ? 0.002 : max(0.002, 0.25 * foot))) { hit = h; got = true; break; }
    t += max(st, (domeOutput || lensType == LENS_DOME) ? 0.005 : 0.01);
    if (t > ((domeOutput || lensType == LENS_DOME) ? 65.0 : 45.0)) break;
  }
  float haze = glowAmt * mix(0.6, 1.4, energyNow()) * (1.0 + 1.5 * gBeat);
  vec3 bg = base + L * (0.26 + 0.8 * hub + 0.30 * shaft);
  vec3 col = bg + L * haze * 0.5 * glow;
  float depth = 40.0;
  if (got || bestCov > 0.0) {
    vec3 pos = got ? ro + rd * t : pNear;
    vec4 hh = got ? hit : hNear;
    float tt = got ? t : tNear;
    float a = got ? 1.0 : bestCov;
    vec3 n = mapN(pos);
    float fres = pow(1.0 - abs(dot(n, rd)), 2.2);
    float rod = 0.6 + 0.8 * hh.w;
    vec3 body = Lb * Lb * (0.16 + 0.06 * fres) * rod + base * 0.3;
    vec3 rim = L * (0.25 + 0.5 * haze) * (0.35 * fres + 0.7 * pow(fres, 6.0));
    vec3 c = body + rim + L * haze * 0.16 * glow;
    c = mix(c, bg, smoothstep(14.0, 40.0, tt));
    col = mix(col, c, a);
    depth = tt;
  }
  col *= 1.0 + 0.05 * (hashInt(uint(fragCoord.x) * 1973u + uint(fragCoord.y) * 9277u) - 0.5);
  if (monochrome) col = vec3(dot(col, vec3(0.2126, 0.7152, 0.0722)));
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
