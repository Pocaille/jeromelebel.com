#version 300 es
// Seapunk Leap — standalone WebGL2 background for the portfolio.
// Chrome dolphins leaping from a turquoise sea under a rainbow and pink-violet volumetric clouds.
// Exported from ShaderPusher look "seapunk-leap" (v1, preset "dusk-neon"), 2026-12-07.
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
#define LOOP_SECONDS   48.0            // one lap = one seamless loop (original: 32 s at 120 BPM; the web version runs 1.5x slower)
#define MOUSE_PARALLAX 1.0              // 0 = ignore u_mouse
#define TAU 6.28318530718
#define PI  3.14159265359
#define RENDERSIZE u_resolution

// ---- Frozen parameters (preset "dusk-neon") ----
const int mood = 1;
const float paletteVariant = 0.0;
const float waveHeight = 1.2;
const float waveSpeed = 1.0;
const float cloudDensity = 0.62;
const float rainbowStrength = 1.0;
const int dolphinCount = 3;
const float jumpHeight = 1.0;
const float splashAmount = 1.0;
const float chromeTint = 0.5;
const int seaQuality = 1;
const bool lightEnabled = true;
const float bpm = 120.0;
const int beatsPerLoop = 64;
const int camPathShape = 4;
const int camSpeed = 1;
const float camHeight = 1.7;
const float camFov = 58.0;
const int lensType = 0;
const float lensFov = 180.0;
const bool domeOutput = false;
const float domeFov = 210.0;
const float domeRotation = 0.0;
const float domeElevation = 12.0;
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
#define BAR_CYCLES 2                                    // slow "bars" per loop (a pulse every 6 s): smooth, never a flash
float barPhaseNow(float ph) { return fract(ph * float(BAR_CYCLES)); }
float slowPulse(float b) { return 0.5 - 0.5 * cos(TAU * b); }
float beatPulse(float ph) { return min(0.2 * slowPulse(fract(barPhaseNow(ph) * 4.0)), 1.0); }
float barPulse(float ph) { return min(0.2 * slowPulse(barPhaseNow(ph)), 1.0); }
int   beatStep(float ph) { return 0; }
float energyNow() { return clamp(0.5, 0.0, 1.0); }
float domeCover(vec2 fc) { return 1.0; }
#define BEAT_GATE 1.0
#define uWide 0.0                                                    // (32:9 wide mode of the original: off)
#define uAspectRatio (u_resolution.x / u_resolution.y)
vec2 mouse01() { return (u_mouse.x == 0.0 && u_mouse.y == 0.0) ? vec2(0.5) : clamp(u_mouse, 0.0, 1.0); }

// ---- Scene (verbatim from the look, plus the parts of the shared chain it uses) ----
const int LENS_DOME = 13;
float freeCycle(float ph, float c) { return fract(ph * floor(c + 0.5)); }
float loopIndex() { return 0.0; }
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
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
vec3 oklchRotate(vec3 c, float a) {
  vec3 lab = linearToOklab(c);
  float cs = cos(a), sn = sin(a);
  return oklabToLinear(vec3(lab.x, lab.y * cs - lab.z * sn, lab.y * sn + lab.z * cs));
}
vec3 colorTurn(vec3 c, float a) {
  return oklchRotate(c, a);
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
float xSin(float x) {
  float k = floor(x * 0.63661977 + 0.5);
  float r = (x - k * 1.5703125) - k * 4.8382679e-4;
  float r2 = r * r;
  float s = r * (1.0 + r2 * (-1.6666667e-1 + r2 * (8.3333333e-3 + r2 * (-1.9841270e-4 + r2 * (2.7557319e-6 + r2 * -2.5052108e-8)))));
  float c = 1.0 + r2 * (-0.5 + r2 * (4.1666667e-2 + r2 * (-1.3888889e-3 + r2 * (2.4801587e-5 + r2 * (-2.7557319e-7 + r2 * 2.0876757e-9)))));
  int q = int(k - 4.0 * floor(k * 0.25));
  return (q == 0) ? s : (q == 1) ? c : (q == 2) ? -s : -c;
}
float xCos(float x) { return xSin(x + 1.5707963); }
float xTan(float x) { return xSin(x) / xCos(x); }
float xAtan(float y, float x) {
  float ax = abs(x), ay = abs(y), hi = max(ax, ay);
  float a = min(ax, ay) / max(hi, 1e-30), off = 0.0;
  if (a > 0.41421356) { a = (a - 1.0) / (a + 1.0); off = 0.78539816; }
  float a2 = a * a;
  float r = off + a * (1.0 + a2 * (-0.33333333 + a2 * (0.2 + a2 * (-0.14285714 + a2 * (0.11111111 + a2 * (-0.09090909 + a2 * (0.07692308 + a2 * (-0.06666667 + a2 * (0.05882353 + a2 * -0.05263158)))))))));
  if (ay > ax) r = 1.5707963 - r;
  if (x < 0.0) r = 3.1415927 - r;
  return (y < 0.0) ? -r : r;
}
float xAtan(float t) { return xAtan(t, 1.0); }
mat2 xRot(float a) { float c = xCos(a), s = xSin(a); return mat2(c, -s, s, c); }
float hash3i(ivec3 c) {
  uint h = uint(c.x) * 0x8DA6B343u ^ uint(c.y) * 0xD8163841u ^ uint(c.z) * 0xCB1AB31Fu;
  h ^= h >> 15; h *= 0x2C1B3C6Du; h ^= h >> 12; h *= 0x297A2D39u; h ^= h >> 15;
  return float(h >> 8) / 16777216.0;
}
float vnoise3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  ivec3 c = ivec3(i);
  float a = hash3i(c), b = hash3i(c + ivec3(1, 0, 0));
  float cc = hash3i(c + ivec3(0, 1, 0)), d = hash3i(c + ivec3(1, 1, 0));
  float e = hash3i(c + ivec3(0, 0, 1)), g = hash3i(c + ivec3(1, 0, 1));
  float h = hash3i(c + ivec3(0, 1, 1)), k = hash3i(c + ivec3(1, 1, 1));
  return mix(mix(mix(a, b, f.x), mix(cc, d, f.x), f.y), mix(mix(e, g, f.x), mix(h, k, f.x), f.y), f.z);
}
float vnoiseSea(vec2 p, int m) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  ivec2 c = ivec2(i);
  int z0 = c.y & m, z1 = (c.y + 1) & m;
  float a = hash3i(ivec3(c.x, z0, 7)), b = hash3i(ivec3(c.x + 1, z0, 7));
  float cc = hash3i(ivec3(c.x, z1, 7)), d = hash3i(ivec3(c.x + 1, z1, 7));
  return mix(mix(a, b, f.x), mix(cc, d, f.x), f.y);
}
vec3 customCamPos(float a) {
  float w = (camPathShape == 5) ? 1.0 : 0.0;
  vec3 p = vec3(mix(0.7, 2.6, w) * xSin(a) + 0.25 * xSin(3.0 * a + 1.0), camHeight + 0.12 * xSin(2.0 * a + 0.5), 64.0 * a / 6.28318530718);
  if (u_awake > 0.0001) {
    // Layer A wake-up: camera rises & pulls back slightly to frame leaping dolphin arcs
    p.y += u_awake * (0.72 * (1.0 - 0.4 * u_break));
    p.z -= u_awake * 1.8;
  }
  return p;
}
float customCamYaw(float a) { return 0.5 * 3.14159265359 - ((camPathShape == 5) ? 0.24 : 0.07) * xCos(a) - 0.05 * xSin(2.0 * a); }
float customCamRoll(float a) { return 0.02 * xCos(a + 0.4); }
float customCamPitch(float a) { return 0.06 + 0.015 * xSin(2.0 * a + 1.0) + u_awake * (0.045 * (1.0 - 0.5 * u_break)); }
vec3 carveP, carveV;
float carveInv, carveR;
vec2 domeCoords(vec2 fragCoord) { return (fragCoord - 0.5 * u_resolution) / (0.5 * min(u_resolution.x, u_resolution.y)); }
float domeElevK() { return 90.0 / (90.0 - clamp(domeElevation, -45.0, 45.0)); }
vec3 domeDir(vec2 fragCoord) {
  vec2 c = domeCoords(fragCoord);
  if (length(c) < 1e-6) c = vec2(0.0, 1e-6);
  float theta = length(c) * radians(domeFov) * 0.5 * domeElevK();
  float az = xAtan(c.x, -c.y) + radians(domeRotation);
  vec3 d = vec3(xSin(theta) * xSin(az), xCos(theta), xSin(theta) * xCos(az));
  float tl = radians(domeTilt);
  return vec3(d.x, d.y * xCos(tl) - d.z * xSin(tl), d.y * xSin(tl) + d.z * xCos(tl));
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
  float n = max(1.0, floor(float(beatsPerLoop) / 8.0 + 0.5));
  u = fract(u - float(0.45) * laps / (n * 6.28318530718) * xSin(6.28318530718 * fract(ph * n)) + 1.0);
  return u;
}
void camFrame(float ph, out vec3 pos, out vec3 right, out vec3 up, out vec3 fwd, out float roll, out float f, out float a) {
  a = 6.28318530718 * camCycle(ph, float(camSpeed));
  pos = camPathPos(a); float yaw;
  yaw = a + 0.5 * 3.14159265359;
  if ((camPathShape >= 4)) yaw = customCamYaw(a);
  yaw += radians(camLookOffset);
  vec3 shake = camShake * 0.12 * vec3(xSin(6.28318530718 * fract(ph * 7.0)) + 0.5 * xSin(6.28318530718 * fract(ph * 13.0) + 1.0),
                                      xSin(6.28318530718 * fract(ph * 11.0) + 2.0) + 0.5 * xSin(6.28318530718 * fract(ph * 17.0)),
                                      xSin(6.28318530718 * fract(ph * 9.0) + 3.0));
  pos += shake;
  yaw += camShake * 0.03 * xSin(6.28318530718 * fract(ph * 5.0) + 1.0);
  roll = radians(camRoll) + camShake * 0.02 * xSin(6.28318530718 * fract(ph * 6.0) + 2.0);
  if ((camPathShape >= 4)) roll += customCamRoll(a);
  float pitch = xAtan(1.0 - camHeight, 6.0);
  if ((camPathShape >= 4)) pitch = customCamPitch(a);
  fwd = vec3(xCos(pitch) * xCos(yaw), xSin(pitch), xCos(pitch) * xSin(yaw));
  right = normalize(cross(fwd, vec3(0.0, 1.0, 0.0)));
  up = cross(right, fwd);
  f = 0.5 / xTan(radians(camFov) * 0.5);
}
void domeFrame(float ph, out vec3 fwdD, out vec3 rightD) {
  float domeCyc = (0.0 != 0.0) ? fract(camCycle(ph, domeYawLaps()) + 0.0) : camCycle(ph, domeYawLaps());
  float heading = 6.28318530718 * domeCyc + 0.5 * 3.14159265359 + radians(camLookOffset) + camShake * 0.03 * xSin(6.28318530718 * fract(ph * 5.0) + 1.0);
  if ((camPathShape >= 4)) heading = customCamYaw(6.28318530718 * camCycle(ph, float(camSpeed))) + radians(camLookOffset);
  fwdD = vec3(xCos(heading), 0.0, xSin(heading));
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
  uv = xRot(roll) * uv;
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
vec3 P_zen, P_hor, P_band, P_cLit, P_cShade, P_cGlow, P_deep, P_crest, P_sun;
float P_sunSin, P_sunCos, P_bow, P_bowPale, P_seaGlow, P_drop, P_stars;
void setMood() {
  if (mood == 0) {
    P_zen = vec3(0.010, 0.07, 0.50); P_hor = vec3(0.20, 0.45, 0.95); P_band = vec3(0.85, 0.35, 0.70);
    P_cLit = vec3(1.15, 0.62, 0.95); P_cShade = vec3(0.10, 0.18, 0.80); P_cGlow = vec3(1.00, 0.28, 0.70);
    P_deep = vec3(0.000, 0.060, 0.085); P_crest = vec3(0.00, 0.95, 0.80); P_sun = vec3(1.0, 0.95, 0.85);
    P_sunSin = 0.37092; P_sunCos = 0.92866; P_bow = 1.0; P_seaGlow = 0.0; P_drop = 1.4; P_stars = 0.0; P_bowPale = 0.0;
  } else if (mood == 1) {
    P_zen = vec3(0.030, 0.006, 0.16); P_hor = vec3(0.42, 0.08, 0.36); P_band = vec3(1.00, 0.36, 0.14);
    P_cLit = vec3(1.30, 0.42, 0.90); P_cShade = vec3(0.10, 0.04, 0.36); P_cGlow = vec3(1.10, 0.20, 0.85);
    P_deep = vec3(0.000, 0.020, 0.050); P_crest = vec3(0.00, 0.55, 0.62); P_sun = vec3(1.0, 0.55, 0.45);
    P_sunSin = 0.19867; P_sunCos = 0.98007; P_bow = 0.85; P_seaGlow = 0.25; P_drop = 1.0; P_stars = 0.25; P_bowPale = 0.0;
  } else {
    P_zen = vec3(0.002, 0.003, 0.014); P_hor = vec3(0.045, 0.040, 0.095); P_band = vec3(0.13, 0.07, 0.17);
    P_cLit = vec3(0.34, 0.31, 0.48); P_cShade = vec3(0.012, 0.016, 0.055); P_cGlow = vec3(0.30, 0.16, 0.55);
    P_deep = vec3(0.000, 0.010, 0.022); P_crest = vec3(0.00, 0.42, 0.40); P_sun = vec3(0.70, 0.80, 1.00);
    P_sunSin = 0.40776; P_sunCos = 0.91309; P_bow = 0.16; P_seaGlow = 0.5; P_drop = 0.8; P_stars = 1.0; P_bowPale = 0.55;
  }
}
vec3 sunD;
float beatK;
float ampK;
vec4 cycA, cycB;
float cycE;
vec2 cloudDrift;
vec3 cloudEvo;
float starCyc;
float sq(float x) { return x * x; }
vec3 spectrum(float x) {
  x = clamp(x, 0.0, 1.0);
  float r = exp(-sq((x - 0.84) / 0.24)) + 0.35 * exp(-sq((x - 0.02) / 0.10));
  float g = exp(-sq((x - 0.55) / 0.23));
  float b = exp(-sq((x - 0.20) / 0.23));
  return vec3(r, g, b) * smoothstep(0.0, 0.12, x) * smoothstep(1.0, 0.88, x);
}
vec4 rainbow(vec3 rd) {
  float c = -dot(rd, sunD);
  vec3 bow = spectrum((0.78152 - c) / 0.05489);
  bow += 0.32 * spectrum((c - 0.57358) / 0.06965);
  float inside = 0.10 * smoothstep(0.77162, 0.92718, c);
  float alex = (1.0 - smoothstep(0.70091, 0.73135, c)) * smoothstep(0.62251, 0.65606, c);
  float cut = smoothstep(-0.005, 0.04, rd.y);
  bow = mix(bow, vec3(dot(bow, vec3(0.33))), P_bowPale);
  float bowDyn = rainbowStrength * mix(1.0 + 0.34 * u_awake + 0.18 * u_awake * u_drop, 0.22, u_awake * u_break);
  return vec4((bow * 1.6 + inside) * P_bow * bowDyn * cut, alex * cut * min(bowDyn, 1.0));
}
vec3 stars(vec3 rd) {
  vec3 q = rd * 90.0;
  ivec3 c = ivec3(floor(q));
  float h = hash3i(c + ivec3(0, 0, 4093));
  if (h < 0.82) return vec3(0.0);
  vec3 sp = vec3(c) + 0.38 + 0.24 * vec3(hash3i(c + ivec3(1, 7, 0)), hash3i(c + ivec3(3, 0, 11)), hash3i(c + ivec3(0, 5, 2)));
  float d = length(q - sp);
  float fp = clamp(pixelAngle() * 90.0, 0.02, 0.15);
  float re = max(0.04, fp);
  vec3 fq = fract(q);
  float edge = min(min(min(fq.x, 1.0 - fq.x), min(fq.y, 1.0 - fq.y)), min(fq.z, 1.0 - fq.z));
  float a = (1.0 - smoothstep(0.0, re + fp, d)) * (0.04 * 0.04) / (re * re) * smoothstep(0.0, 0.05, edge);
  float tw = 0.6 + 0.4 * sin(6.28318530718 * (starCyc + h * 7.0));
  vec3 tint = mix(vec3(1.0, 0.8, 0.95), vec3(0.75, 0.95, 1.0), hash3i(c + ivec3(9, 9, 9)));
  return tint * a * tw * (h - 0.82) * 30.0;
}
vec3 skyBase(vec3 rd, float bowK) {
  float y = max(rd.y, 0.0);
  float gy = smoothstep(0.0, 0.6, y);
  vec3 c = mix(P_hor, P_zen, gy * (2.0 - gy));
  c += P_band * exp(-y * 14.0) * 0.35;
  float sd = max(dot(rd, sunD), 0.0);
  c += P_sun * (0.30 * pow(sd, 10.0) + 0.06 * sd * sd);
  vec4 rb = rainbow(rd);
  c = c * (1.0 - 0.28 * rb.a * bowK) + rb.rgb * bowK;
  if (P_stars > 0.0 && rd.y > 0.0) c += stars(rd) * P_stars * smoothstep(0.0, 0.25, rd.y);
  return c;
}
vec3 horizonHaze() { return P_hor + P_band * 0.35; }
float cloudField(vec3 p, int oct) {
  vec3 q = vec3(p.x + cloudDrift.x, p.y, p.z + cloudDrift.y) * (1.0 / 75.0);
  float n = 0.54 * vnoise3(q);
  n += 0.28 * vnoise3(q * 2.03 + cloudEvo);
  n += (oct > 2) ? 0.13 * vnoise3(q * 4.1 - cloudEvo.zxy) : 0.065;
  n += (oct > 3) ? 0.06 * vnoise3(q * 8.3 + cloudEvo.yzx) : 0.03;
  float hf = clamp((p.y - 30.0) / (120.0 - 30.0), 0.0, 1.0);
  float thr = mix(0.70, 0.43, cloudDensity) - 0.12 * beatK + 0.20 * hf * hf;
  return clamp((n - thr) * 2.6, 0.0, 1.0) * smoothstep(0.0, 0.07, hf) * smoothstep(1.0, 0.8, hf);
}
vec3 skyCheap(vec3 rd, float bowK) {
  vec3 c = skyBase(rd, bowK);
  if (cloudDensity <= 0.0) return c;
  float y = max(rd.y, 0.0);
  float tt = (0.5 * (30.0 + 120.0) - camHeight) / (y + 0.06);
  float d = cloudField(vec3(rd.x * tt, 0.5 * (30.0 + 120.0) - 4.0, rd.z * tt), 2);
  d = mix(0.25 * cloudDensity, d, smoothstep(0.02, 0.18, y));
  vec3 cc = mix(P_cShade, P_cLit, 0.65) + P_cGlow * 0.3;
  cc = mix(cc, horizonHaze(), 1.0 - exp(-tt / 1600.0));
  return mix(c, cc, clamp(d * 1.4, 0.0, 0.85));
}
int cloudSteps() { return (seaQuality == 0) ? 14 : ((seaQuality == 1) ? 20 : 28); }
vec4 clouds(vec3 ro, vec3 rd, vec2 fragCoord, vec3 skyC) {
  if (rd.y <= 0.003 || cloudDensity <= 0.0) return vec4(0.0, 0.0, 0.0, 1.0);
  float t0 = (30.0 - ro.y) / rd.y, t1 = min((120.0 - ro.y) / rd.y, 2400.0);
  t1 = min(t1, t0 + 760.0);
  if (t1 <= t0) return vec4(0.0, 0.0, 0.0, 1.0);
  int n = cloudSteps();
  int oct = (seaQuality == 2) ? 4 : 3;
  float dt = (t1 - t0) / float(n);
  ivec2 bq = ivec2(floor(fragCoord)) & 3;
  float ign = (float(((bq.x ^ bq.y) & 1) * 8 + (bq.y & 1) * 4 + ((bq.x ^ bq.y) & 2) + ((bq.y >> 1) & 1)) + 0.5) / 16.0;
  float t = t0 + dt * ign;
  vec4 rb = rainbow(rd);
  vec3 acc = vec3(0.0);
  float T = 1.0;
  for (int i = 0; i < min(n, 28); i++) {
    if (T > 0.02) {
      vec3 p = vec3(rd.x * t, ro.y + rd.y * t, rd.z * t);
      float d = cloudField(p, oct);
      if (d > 0.003) {
        float dl = cloudField(p + sunD * 22.0, 2);
        float lit = lightEnabled ? exp(-3.0 * dl) * (0.55 + 0.45 * smoothstep(0.0, 1.0, (p.y - 30.0) / (120.0 - 30.0) + 0.3)) : 0.55;
        float hf = clamp((p.y - 30.0) / (120.0 - 30.0), 0.0, 1.0);
        vec3 c = mix(P_cShade, P_cLit, lit);
        c += P_cGlow * (0.45 + 0.6 * beatK) * d * d * 2.2;
        c += P_zen * 0.35 * hf;
        c += rb.rgb * (0.25 + 0.6 * lit);
        c = mix(c, skyC, 1.0 - exp(-t / 1600.0));
        float a = 1.0 - exp(-d * dt * 0.05);
        acc += T * a * c;
        T *= 1.0 - a;
      }
    }
    t += dt;
  }
  return vec4(acc, T);
}
void wave(vec2 xz, vec2 k, float A, float cyc, float s, float m, inout float h, inout vec2 g) {
  float th = dot(k, xz) - 6.28318530718 * cyc;
  float e = exp(s * (sin(th) - 1.0));
  h += 2.0 * A * (e - m);
  g += 2.0 * A * s * cos(th) * e * k;
}
float waveEnv(vec2 xz) {
  return 0.72 + 0.30 * sin(dot(vec2(0.071, -2.0 * 0.0981747704), xz) - 6.28318530718 * cycE) + 0.18 * sin(dot(vec2(-0.113, -3.0 * 0.0981747704), xz) + 1.3);
}
float seaHeight(vec2 xz, float fadeT) {
  float h = 0.0; vec2 g = vec2(0.0);
  float env = waveEnv(xz) * (1.0 + 0.35 * beatK);
  wave(xz, vec2( 0.195, -5.0 * 0.0981747704), 0.30 * env, cycA.x, 1.3, 0.40, h, g);
  wave(xz, vec2(-0.494, -7.0 * 0.0981747704), 0.19 * env, cycA.y, 1.3, 0.40, h, g);
  wave(xz, vec2( 1.050, -8.0 * 0.0981747704), 0.11 * env, cycA.z, 1.3, 0.40, h, g);
  wave(xz, vec2(-0.321, -19.0 * 0.0981747704), 0.07, cycA.w, 1.3, 0.40, h, g);
  return h * ampK * fadeT;
}
vec3 seaNormal(vec2 xz, float foot, float fadeT, out float hN) {
  float h = 0.0; vec2 g = vec2(0.0);
  float env = waveEnv(xz) * (1.0 + 0.35 * beatK);
  wave(xz, vec2( 0.195, -5.0 * 0.0981747704), 0.30 * env * (1.0 - smoothstep(0.25, 0.8, foot * 0.085)), cycA.x, 1.3, 0.40, h, g);
  wave(xz, vec2(-0.494, -7.0 * 0.0981747704), 0.19 * env * (1.0 - smoothstep(0.25, 0.8, foot * 0.137)), cycA.y, 1.3, 0.40, h, g);
  wave(xz, vec2( 1.050, -8.0 * 0.0981747704), 0.11 * env * (1.0 - smoothstep(0.25, 0.8, foot * 0.204)), cycA.z, 1.3, 0.40, h, g);
  wave(xz, vec2(-0.321, -19.0 * 0.0981747704), 0.07 * (1.0 - smoothstep(0.25, 0.8, foot * 0.29)), cycA.w, 1.3, 0.40, h, g);
  float hBig = h;
  wave(xz, vec2( 2.637, -7.0 * 0.0981747704), 0.045 * (1.0 - smoothstep(0.25, 0.8, foot * 0.43)), cycB.x, 0.9, 0.49, h, g);
  wave(xz, vec2(-3.400, -20.0 * 0.0981747704), 0.030 * (1.0 - smoothstep(0.25, 0.8, foot * 0.63)), cycB.y, 0.9, 0.49, h, g);
  wave(xz, vec2( 2.856, -50.0 * 0.0981747704), 0.018 * (1.0 - smoothstep(0.25, 0.8, foot * 0.91)), cycB.z, 0.9, 0.49, h, g);
  wave(xz, vec2(-3.540, -77.0 * 0.0981747704), 0.011 * (1.0 - smoothstep(0.25, 0.8, foot * 1.33)), cycB.w, 0.9, 0.49, h, g);
  hN = hBig / 0.55;
  g *= ampK * fadeT;
  return normalize(vec3(-g.x, 1.0, -g.y));
}
float heightFade(float t) { return 1.0 - smoothstep(18.0, 110.0, t); }
int seaSteps() { return (seaQuality == 0) ? 12 : ((seaQuality == 1) ? 16 : 24); }
float traceSea(vec3 ro, vec3 rd) {
  if (rd.y >= -0.0005) return 1e5;
  float top = 1.25 * ampK * (1.0 + 0.35 * beatK) + 0.02;
  float tPlane = -ro.y / rd.y;
  float t0 = max((ro.y - top) / -rd.y, 0.0);
  float t1 = min((ro.y + top) / -rd.y, 320.0);
  if (t0 >= 320.0 || ampK <= 0.0) return tPlane;
  int n = seaSteps();
  float ta = t0, tb = t1, fa = 1.0, fb = -1.0;
  bool found = false;
  float fade0 = heightFade(t0);
  fa = ro.y + rd.y * t0 - seaHeight(ro.xz + rd.xz * t0, fade0);
  for (int i = 1; i <= min(n, 24); i++) {
    if (!found) {
      float t = mix(t0, t1, pow(float(i) / float(n), 1.7));
      float f = ro.y + rd.y * t - seaHeight(ro.xz + rd.xz * t, heightFade(t));
      if (f < 0.0) { found = true; tb = t; fb = f; } else { ta = t; fa = f; }
    }
  }
  if (!found) return (t1 >= 320.0) ? tPlane : t1;
  for (int j = 0; j < min(n / 3, 5); j++) {
    float t = ta + (tb - ta) * fa / max(fa - fb, 1e-6);
    float f = ro.y + rd.y * t - seaHeight(ro.xz + rd.xz * t, heightFade(t));
    if (f < 0.0) { tb = t; fb = f; } else { ta = t; fa = f; }
  }
  return ta + (tb - ta) * fa / max(fa - fb, 1e-6);
}
vec3 seaMirror(vec3 r) {
  return mix(P_deep * 0.8 + P_crest * 0.06, horizonHaze(), exp(-abs(r.y) * 7.0));
}
vec3 shadeSea(vec3 p, vec3 rd, float t, float foot, float ring) {
  float fadeT = 1.0 - smoothstep(0.35 * 320.0, 320.0, t);
  float hN;
  vec3 n = seaNormal(p.xz, foot, fadeT, hN);
  float ndv = clamp(dot(n, -rd), 0.0, 1.0);
  float F = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
  vec3 r = reflect(rd, n); r.y = abs(r.y) + 0.001;
  vec3 refl = skyCheap(normalize(r), 0.3);
  float sunLit = max(dot(n, sunD), 0.0);
  float crest = smoothstep(-0.3, 1.0, hN) * fadeT;
  vec3 body = P_deep * (0.35 + 0.9 * sunLit) * (0.6 + 0.4 * smoothstep(-1.0, 0.3, hN));
  body += P_crest * crest * (0.25 + 0.75 * (1.0 - ndv)) * 0.6;
  vec3 col = mix(body, refl * 0.8, F);
  float wh = smoothstep(0.2, 1.2, waveHeight);
  float fn = mix(0.5, vnoiseSea(p.xz * 2.0, 127) * 0.6 + vnoiseSea(p.xz * 4.0 + vec2(3.1, 0.0), 255) * 0.4, 1.0 - smoothstep(0.15, 0.5, foot));
  float foam = smoothstep(0.62, 1.05, hN + 0.35 * fn) * wh * fadeT;
  foam = max(foam, ring);
  vec3 foamC = mix(horizonHaze(), vec3(1.0), 0.6) * 0.9;
  col = mix(col, foamC, clamp(foam, 0.0, 1.0) * 0.85);
  col += P_crest * P_seaGlow * (crest * crest * crest * 0.35 + foam * 0.9);
  if (lightEnabled) col += P_sun * pow(max(dot(normalize(r), sunD), 0.0), 300.0) * 3.0 * fadeT;
  return mix(col, horizonHaze(), 1.0 - exp(-t / 520.0));
}
float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
float sdRoundCone(vec3 p, vec3 a, vec3 b, float r1, float r2) {
  vec3 ba = b - a; float l2 = dot(ba, ba); float rr = r1 - r2; float a2 = l2 - rr * rr; float il2 = 1.0 / l2;
  vec3 pa = p - a; float y = dot(pa, ba); float z = y - l2;
  vec3 xv = pa * l2 - ba * y; float x2 = dot(xv, xv);
  float y2 = y * y * l2; float z2 = z * z * l2;
  float k = sign(rr) * rr * rr * x2;
  if (sign(z) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - r2;
  if (sign(y) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - r1;
  return (sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}
float extrude(float d2, float z, float th) { vec2 w = vec2(d2, abs(z) - th); return min(max(w.x, w.y), 0.0) + length(max(w, 0.0)); }
const vec3 FIN_ROOT = vec3(0.40, -0.10, 0.15);
const vec3 FIN_E1 = vec3(-0.6402, -0.4573, 0.6173);
const vec3 FIN_E2 = vec3(0.7682, -0.3811, 0.5145);
float dolphinShape(vec3 p) {
  vec3 q = vec3(p.x, p.y, p.z * 1.12);
  float d = sdRoundCone(q, vec3(-1.08, 0.02, 0.0), vec3(-0.45, 0.05, 0.0), 0.055, 0.19);
  d = smin(d, sdRoundCone(q, vec3(-0.45, 0.05, 0.0), vec3(0.25, 0.04, 0.0), 0.19, 0.27), 0.08);
  d = smin(d, sdRoundCone(q, vec3(0.25, 0.04, 0.0), vec3(0.70, 0.02, 0.0), 0.27, 0.17), 0.08);
  d = smin(d, length((q - vec3(0.73, 0.07, 0.0)) * vec3(1.0, 1.12, 1.0)) / 1.12 - 0.15, 0.06);
  d = smin(d, sdRoundCone(q, vec3(0.80, -0.02, 0.0), vec3(1.11, -0.045, 0.0), 0.075, 0.034), 0.045);
  float f2 = min(sdRoundCone(vec3(p.x, p.y, 0.0), vec3(0.03, 0.24, 0.0), vec3(-0.17, 0.44, 0.0), 0.13, 0.065),
                 sdRoundCone(vec3(p.x, p.y, 0.0), vec3(-0.17, 0.44, 0.0), vec3(-0.40, 0.65, 0.0), 0.065, 0.012));
  d = smin(d, extrude(f2, p.z, 0.016) - 0.008, 0.05);
  vec3 fr = vec3(p.x, p.y, abs(p.z)) - FIN_ROOT;
  vec3 e3 = cross(FIN_E1, FIN_E2);
  vec3 v = vec3(dot(fr, FIN_E1), dot(fr, FIN_E2), 3.5 * dot(fr, e3));
  d = smin(d, sdRoundCone(v, vec3(0.0), vec3(0.36, -0.03, 0.0), 0.075, 0.022) / 3.5, 0.04);
  vec2 fz = vec2(p.x, abs(p.z));
  float l2 = min(sdRoundCone(vec3(fz, 0.0), vec3(-1.08, 0.02, 0.0), vec3(-1.36, 0.37, 0.0), 0.075, 0.018),
                 sdRoundCone(vec3(fz, 0.0), vec3(-1.02, 0.00, 0.0), vec3(-1.21, 0.30, 0.0), 0.040, 0.035));
  d = smin(d, extrude(l2, p.y - 0.02, 0.016) - 0.008, 0.05);
  return d;
}
float kapL, flexPh, flexA;
float dolphinSDF(vec3 p) {
  float x = p.x;
  p.y += 0.5 * kapL * x * x;
  float w = smoothstep(0.15, -1.35, x);
  p.y += flexA * w * w * xSin(flexPh - 2.4 * x);
  return 0.8 * dolphinShape(p);
}
struct Leap { vec3 O, X, Y, Z; float sc, kap, u, S; vec3 C, H; int sid; };
Leap leapOf(int i, int count, float ph, vec3 camNow) {
  Leap L;
  float bpl = float(beatsPerLoop);
  int nJ = max(1, beatsPerLoop / 8);
  float off = floor(float(i) * 8.0 / float(count) + 0.5);
  float local = ph * bpl - off + 0.75;
  float kf = floor(local / 8.0);
  // Decision 1A & Layer B: lock dolphin leaps to the 4-beat bar with zero mid-air or break teleports
  float uOrig = local - 8.0 * kf;
  float leapPhaseBar = fract(u_barPhase + float(i) * 0.12);
  bool audioMode = u_awake > 0.001;
  L.u = audioMode ? (0.55 + leapPhaseBar * 3.40) : uOrig;
  int k = int(kf) + int(loopIndex()) * nJ;
  int sk = audioMode ? (i * 3 + 1) : (k - nJ * int(floor(float(k) / float(nJ))));
  L.sid = sk * 8 + i;
  float h1 = hash3i(ivec3(sk, i, 11)), h2 = hash3i(ivec3(sk, i, 23)), h3 = hash3i(ivec3(sk, i, 37));
  float h4 = hash3i(ivec3(sk, i, 41)), h5 = hash3i(ivec3(sk, i, 59));
  vec3 anchor;
  if (audioMode) {
    anchor = vec3(camNow.x, 0.0, camNow.z);
  } else {
    float phMid = ph + (4.0 - uOrig) / bpl;
    float c0 = camCycle(phMid, float(camSpeed)), c1 = camCycle(ph, float(camSpeed));
    float dz = 64.0 * (fract(c1 - c0 + 2.5) - 0.5);
    anchor = vec3(customCamPos(6.28318530718 * c0).x, 0.0, camNow.z - dz);
  }
  float az, dist;
  float driftAz = audioMode ? 0.16 * xSin(TAU * fract(ph * 2.0) + float(i) * 2.1) : 0.0;
  float driftDist = audioMode ? 1.4 * xCos(TAU * fract(ph * 2.0) + float(i) * 1.7) : 0.0;
  if ((domeOutput || lensType == LENS_DOME)) {
    az = 6.28318530718 * fract((float(i) + 0.7 * h1) / float(count) + 0.31 * h5) + driftAz;
    dist = 5.0 + 4.5 * h2 + driftDist;
  } else {
    az = clamp(((float(i) + 0.5) / float(count) - 0.5) * 0.85 + (h1 - 0.5) * 0.32 + driftAz, -0.52, 0.52);
    dist = 6.8 + 4.2 * h2 + driftDist;
  }
  vec2 los = vec2(xSin(az), xCos(az));
  vec2 perp = vec2(los.y, -los.x) * ((h3 < 0.5) ? 1.0 : -1.0);
  float tilt = (h4 - 0.5) * 0.9 + (audioMode ? 0.25 * xSin(TAU * fract(ph * 2.0) + float(i)) : 0.0);
  vec2 hd = vec2(perp.x * xCos(tilt) - perp.y * xSin(tilt), perp.x * xSin(tilt) + perp.y * xCos(tilt));
  L.H = vec3(hd.x, 0.0, hd.y);
  L.S = (3.1 + 0.8 * h5) * sqrt(jumpHeight) * ((domeOutput || lensType == LENS_DOME) ? 1.15 : 1.0);
  float leapAmt = u_awake * (1.0 - u_break);
  float H = 2.6 * jumpHeight * (0.85 + 0.3 * h2) * ((domeOutput || lensType == LENS_DOME) ? 1.35 : 1.0) * (1.0 + 0.22 * u_drop) * leapAmt;
  L.C = anchor + vec3(los.x * dist, 0.0, los.y * dist);
  float sLeap = L.S * (2.0 * (L.u - 0.75) / 3.0 - 1.0);
  float sBreak = 1.6 * xSin(TAU * fract(ph * 4.0) + float(i) * 2.094);
  float s = mix(sBreak, sLeap, leapAmt);
  // Decision 1A: submerged when calm (u_awake=0), dorsal fin skimming surface during break, full bar-locked leap in groove
  float yCalmSub = -0.95;
  float yBreakSurf = -0.18 + 0.05 * xSin(TAU * (u_barPhase + float(i) * 0.33));
  float yBase = mix(yCalmSub, yBreakSurf, u_awake);
  float yArc = H * (1.0 - (sLeap / L.S) * (sLeap / L.S));
  float y = mix(yBase, yArc, leapAmt);
  float slope = (-2.0 * H * sLeap / (L.S * L.S)) * leapAmt;
  vec2 tg = normalize(vec2(1.0, slope));
  L.X = normalize(L.H * tg.x + vec3(0.0, tg.y, 0.0));
  L.Z = normalize(cross(L.X, vec3(0.0, 1.0, 0.0)));
  L.Y = cross(L.Z, L.X);
  L.sc = (1.12 + 0.15 * h4) * ((domeOutput || lensType == LENS_DOME) ? 1.3 : 1.0);
  float g2 = 1.0 + slope * slope;
  L.kap = (2.0 * H / (L.S * L.S) / (g2 * sqrt(g2)) * L.sc) * leapAmt;
  L.O = L.C + L.H * s + vec3(0.0, y, 0.0);
  return L;
}
int dolphinSteps() { return (seaQuality == 0) ? 40 : ((seaQuality == 1) ? 52 : 68); }
float traceDolphin(Leap L, vec3 ro, vec3 rd, float tMax, out float cov, out vec3 pl) {
  cov = 0.0; pl = vec3(0.0);
  vec3 rl = ro - L.O;
  vec3 ol = vec3(dot(rl, L.X), dot(rl, L.Y), dot(rl, L.Z)) / L.sc;
  vec3 dl = vec3(dot(rd, L.X), dot(rd, L.Y), dot(rd, L.Z));
  vec3 oc = ol - vec3(-0.1, 0.1, 0.0);
  float b = dot(oc, dl), c = dot(oc, oc) - 1.6 * 1.6, disc = b * b - c;
  if (disc <= 0.0) return 1e5;
  float sq = sqrt(disc);
  float t0 = max(-b - sq, 0.0), t1 = min(-b + sq, tMax / L.sc);
  if (t1 <= t0) return 1e5;
  float pa = pixelAngle();
  float t = t0, best = 1e9, tb = t0;
  bool hit = false;
  int n = dolphinSteps();
  for (int i = 0; i < min(n, 68); i++) {
    if (!hit && t < t1) {
      float d = dolphinSDF(ol + dl * t);
      float fp = pa * t;
      float ratio = d / max(fp, 1e-5);
      if (ratio < best) { best = ratio; tb = t; }
      if (d < 0.25 * fp) hit = true;
      else t += max(d, 0.5 * fp);
    }
  }
  if (!hit && best < 1.5) {
    float lo = max(tb - 0.6 * pa * tb - 0.02, t0), hi = min(tb + 0.6 * pa * tb + 0.02, t1);
    for (int j = 0; j < min(n / 8, 8); j++) {
      float m1 = mix(lo, hi, 0.382), m2 = mix(lo, hi, 0.618);
      float r1 = dolphinSDF(ol + dl * m1) / max(pa * m1, 1e-5), r2 = dolphinSDF(ol + dl * m2) / max(pa * m2, 1e-5);
      if (r1 < r2) hi = m2; else lo = m1;
    }
    float tm = 0.5 * (lo + hi);
    float rm = dolphinSDF(ol + dl * tm) / max(pa * tm, 1e-5);
    if (rm < best) { best = rm; tb = tm; }
  }
  cov = hit ? 1.0 : 1.0 - smoothstep(0.25, 1.25, best);
  pl = ol + dl * tb;
  return tb * L.sc;
}
vec3 shadeDolphin(Leap L, vec3 pl, vec3 rd, float t) {
  float e = max(0.006, 0.75 * pixelAngle() * t / L.sc);
  vec2 k = vec2(1.0, -1.0);
  vec3 nl = k.xyy * dolphinSDF(pl + k.xyy * e) + k.yyx * dolphinSDF(pl + k.yyx * e) +
            k.yxy * dolphinSDF(pl + k.yxy * e) + k.xxx * dolphinSDF(pl + k.xxx * e);
  nl /= max(length(nl), 1e-6);
  vec3 n = L.X * nl.x + L.Y * nl.y + L.Z * nl.z;
  float ndv = clamp(dot(n, -rd), 0.0, 1.0);
  vec3 r = reflect(rd, n);
  vec3 env = mix(seaMirror(r), skyCheap(vec3(r.x, abs(r.y) + 0.001, r.z), 0.8), smoothstep(-0.03, 0.03, r.y));
  float F = mix(0.72, 1.0, pow(1.0 - ndv, 5.0));
  vec3 irid = 0.5 + 0.5 * cos(6.28318530718 * (vec3(0.0, 0.33, 0.67) + 1.1 * (1.0 - ndv) + 0.15 * n.y));
  float rim = smoothstep(0.05, 0.3, ndv);
  vec3 col = env * F * mix(vec3(1.0), 0.15 + 1.7 * irid, chromeTint * rim);
  if (lightEnabled) {
    float sr = max(dot(r, sunD), 0.0);
    col += P_sun * (10.0 * pow(sr, 120.0) + 0.6 * pow(sr, 20.0));
  }
  return col;
}
float splashRing(vec2 xz, vec2 B, float age, float foot) {
  if (age < 0.0 || age > 3.5) return 0.0;
  float dd = length(xz - B);
  float rad = 0.45 + 1.7 * sqrt(age);
  float w = max(0.07 + 0.06 * age, foot);
  float life = (1.0 - age / 3.5) * (1.0 - age / 3.5);
  float ring = exp(-sq((dd - rad) / w)) * life;
  float foamPatch = smoothstep(rad * 0.9, 0.0, dd) * exp(-age * 1.6);
  return (ring * 0.6 + foamPatch * 0.8) * splashAmount * smoothstep(0.0, 0.12, age);
}
void droplet(vec3 ro, vec3 rd, float tLim, vec3 P, vec3 V, float r, float alive, vec3 dropC, inout vec3 col) {
  vec3 sg = -V * 0.02;
  vec3 w = P - ro;
  float bb = dot(rd, sg), cc = dot(sg, sg), dd = dot(rd, w), ee = dot(sg, w);
  float sp = clamp((dd * bb - ee) / max(cc, 1e-6), 0.0, 1.0);
  vec3 Q = P + sg * sp;
  vec3 v = Q - ro;
  float tc = dot(v, rd);
  if (tc < 0.5 || tc > tLim || alive <= 0.0) return;
  float d = length(v - rd * tc);
  float fp = pixelAngle() * tc;
  float re = max(r, fp);
  float a = (1.0 - smoothstep(re - 0.5 * fp, re + fp, d)) * (r * r) / (re * re) * alive;
  col = mix(col, dropC, clamp(a, 0.0, 1.0));
}
int dropCount() { return (seaQuality == 0) ? 18 : 24; }
void splashDrops(vec3 ro, vec3 rd, float tLim, vec3 B, vec3 H, float age, int sid, bool exitSplash, vec3 dropC, inout vec3 col) {
  if (age < 0.0 || age > 2.2 || splashAmount <= 0.0) return;
  vec3 oc = ro - (B + vec3(0.0, 1.3, 0.0));
  float b = dot(oc, rd), c = dot(oc, oc) - 10.0, disc = b * b - c;
  if (disc <= 0.0 || -b + sqrt(disc) < 0.0) return;
  float ts = age * 0.47;
  float up = exitSplash ? 2.6 : 3.4;
  for (int j = 0; j < min(dropCount(), 24); j++) {
    float ha = hash3i(ivec3(sid, j, exitSplash ? 3 : 5)), hb = hash3i(ivec3(sid, j, exitSplash ? 13 : 15));
    float ang = 6.28318530718 * (float(j) + 0.6 * ha) / float(dropCount());
    float tt = ts - 0.06 * hb;
    float vo = 0.5 + 0.8 * ha;
    vec3 P = B + vec3(cos(ang) * (0.32 + vo * tt), (up + 1.6 * hb) * tt - 4.9 * tt * tt, sin(ang) * (0.32 + vo * tt));
    float alive = smoothstep(0.0, 0.04, tt) * smoothstep(-0.05, 0.12, P.y) * min(splashAmount, 1.0);
    vec3 V = vec3(cos(ang) * vo, (up + 1.6 * hb) - 9.8 * tt, sin(ang) * vo);
    droplet(ro, rd, tLim, P, V, 0.012 + 0.012 * hb, alive * 0.8, dropC, col);
  }
  if (exitSplash) {
    for (int j = 0; j < min(dropCount() / 3, 8); j++) {
      float ha = hash3i(ivec3(sid, j, 21)), hb = hash3i(ivec3(sid, j, 29));
      float tt = ts - 0.05 * float(j) - 0.03 * ha;
      vec3 P = B + H * (2.2 + 1.2 * hb) * tt + vec3((ha - 0.5) * 0.4, (3.6 + 1.2 * ha) * tt - 4.9 * tt * tt, (hb - 0.5) * 0.4);
      float alive = smoothstep(0.0, 0.04, tt) * smoothstep(-0.05, 0.12, P.y) * min(splashAmount, 1.0);
      vec3 V = H * (2.2 + 1.2 * hb) + vec3(0.0, (3.6 + 1.2 * ha) - 9.8 * tt, 0.0);
      droplet(ro, rd, tLim, P, V, 0.010 + 0.010 * hb, alive * 0.8, dropC, col);
    }
  }
}
vec4 renderScene(vec2 fragCoord, float ph) {
  vec3 ro, rd;
  camera(ph, fragCoord, ro, rd);
  float cover = (domeOutput || lensType == LENS_DOME) ? domeCover(fragCoord) : 1.0;
  if ((domeOutput || lensType == LENS_DOME) && cover <= 0.0) return vec4(vec3(0.0), 40.0);
  setMood();
  float grooveAct = u_awake * (1.0 - u_break);
  beatK = (u_awake > 0.0001) ? grooveAct * (0.42 * u_beat + 0.32 * u_drop) : beatPulse(ph);
  ampK = 0.85 * waveHeight * (1.0 + grooveAct * 0.28 * u_bass - u_awake * u_break * 0.72);
  sunD = normalize(vec3(0.21823 * P_sunCos, P_sunSin, -0.97590 * P_sunCos));
  float bq = float(beatsPerLoop) / 32.0 * waveSpeed;
  cycA = vec4(freeCycle(ph, 5.66 * bq), freeCycle(ph, 6.94 * bq), freeCycle(ph, 8.47 * bq), freeCycle(ph, 10.2 * bq));
  cycB = vec4(freeCycle(ph, 12.4 * bq), freeCycle(ph, 14.9 * bq), freeCycle(ph, 17.9 * bq), freeCycle(ph, 21.7 * bq));
  cycE = freeCycle(ph, 2.0 * bq);
  float cd = 6.28318530718 * freeCycle(ph, 1.0), ce2 = 6.28318530718 * freeCycle(ph, 2.0);
  cloudDrift = vec2(22.0 * sin(cd), 22.0 * (1.0 - cos(cd)));
  cloudEvo = 0.8 * vec3(sin(ce2), cos(ce2), sin(ce2 + 2.1));
  starCyc = freeCycle(ph, 3.0);
  float pa = pixelAngle();
  vec3 camNow = customCamPos(6.28318530718 * camCycle(ph, float(camSpeed)));
  camNow.z = ro.z;
  float tW = traceSea(ro, rd);
  bool sea = tW < 1e4;
  vec3 pW = ro + rd * tW;
  float footW = pa * tW / max(-rd.y, 0.04);
  vec3 dropC = (horizonHaze() * 0.5 + vec3(0.9)) * P_drop + P_crest * P_seaGlow * 1.2;
  float tD = 1e5, covD = 0.0;
  vec3 colD = vec3(0.0);
  float ring = 0.0;
  int count = clamp(dolphinCount, 1, 5);
  vec3 dropCol = vec3(0.0);
  float dropA = 0.0;
  for (int i = 0; i < min(count, 5); i++) {
    Leap L = leapOf(i, count, ph, camNow);
    vec3 exitP = L.C - L.H * L.S, entryP = L.C + L.H * L.S;
    if (sea && grooveAct > 0.01) {
      float ringFade = smoothstep(3.95, 3.80, L.u);
      ring = max(ring, grooveAct * ringFade * max(splashRing(pW.xz, exitP.xz, L.u - 0.75, footW), splashRing(pW.xz, entryP.xz, L.u - 3.75, footW)));
    }
    if (L.u < 4.5 && u_awake > 0.01) {
      kapL = L.kap; flexPh = 6.28318530718 * L.u * 1.25; flexA = mix(0.11, 0.05, smoothstep(0.55, 0.95, L.u) * (1.0 - smoothstep(3.55, 3.95, L.u)));
      float cv; vec3 pl;
      float wl = 0.75 * pa * tW / max(-rd.y, 0.02);
      float t = traceDolphin(L, ro, rd, sea ? tW + 2.0 * wl : 1e4, cv, pl);
      if (sea) cv *= smoothstep(-wl, wl, tW - t);
      if (cv > 0.0 && t < tD) {
        tD = t; covD = cv; colD = shadeDolphin(L, pl, rd, t);
        if (cv < 1.0) colD = mix(colD, mix(seaMirror(rd), skyCheap(vec3(rd.x, abs(rd.y) + 0.001, rd.z), 0.8), smoothstep(-0.03, 0.03, rd.y)), 0.5 * (1.0 - cv * cv));
      }
    }
  }
  vec3 col;
  float depth;
  if (sea) {
    col = shadeSea(pW, rd, tW, footW, ring);
    depth = -min(tW, 40.0 * 0.99);
  } else {
    vec3 skyC = skyBase(rd, 1.0);
    vec4 cl = clouds(ro, rd, fragCoord, skyC);
    col = skyC * cl.a + cl.rgb;
    depth = 40.0;
  }
  col = mix(col, colD, covD);
  if (covD > 0.5) depth = min(tD, 40.0 * 0.99);
  float tLim = min(sea ? tW : 1e4, (covD > 0.5) ? tD : 1e4);
  if (grooveAct > 0.01) {
    for (int i = 0; i < min(count, 5); i++) {
      Leap L = leapOf(i, count, ph, camNow);
      vec3 exitP = L.C - L.H * L.S, entryP = L.C + L.H * L.S;
      splashDrops(ro, rd, tLim, exitP, L.H, L.u - 0.75, L.sid * 2, true, dropC, col);
      splashDrops(ro, rd, tLim, entryP, L.H, L.u - 3.75, L.sid * 2 + 1, false, dropC, col);
    }
  }
  // Layer C break: soft pastel mist settles near horizon
  if (u_awake * u_break > 0.005) {
    float mist = exp(-abs(rd.y) * 9.0) * 0.42 * u_awake * u_break;
    col = mix(col, horizonHaze() * 0.78, mist);
  }
  if (paletteVariant > 0.0) col = colorTurn(col, 6.28318530718 * paletteVariant);
  if (u_awake > 0.0001) {
    col = colorTurn(col, u_awake * (0.14 + 0.14 * sin(TAU * u_phrase) - 0.12 * u_break));
  }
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
