#version 300 es
// EMBER TUNDRA — standalone WebGL2 background for the portfolio.
// A slow flight over a snowy tundra valley: rolling hills, ruined huts, a low orange sun with its ice halo, wind-blown snow lines.
// Exported from ShaderPusher look "ember-tundra-dither" (v1, preset "start"), 2026-12-06.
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
#define LOOP_SECONDS   48.0            // one lap of the camera = one seamless loop (original: 32 s at 120 BPM)
#define VIRTUAL_WIDTH  512.0            // dither grid: the picture is built on a grid this many "big pixels" wide (higher = finer grain)
#define MOUSE_PARALLAX 1.0              // 0 = ignore u_mouse
#define TAU 6.28318530718
#define PI  3.14159265359

// ---- Frozen parameters (preset "start") ---------------------------------------------------------------------------------
const int   styleMode = 0;            // 0 Frost Ember (default) · 1 Pink Dawn · 2 Moss · 3 Blood · 4 Aurora Night
const int   speed = 2;                // wind / streak cycles per loop
const float hillHeight = 0.6;
const float scale = 1.0;              // hut size
const float sunHeight = 0.25;
const float sunSize = 1.0;
const float snowDrift = 0.6;          // wind-blown snow lines
const float energy = 0.5;
const float paletteVariant = 0.0;
const bool  lightEnabled = true;

// ---- Small replacements for the shared chain of the original ----------------------------------------------------------------
float pixelAngleNow = 0.0;                                           // angle covered by one pixel (set once per pixel by camera())
float pixelAngle() { return pixelAngleNow; }
float contactEps(float t) { return clamp(0.5 * t * pixelAngle(), 0.0002, 0.02); }
// Size of one virtual pixel, in canvas pixels (one dither cell = one big pixel; the original used the PS1-style Retro layer at 256..512 wide).
float pixelCell() { return max(floor(max(u_resolution.x, u_resolution.y) / VIRTUAL_WIDTH + 0.5), 1.0); }
vec3 srgbToLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 linearToSrgb(vec3 c) { c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
// Focal factor: the vertical field of view is kept on landscape screens; on a portrait phone the view widens (never below x0.62)
// so the horizon does not turn into a narrow slit.
float fovFit() { return clamp(u_resolution.x / u_resolution.y * 1.25, 0.62, 1.0); }
vec2 mouse01() { return (u_mouse.x == 0.0 && u_mouse.y == 0.0) ? vec2(0.5) : clamp(u_mouse, 0.0, 1.0); }
vec3 audioHueShift(vec3 col, float ang) {
  if (abs(ang) < 0.0001) return col;
  float c = cos(ang), s = sin(ang);
  vec3 k = vec3(0.57735027);
  return clamp(col * c + cross(k, col) * s + k * dot(k, col) * (1.0 - c), 0.0, 1.0);
}
// 5 bits per channel with a PS1-style 4x4 ordered dither, on display values 0..1 (palette keys sit in the middle of a 5-bit bin).
vec3 quantize5bit(vec3 col, vec2 v) {
  const mat4 ps1 = mat4(-4.0, 2.0, -3.0, 3.0,  0.0, -2.0, 1.0, -1.0,  -3.0, 3.0, -4.0, 2.0,  1.0, -1.0, 0.0, -2.0);
  ivec2 i = ivec2(mod(v, 4.0));
  float d = ps1[i.x][i.y];
  vec3 c = clamp(floor(col * 255.0 + 0.5) + d, 0.0, 255.0);
  return floor(c / 8.0) / 31.0;
}

#define CELL 40.0                                                   // one hut at most per cell of this size (world units)
#define ZCELLS 8                                                    // the land repeats every ZCELLS cells along the flight (power of 2)
#define TUNDRA_FAR 380.0                                            // the land melts into the horizon before this distance
#define KZ (TAU / (CELL * float(ZCELLS)))                           // one wave per world period along z
#define ROOF 0.8                                                    // slope of the gable roofs
#define LANE 10.0                                                   // the huts stay this far from the flight line (plus their own radius)

// Whole-number hash (same bits on every GPU, P17).
uint hashU(ivec2 c, uint salt) {
  uint h = uint(c.x + 32768) * 0x9E3779B1u ^ uint(c.y + 32768) * 0x85EBCA77u ^ salt * 0xC2B2AE3Du;
  h ^= h >> 15; h *= 0x2C1B3C6Du; h ^= h >> 12; h *= 0x297A2D39u; h ^= h >> 15;
  return h;
}
float u10(uint h, int k) { return float((h >> uint(10 * k)) & 1023u) / 1024.0; }   // three 10-bit numbers per hash

// ---- Style ------------------------------------------------------------------------------------------------------------------
float gTones, gSkyTop, gSkyHor, gSkyFall, gSkyLight, gSkyLightMin, gHalo, gHaloK, gShade, gSnow, gLitGain, gLitBias, gSnowLight;
float gHaze, gWall, gWallLit, gWin, gElAdd, gSunScale, gSunV, gSunLight, gSunBand, gRing, gStreak, gCirrus, gRange, gAurora, gFoot, gHill;
bool gStars, gPatchy;
void setStyle() {
  // Frost Ember: cold blue snow, the low orange sun at the end of the valley, an ice halo, long blue shadows
  gTones = 5.0; gSkyTop = 0.07; gSkyHor = 0.62; gSkyFall = 3.6; gSkyLight = 1.0; gSkyLightMin = 0.0; gHalo = 0.26; gHaloK = 6.0;
  gShade = 0.21; gSnow = 0.96; gLitGain = 2.5; gLitBias = 0.0; gSnowLight = 0.8;
  gHaze = 0.0042; gWall = 0.11; gWallLit = 0.24; gWin = 0.0;
  gElAdd = 0.0; gSunScale = 1.0; gSunV = 1.0; gSunLight = 1.0; gSunBand = 0.0; gRing = 0.11; gStreak = 0.34; gCirrus = 0.13; gRange = 0.62; gAurora = 0.0;
  gStars = false; gPatchy = false;
  if (styleMode == 1) {            // Pink Dawn: lilac snow, a big sun a little higher, thick pink mist in the hollows, strong sky streaks
    gSkyTop = 0.40; gSkyHor = 0.90; gSkyFall = 2.6; gHalo = 0.16; gHaloK = 3.0; gSkyLightMin = 0.25;
    gShade = 0.34; gSnow = 0.94; gLitGain = 2.0; gSnowLight = 0.6;
    gHaze = 0.0085; gWall = 0.10; gWallLit = 0.30;
    gElAdd = 5.0; gSunScale = 1.7; gRing = 0.0; gStreak = 0.22; gCirrus = 0.22; gRange = 0.88;
  } else if (styleMode == 2) {     // Moss: dust-green ground, snow only in patches and lines, flat overcast sky, pale disc, heavy mist
    gTones = 4.0; gSkyTop = 0.55; gSkyHor = 0.82; gSkyFall = 3.0; gSkyLightMin = 1.0; gHalo = 0.10; gHaloK = 9.0;
    gShade = 0.16; gSnow = 0.90; gLitGain = 2.2; gSnowLight = 0.0;
    gHaze = 0.0075; gWall = 0.0; gWallLit = 0.18;
    gElAdd = 9.0; gSunScale = 0.8; gSunV = 1.0; gRing = 0.0; gStreak = 0.45; gCirrus = -0.14; gRange = 0.84; gPatchy = true;
  } else if (styleMode == 3) {     // Blood: red and black, a huge ember sun half set behind the range, black fog, crests and windows glow
    gTones = 4.0; gSkyTop = 0.0; gSkyHor = 0.50; gSkyFall = 13.0; gHalo = 0.34; gHaloK = 4.5;
    gShade = 0.0; gSnow = 0.62; gLitGain = 3.2; gLitBias = 0.36; gSnowLight = 1.0;
    gHaze = 0.004; gWall = 0.0; gWallLit = 0.12; gWin = 0.85;
    gElAdd = -4.5; gSunScale = 2.4; gSunV = 0.92; gSunBand = 0.5; gRing = 0.0; gStreak = 0.55; gCirrus = 0.0; gRange = 0.0;
  } else if (styleMode == 4) {     // Aurora Night: black land, green aurora ribbons and their sheen on the snow, stars, a small moon
    gSkyTop = 0.0; gSkyHor = 0.15; gSkyFall = 7.0; gSkyLight = 0.0; gHalo = 0.14; gHaloK = 16.0;
    gShade = 0.0; gSnow = 0.48; gLitGain = 2.6; gLitBias = 0.55; gSnowLight = 0.0;
    gHaze = 0.004; gWall = 0.0; gWallLit = 0.10; gWin = 0.75;
    gElAdd = 15.0; gSunScale = 0.42; gSunLight = 0.0; gRing = 0.05; gStreak = 0.30; gCirrus = 0.0; gRange = 0.0; gAurora = 0.85;
    gStars = true;
  }
  gHaze *= mix(0.35, 2.2, energy);
  gHill = 30.0 * hillHeight;
}
// Palette key from 5-bit channel numbers (0..31): the middle of a 15-bit bin, exact black and exact white kept.
vec3 k5(float r, float g, float b) {
  vec3 m = vec3(r, g, b);
  return (8.0 * m + 4.0 - 4.0 * step(m, vec3(0.5)) + 3.0 * step(vec3(30.5), m)) / 255.0;
}
vec3 landKey(int i) {                                               // sRGB, darkest first: the land (snow, shadows, far sky)
  if (styleMode == 1) return (i == 0) ? k5(4.0, 2.0, 9.0) : (i == 1) ? k5(11.0, 8.0, 20.0) : (i == 2) ? k5(19.0, 16.0, 28.0) : (i == 3) ? k5(27.0, 24.0, 31.0) : vec3(1.0);
  if (styleMode == 2) return (i == 0) ? k5(1.0, 3.0, 2.0) : (i == 1) ? k5(6.0, 10.0, 5.0) : (i == 2) ? k5(13.0, 17.0, 8.0) : k5(22.0, 24.0, 13.0);
  if (styleMode == 3) return (i == 0) ? vec3(0.0) : (i == 1) ? k5(7.0, 0.0, 0.0) : (i == 2) ? k5(18.0, 0.0, 1.0) : k5(31.0, 4.0, 2.0);
  if (styleMode == 4) return (i == 0) ? vec3(0.0) : (i == 1) ? k5(0.0, 3.0, 8.0) : (i == 2) ? k5(1.0, 9.0, 15.0) : (i == 3) ? k5(9.0, 20.0, 25.0) : k5(26.0, 30.0, 31.0);
  return (i == 0) ? k5(1.0, 2.0, 7.0) : (i == 1) ? k5(4.0, 9.0, 19.0) : (i == 2) ? k5(11.0, 19.0, 28.0) : (i == 3) ? k5(23.0, 28.0, 31.0) : vec3(1.0);
}
vec3 lightKey(int i) {                                              // the light (sun glow, lit snow, windows, aurora)
  if (styleMode == 1) return (i == 0) ? k5(9.0, 2.0, 9.0) : (i == 1) ? k5(22.0, 5.0, 13.0) : (i == 2) ? k5(31.0, 11.0, 16.0) : (i == 3) ? k5(31.0, 21.0, 19.0) : k5(31.0, 30.0, 24.0);
  if (styleMode == 2) return (i == 0) ? k5(6.0, 8.0, 8.0) : (i == 1) ? k5(14.0, 17.0, 16.0) : (i == 2) ? k5(23.0, 26.0, 24.0) : k5(31.0, 31.0, 29.0);
  if (styleMode == 3) return (i == 0) ? vec3(0.0) : (i == 1) ? k5(9.0, 0.0, 0.0) : (i == 2) ? k5(22.0, 1.0, 0.0) : k5(31.0, 9.0, 3.0);
  if (styleMode == 4) return (i == 0) ? vec3(0.0) : (i == 1) ? k5(0.0, 7.0, 4.0) : (i == 2) ? k5(2.0, 17.0, 8.0) : (i == 3) ? k5(9.0, 28.0, 14.0) : k5(25.0, 31.0, 21.0);
  return (i == 0) ? k5(5.0, 1.0, 6.0) : (i == 1) ? k5(17.0, 5.0, 5.0) : (i == 2) ? k5(30.0, 13.0, 3.0) : (i == 3) ? k5(31.0, 24.0, 11.0) : k5(31.0, 31.0, 25.0);
}

// ---- Dither: (value, light) → one flat tone of the style (Bayer 4×4 on the virtual pixel grid) --------------------------------
float bayer4(vec2 cell) {
  ivec2 c = ivec2(cell) & 3;
  int x = c.x, xy = c.x ^ c.y;
  return (float(((xy & 1) << 3) | ((x & 1) << 2) | (xy & 2) | ((x & 2) >> 1)) + 0.5) / 16.0;
}
vec3 ditherPalette(vec2 vw, vec2 fragCoord) {
  float cellPx = pixelCell();
  vec2 cell = floor(fragCoord / cellPx);
  float thr = bayer4(cell), thrL = bayer4(cell + vec2(1.0, 2.0));
  float x = pow(clamp(vw.x, 0.0, 1.0), exp2(-1.2 * paletteVariant));
  float g = x * (gTones - 1.0) + thr - 0.5;
  float lvl = clamp(floor(g) + smoothstep(0.47, 0.53, fract(g)), 0.0, gTones - 1.0);   // rounding softened over 6 % of a tone (P18)
  int i = int(min(floor(lvl), gTones - 2.0));
  float f = lvl - float(i);
  float m = smoothstep(thrL - 0.03, thrL + 0.03, vw.y);              // which ramp: the same lattice, shifted
  return mix(mix(landKey(i), landKey(i + 1), f), mix(lightKey(i), lightKey(i + 1), f), m);
}

// ---- The land: a height field, low in the valley of the flight (|x| < 8), full hills from |x| = 80 ----------------------------
float terrain(vec2 p) {
  float m = 0.07 + 0.93 * smoothstep(8.0, 62.0, abs(p.x));
  float a = sin(p.x * 0.043 + 1.8 * sin(KZ * 2.0 * p.y + 0.5));
  float b = sin(KZ * 3.0 * p.y + p.x * 0.027 + 1.7);
  float c = sin(p.x * 0.105 - KZ * 5.0 * p.y + 0.9);
  float h = gHill * m * (0.50 + 0.27 * a + 0.17 * b + 0.06 * c);
  float grooveAct = u_awake * (1.0 - u_break);
  if (grooveAct > 0.001) {
    float ripple = sin(p.x * 0.055 + KZ * 4.0 * p.y - TAU * u_barPhase);
    h *= 1.0 + grooveAct * (0.075 * u_bass + 0.05 * u_drop) * ripple;
  }
  return h;
}
vec3 terrainNormal(vec2 p, float e) {
  return normalize(vec3(terrain(p - vec2(e, 0.0)) - terrain(p + vec2(e, 0.0)), 2.0 * e, terrain(p - vec2(0.0, e)) - terrain(p + vec2(0.0, e))));
}
// Short march: the step follows the height above the land (slope bound), the hit is the sign change, refined twice (no threshold).
// Returns the distance, or -1 (sky, or beyond tMax). tNear / cov: where the ray grazed a crest before that, and how much of the
// pixel footprint (gFoot) the crest covers there: the caller lays the crest over the pixel with that weight (P35, P18).
float marchTerrain(vec3 ro, vec3 rd, float tMax, int steps, out float tNear, out float cov) {
  float k = 1.0 / (0.045 * gHill + 0.08 + max(-rd.y, 0.0));
  float t = 0.0, tp = 0.0, d = 1.0, dp = 1.0, rPrev = 1e9, rBest = 1e9;
  bool hit = false;
  tNear = 0.0; cov = 0.0;
  for (int i = 0; i < 72; i++) {
    if (i >= steps) break;
    vec3 p = ro + rd * t;
    d = p.y - terrain(p.xz);
    if (d < 0.0) { hit = true; break; }
    float r = d / max(t * gFoot, 1e-4);
    if (r > rPrev && rPrev < rBest) { rBest = rPrev; tNear = tp; }
    rPrev = r;
    if (t > tMax || (rd.y > 0.0 && p.y > (u_awake > 0.0001 ? gHill * 1.15 : gHill))) break;
    tp = t; dp = d;
    t += max(d * k, 0.01 * t + 0.05);
  }
  cov = clamp(1.0 - rBest, 0.0, 1.0);
  if (!hit) return -1.0;
  for (int j = 0; j < 2; j++) {                                     // secant between the last point above and the first below
    float tm = tp + (t - tp) * dp / max(dp - d, 1e-6);
    vec3 p = ro + rd * tm;
    float dm = p.y - terrain(p.xz);
    if (dm < 0.0) { t = tm; d = dm; } else { tp = tm; dp = dm; }
  }
  return tp + (t - tp) * dp / max(dp - d, 1e-6);
}

// ---- Huts: one ruin per cell at most. Local frame: ridge along z, walls |x| ≤ hs.x, |z| ≤ hs.z, eaves at hs.y, a tilted cut ---
// takes one top corner away (the collapsed end of the roof). cs = (cos, sin) of the turn around y; ctr.y = the ground under the hut.
bool cellHut(ivec2 c, out vec3 ctr, out vec3 hs, out vec2 cs, out vec4 cut) {
  ivec2 wc = ivec2(c.x & 15, c.y & (ZCELLS - 1));
  uint a = hashU(wc, 3u);
  bool lane = (c.x == 0 || c.x == -1);
  ctr = vec3(0.0); hs = vec3(0.0); cs = vec2(1.0, 0.0); cut = vec4(0.0);
  if (scale < 0.05 || u10(a, 0) > (lane ? 0.5 : 0.22)) return false;
  uint b = hashU(wc, 4u);
  float sz = min(((u10(a, 1) < 0.34) ? 2.1 : 1.0) * scale * (0.85 + 0.3 * u10(a, 2)), 2.5);   // a third are much bigger
  hs = vec3(2.5, 2.7, 3.4 + 1.0 * u10(b, 0)) * sz;
  float r = length(hs.xz);
  float lo = r + 1.0, hi = CELL - r - 1.0;
  if (c.x == 0) lo = LANE + r;
  if (c.x == -1) hi = CELL - LANE - r;
  vec2 xz = vec2(float(c.x) * CELL + mix(lo, hi, u10(b, 1)), float(c.y) * CELL + mix(r + 1.0, CELL - r - 1.0, u10(b, 2)));
  ctr = vec3(xz.x, terrain(xz), xz.y);
  uint e = hashU(wc, 5u);
  float kt = (u10(e, 0) - 0.5) * 1.7;
  cs = vec2(1.0, kt) * inversesqrt(1.0 + kt * kt);
  vec3 n = normalize(vec3((u10(e, 1) < 0.5) ? 0.5 : -0.5, 0.8, ((e >> 31) == 0u) ? 0.45 : -0.45));
  cut = vec4(n, dot(n, vec3(sign(n.x) * hs.x * 0.1, hs.y * (0.6 + 0.6 * u10(e, 2)), sign(n.z) * hs.z * 0.2)));
  return true;
}
void clipHalf(vec3 n, float c, vec3 o, vec3 d, inout float tN, inout float tF, inout vec3 nl) {   // keep n·p ≤ c
  float dn = dot(n, d), num = c - dot(n, o);
  if (abs(dn) < 1e-6) { if (num < 0.0) tF = -1e9; return; }
  float tt = num / dn;
  if (dn > 0.0) tF = min(tF, tt);
  else if (tt > tN) { tN = tt; nl = n; }
}
// Ray against one hut, in its local frame. Returns the entry distance (or -1), the local normal and the exit distance.
float hitHut(vec3 o, vec3 d, vec3 hs, vec4 cut, out vec3 nl, out float tF) {
  vec2 inv = 1.0 / d.xz;
  vec2 t1 = (-hs.xz - o.xz) * inv, t2 = (hs.xz - o.xz) * inv;
  vec2 tn = min(t1, t2), tf = max(t1, t2);
  float tN = max(tn.x, tn.y);
  tF = min(tf.x, tf.y);
  nl = (tn.x > tn.y) ? vec3(-sign(d.x), 0.0, 0.0) : vec3(0.0, 0.0, -sign(d.z));
  float il = inversesqrt(1.0 + ROOF * ROOF);
  clipHalf(vec3(ROOF, 1.0, 0.0) * il, (hs.y + ROOF * hs.x) * il, o, d, tN, tF, nl);
  clipHalf(vec3(-ROOF, 1.0, 0.0) * il, (hs.y + ROOF * hs.x) * il, o, d, tN, tF, nl);
  clipHalf(cut.xyz, cut.w, o, d, tN, tF, nl);
  return (tN < tF && tN > 0.0) ? tN : -1.0;
}
// Grid walk along the ray: the first hut before tMax (or -1), `steps` cells at most. chord = length of the ray inside the hut: it
// falls to 0 on the silhouette, so the caller fades the edge over one pixel (P35, no hit / miss coin toss between GPUs, P18).
// lp = the hit point in the hut frame (y above its ground), nl = local normal, nor = world normal, hh = (half sizes, a number).
float traceHuts(vec3 ro, vec3 rd, float tMax, int steps, out vec3 nor, out float chord, out vec3 lp, out vec3 nl, out vec4 hh) {
  nor = vec3(0.0, 1.0, 0.0); chord = 0.0; lp = vec3(0.0); nl = vec3(0.0, 1.0, 0.0); hh = vec4(1.0);
  vec3 d = vec3(abs(rd.x) < 1e-5 ? 1e-5 : rd.x, rd.y, abs(rd.z) < 1e-5 ? 1e-5 : rd.z);
  vec2 inv = 1.0 / d.xz;
  vec2 cf = floor(ro.xz / CELL);
  ivec2 c = ivec2(cf);
  ivec2 stp = ivec2(d.x > 0.0 ? 1 : -1, d.z > 0.0 ? 1 : -1);
  vec2 tDelta = abs(CELL * inv);
  vec2 tSide = ((cf + max(vec2(stp), 0.0)) * CELL - ro.xz) * inv;
  float tCell = 0.0;
  for (int i = 0; i < 14; i++) {
    if (i >= steps || tCell > tMax) break;
    if (ro.y + d.y * tCell > gHill + 20.0 && d.y > 0.0) break;      // above every roof and rising
    vec3 ctr, hs;
    vec2 cs;
    vec4 cut;
    if (cellHut(c, ctr, hs, cs, cut)) {
      vec3 q = ro - ctr;
      vec3 o = vec3(cs.x * q.x + cs.y * q.z, q.y, cs.x * q.z - cs.y * q.x);
      vec3 dl = vec3(cs.x * d.x + cs.y * d.z, d.y, cs.x * d.z - cs.y * d.x);
      dl.x = abs(dl.x) < 1e-5 ? 1e-5 : dl.x;
      dl.z = abs(dl.z) < 1e-5 ? 1e-5 : dl.z;
      float tF;
      vec3 n;
      float tN = hitHut(o, dl, hs, cut, n, tF);
      if (tN > 0.0 && tN < tMax) {
        nl = n; lp = o + dl * tN; chord = tF - tN;
        nor = vec3(cs.x * n.x - cs.y * n.z, n.y, cs.x * n.z + cs.y * n.x);
        hh = vec4(hs, float(hashU(ivec2(c.x & 15, c.y & (ZCELLS - 1)), 6u) & 3u));
        return tN;
      }
    }
    if (tSide.x < tSide.y) { tCell = tSide.x; tSide.x += tDelta.x; c.x += stp.x; }
    else { tCell = tSide.y; tSide.y += tDelta.y; c.y += stp.y; }
  }
  return -1.0;
}

// ---- Wind-blown snow lines on the ground: 64 rows per world period, each a long tapering streak that runs with the wind (+x) ---
float snowLines(vec2 p, float foot, float ph) {
  float rw = CELL * float(ZCELLS) / 64.0;
  float row = floor(p.y / rw);
  uint h = hashU(ivec2(int(row) & 63, 3), 51u);
  if (u10(h, 2) > 0.15 + 0.85 * snowDrift) return 0.0;
  float len = 50.0 + 90.0 * u10(h, 0);
  float s = fract(p.x / len + u10(h, 1) - fract(ph * float(speed) * ((h >> 31) == 0u ? 1.0 : 2.0)));
  float dash = smoothstep(0.0, 0.6, s) * (1.0 - smoothstep(0.85, 1.0, s));
  float zc = (row + 0.5 + 0.2 * sin(p.x * 0.045 + TAU * u10(h, 0))) * rw;
  float lw = 0.22 + 0.4 * u10(h, 1);
  if (u_awake * u_break > 0.0001) lw *= (1.0 + u_awake * u_break * 0.65);
  float wd = max(lw, foot);
  return (1.0 - smoothstep(0.0, wd, abs(p.y - zc))) * (lw / wd) * dash * (1.0 - smoothstep(0.35 * rw, 1.2 * rw, foot));
}

// ---- Sky: (value, light) in direction rd: gradient, glow, ice halo, sky streaks, stars, aurora, the disc, the far range ----------
vec2 skyValue(vec3 rd, vec3 L, float ph, bool withSun) {
  float e = max(rd.y, 0.0);
  float v = mix(gSkyTop, gSkyHor, exp(-e * gSkyFall));
  vec3 dl = rd - L;
  float ang = length(dl);                                           // chord ≈ angle from the sun
  float w = max(gSkyLightMin, gSkyLight * clamp(exp(-e * 3.0) * (0.10 + 1.0 * exp(-ang * 1.6)) + 0.6 * exp(-ang * 3.5), 0.0, 1.0));
  if (u_awake <= 0.0001) {
    v += gHalo * exp(-ang * gHaloK);
  } else {
    float haloGain = 1.0 + u_awake * (0.22 * (1.0 - u_break) + 0.18 * u_drop);
    v += gHalo * haloGain * exp(-ang * gHaloK);
  }
  float aa = max(gFoot, 1e-4);
  if (gRing > 0.0) {                                                // ice halo (22°) + beat pulse + Beat-1/break double ring
    if (u_awake <= 0.0001) {
      float ring = (ang - 0.38) / 0.024, dog = (rd.y - L.y) / 0.05;
      ring = exp(-ring * ring) * (0.5 + energy);
      v += gRing * ring * (1.0 + 2.6 * exp(-dog * dog));
      w = max(w, gSkyLight * 0.7 * ring);
    } else {
      float grooveAct = u_awake * (1.0 - u_break);
      float breakAct = u_awake * u_break;
      float rMain = 0.38 + u_awake * (0.075 * (1.0 - u_break) - 0.055 * u_break) + grooveAct * (0.036 * u_beat + 0.050 * u_drop);
      float wMain = 0.024 * (1.0 + grooveAct * (0.55 * u_beat + 0.65 * u_drop));
      float ring = (ang - rMain) / wMain, dog = (rd.y - L.y) / 0.05;
      ring = exp(-ring * ring) * (0.5 + energy);
      float ring2 = 0.0;
      if (grooveAct * (u_downbeat + u_drop) > 0.005) {
        float rOut = rMain + 0.095 + 0.025 * u_drop;
        float dOut = (ang - rOut) / (0.022 * (1.0 + 0.35 * u_drop));
        ring2 += exp(-dOut * dOut) * (0.5 + energy) * 0.82 * grooveAct * clamp(u_downbeat + u_drop, 0.0, 1.0);
      }
      if (breakAct > 0.005) {
        float rIn = rMain - 0.068;
        float dIn = (ang - rIn) / 0.020;
        ring2 += exp(-dIn * dIn) * (0.5 + energy) * 0.85 * breakAct;
      }
      float totalRing = ring + ring2;
      v += gRing * (1.0 + u_awake * 0.25) * totalRing * (1.0 + 2.6 * exp(-dog * dog));
      w = max(w, gSkyLight * 0.7 * clamp(totalRing, 0.0, 1.15));
    }
  }
  // Layer C break: slow drifting airborne snow motes across the sky
  if (u_awake * u_break > 0.01 && rd.y > 0.0) {
    vec2 sp = vec2(atan(rd.x, rd.z) * 32.0 - TAU * (ph * 2.0 + u_phrase), rd.y * 54.0 + TAU * ph);
    vec2 sc = floor(sp), sf = sp - sc;
    uint sh = hashU(ivec2(int(sc.x) & 127, int(sc.y) & 127), 71u);
    if ((sh & 7u) == 0u) {
      vec2 o = sf - (0.25 + 0.5 * vec2(u10(sh, 0), u10(sh, 1)));
      float mote = (1.0 - smoothstep(0.006, 0.018, dot(o, o))) * smoothstep(0.0, 0.08, rd.y);
      v = max(v, 0.85 * mote * u_awake * u_break);
    }
  }
  vec2 q = rd.xz / (max(rd.y, 0.0) + 0.22);                         // a flat ceiling far above
  if (gStars && rd.y > 0.02) {                                      // stars: fixed in the world, one per cell of a coarse 3D grid
    vec3 sp = rd * 44.0, sc = floor(sp);
    uint h = hashU(ivec2(int(sc.x) + 131 * int(sc.y), int(sc.z)), 21u);
    vec3 o = sp - sc - (0.25 + 0.5 * vec3(u10(h, 0), u10(h, 1), u10(h, 2)));
    if ((h >> 30) == 0u) v = max(v, 0.95 * (1.0 - smoothstep(0.006, 0.016, dot(o, o))) * smoothstep(0.02, 0.07, rd.y));
  }
  if (gAurora > 0.0 && rd.y > 0.0) {                                // two aurora ribbons on the ceiling, slow waves and fine rays
    float tw = TAU * fract(ph * float(speed)), au = 0.0;
    for (int k = 0; k < 2; k++) {
      float fk = float(k);
      float zc = mix(1.85, -0.5, fk) + 0.42 * sin(q.x * 0.9 + tw + 1.7 * fk) + 0.16 * sin(q.x * 2.3 - tw + 0.6);
      float dz = q.y - zc;
      au += (exp(-dz * dz * 16.0) + 0.4 * exp(-abs(dz + 0.28) * 3.4)) * (0.86 + 0.14 * sin(q.x * 31.0 + 2.0 * sin(q.x * 3.1 + fk) - 2.0 * tw)) * (0.7 + 0.3 * sin(q.x * 0.7 + 2.0 * fk + tw));
    }
    au *= smoothstep(0.015, 0.14, rd.y);
    v += gAurora * au;
    w = max(w, clamp(au * 1.6, 0.0, 1.0));
  }
  if (gCirrus != 0.0 && rd.y > 0.02) {                              // thin ice streaks running with the wind across the sky
    float rf = q.y * 5.0 + 64.0, row = floor(rf), fr = rf - row;
    uint h = hashU(ivec2(int(row), 11), 41u);
    if (u10(h, 0) < 0.6) {
      float len = 1.5 + 2.5 * u10(h, 1);
      float s = fract(q.x / len + u10(h, 2) - fract(ph * float(speed) * ((h >> 31) == 0u ? 1.0 : 2.0)));
      float hw = 0.10 + 0.14 * u10(h, 1), fq = aa * 5.0 * (1.0 + dot(q, q));
      v += gCirrus * (1.0 - smoothstep(hw - fq, hw + fq, abs(fr - 0.5))) * smoothstep(0.0, 0.55, s) * (1.0 - smoothstep(0.8, 1.0, s))
         * smoothstep(0.02, 0.13, rd.y) * (1.0 - smoothstep(0.2, 0.5, fq));
    }
  }
  if (withSun) {                                                    // the disc (the moon of Aurora Night), edge filtered to the pixel
    float r = 0.06 * sunSize * gSunScale;
    float m = 1.0 - smoothstep(r - aa, r + aa, ang);
    float up = (rd.y - L.y) / r;
    float sv = gSunV - gSunBand * smoothstep(0.25, 0.75, 0.5 + 0.5 * sin(up * 12.0)) * (1.0 - smoothstep(-0.1, 0.95, up));
    v = mix(v, sv, m);
    w = mix(w, gSunLight, m);
  }
  if (rd.y < 0.13) {                                                // far mountain range: whole waves around the horizon, no seam behind
    float azi = atan(rd.x, rd.z);
    float rh = 0.056 + 0.022 * sin(3.0 * azi + 1.0) + 0.014 * sin(7.0 * azi + 2.3) + 0.008 * sin(13.0 * azi + 0.4) + 0.004 * sin(29.0 * azi + 1.1);
    float rm = 1.0 - smoothstep(rh - aa, rh + aa, rd.y);
    v = mix(v, mix(gSkyTop, gSkyHor, 0.9) * gRange, rm);
    w = mix(w, w * 0.55, rm);
  }
  return vec2(v, w);
}



// ---- Camera: slow "flyby" straight along +z (drift 0.5: gentle sway, breathing speed, small nods) ------------------------------
#define FLY_PERIOD (CELL * float(ZCELLS))
#define FLY_SWAY   5.0
#define CAM_HEIGHT 4.0
#define CAM_FOV    50.0
float flyPitch(float a) { return 0.035 + 0.02 * sin(a + 0.7); }
void camera(float ph, vec2 fragCoord, out vec3 ro, out vec3 rd) {
  float f = 0.5 / tan(radians(CAM_FOV) * 0.5) * fovFit();
  pixelAngleNow = 1.0 / (f * u_resolution.y);
  vec2 uv = (fragCoord - 0.5 * u_resolution) / u_resolution.y;
  float a = TAU * fract(ph);
  float W = 0.5;                                                      // 1 - camFlyDrift
  float s = FLY_PERIOD * (a / TAU - 0.35 * W * sin(2.0 * a) / (2.0 * TAU));
  ro = vec3(-W * FLY_SWAY * sin(2.0 * a + 0.6), CAM_HEIGHT * (1.0 + W * 0.12 * sin(3.0 * a + 1.3)), s);
  vec2 m = (mouse01() - 0.5) * MOUSE_PARALLAX;
  float yaw = 0.5 * PI + 0.18 * W * sin(2.0 * a + 1.0) - 0.10 * m.x;
  float pitch = flyPitch(a) + 0.05 * m.y;
  if (u_awake > 0.0001) {
    ro.y += u_awake * (2.6 - 1.2 * u_break);
    pitch += u_awake * (0.048 - 0.032 * u_break);
  }
  float roll = W * 0.04 * sin(2.0 * a);
  vec3 fwd = vec3(cos(pitch) * cos(yaw), sin(pitch), cos(pitch) * sin(yaw));
  vec3 right = normalize(cross(fwd, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(right, fwd);
  float cr = cos(roll), sr = sin(roll);
  uv = vec2(cr * uv.x - sr * uv.y, sr * uv.x + cr * uv.y);
  rd = normalize(uv.x * right + uv.y * up + f * fwd);
}

// Hut surface → (value, light). lp = point in the hut frame, nl = local normal, hh = (half sizes, a number 0..3 of the hut).
vec2 hutValue(vec3 lp, vec3 nl, vec3 nor, vec4 hh, vec3 L, float fw, float ph) {
  float dif = lightEnabled ? max(dot(nor, L), 0.0) : 0.3;
  if (nl.y > 0.01) {
    if (abs(nl.z) > 0.01) return vec2(gWall * 0.5 + 0.3 * gWallLit * dif, 0.0);          // the broken end: dark timber
    float lit = clamp(dif * gLitGain - gLitBias, 0.0, 1.0);                               // the roof: snow
    return vec2(max(mix(gShade, gSnow, lit), 1.7 * gShade), gSnowLight * lit * lit);
  }
  bool gable = abs(nl.z) > 0.5;
  float u = gable ? lp.x : lp.z, hw = gable ? hh.x : hh.z, sgn = (nl.x + nl.z > 0.0) ? 1.0 : -1.0;
  float y = lp.y / hh.y;
  // openings: two per wall (a door and a window on the gables), edges filtered to the pixel
  float a1 = fw / max(hw, 1e-3), a2 = fw / hh.y;
  float uu = u / max(hw, 1e-3);
  float o1 = (1.0 - smoothstep(0.17 - a1, 0.17 + a1, abs(uu + 0.42))) * (1.0 - smoothstep(0.17 - a2, 0.17 + a2, abs(y - (gable ? 0.36 : 0.55))));
  float o2 = (1.0 - smoothstep(0.15 - a1, 0.15 + a1, abs(uu - 0.40))) * (1.0 - smoothstep(0.15 - a2, 0.15 + a2, abs(y - 0.56)));
  float v = gWall + gWallLit * pow(dif, 0.6) + 0.05 * gSnow * (1.0 - smoothstep(0.0, 0.25, y));
  float win = gWin, wl = 0.0;
  int slot = (int(hh.w) + (gable ? 0 : 2) + (sgn > 0.0 ? 0 : 1)) & 3;
  wl = (o1 + o2) * step(0.01, gWin);
  return vec2(mix(v, win, clamp(o1 + o2, 0.0, 1.0)), clamp(wl, 0.0, 1.0));
}

// The land at distance tT along the ray → (value, light), haze included. fogTo = what the far land melts into.
vec2 groundValue(vec3 ro, vec3 rd, float tT, vec3 Ll, vec2 fogTo, float footK, float ph) {
  float farK = smoothstep(0.55 * TUNDRA_FAR, TUNDRA_FAR, tT);
  if (farK >= 1.0) return fogTo;
  vec3 pos = ro + rd * tT;
  vec3 n = terrainNormal(pos.xz, max(0.35, 0.004 * tT));
  float foot = tT * footK / max(dot(-rd, n), 0.03);
  float det = 1.0 - smoothstep(0.5, 2.5, foot);
  // sastrugi: small ridges carved by the wind, along x (ripples deepen gently on bass)
  float grooveAct = u_awake * (1.0 - u_break);
  if (u_awake <= 0.0001) {
    n = normalize(n + vec3(0.0, 0.0, 0.055 * det * sin(KZ * 96.0 * pos.z + 2.2 * sin(pos.x * 0.11)) * (0.5 + 0.5 * sin(pos.x * 0.05 + KZ * 7.0 * pos.z))));
  } else {
    float sastrugiAmp = 0.055 * (1.0 + grooveAct * 0.85 * u_bass);
    n = normalize(n + vec3(0.0, 0.0, sastrugiAmp * det * sin(KZ * 96.0 * pos.z + 2.2 * sin(pos.x * 0.11) + grooveAct * TAU * u_barPhase) * (0.5 + 0.5 * sin(pos.x * 0.05 + KZ * 7.0 * pos.z))));
  }
  float dif = max(dot(n, Ll), 0.0), lit = 0.42;
  if (lightEnabled) {
    lit = clamp(dif * gLitGain - gLitBias, 0.0, 1.0);
    // soft shadow of the hills: three looks towards the sun
    vec2 Lh = normalize(Ll.xz);
    float tanEl = Ll.y / length(Ll.xz), occ = 0.0;
    for (int k = 0; k < 3; k++) {
      float s = (k == 0) ? 9.0 : (k == 1) ? 24.0 : 60.0;
      occ = max(occ, (terrain(pos.xz + Lh * s) - pos.y - tanEl * s) / (0.05 * s + 0.6));
    }
    lit *= 1.0 - 0.9 * smoothstep(0.0, 1.0, occ);
  }
  float v = mix(gShade, gSnow, lit), w = gSnowLight * lit * lit;
  float ln = snowLines(pos.xz, foot, ph);
  if (gPatchy) {                                                    // Moss: bare green ground, the snow stays in patches and in the lines
    float pf = sin(pos.x * 0.07 + 2.0 * sin(KZ * 6.0 * pos.z)) * sin(KZ * 9.0 * pos.z + pos.x * 0.031);
    float snowPatch = smoothstep(-0.12, 0.22, pf + 0.25 * det * sin(KZ * 160.0 * pos.z + pos.x * 0.9));
    v = mix(0.12 + 0.62 * v, v, snowPatch);
    w = max(snowPatch, ln);
  }
  if (gAurora > 0.0) w = max(w, 0.75 * lit * smoothstep(0.2, 0.9, n.z));   // the sheen of the aurora on the slopes that face it
  v += (u_awake <= 0.0001 ? gStreak : gStreak * (1.0 + grooveAct * 0.35 * u_high + u_awake * u_break * 0.40)) * ln;
  if (lightEnabled && lit > 0.0 && tT < 300.0) {                    // shadow of a hut: a short walk towards the sun
    vec3 n2, l2, l3;
    vec4 h2;
    float sc;
    float tS = traceHuts(pos + vec3(0.0, 0.05, 0.0), Ll, 80.0, 6, n2, sc, l2, l3, h2);
    if (tS > 0.0) {
      float sh = 0.85 * clamp(sc / (2.0 * max(tT * footK, 0.02)), 0.0, 1.0) * (1.0 - smoothstep(45.0, 80.0, tS)) * (1.0 - smoothstep(220.0, 300.0, tT));
      v = mix(v, gShade * 0.6, sh); w *= 1.0 - sh;
    }
  }
  vec2 vw = mix(vec2(v, w), fogTo, 1.0 - exp(-tT * gHaze * (1.0 + 1.5 * energy * exp(-max(pos.y, 0.0) / 6.0))));
  return mix(vw, fogTo, farK);
}

// ---- Pass 0: the scene. Output rgb = HDR colour × coverage, a = encoded depth ----------------------
vec3 renderScene(vec2 fragCoord, float ph) {
  vec3 ro, rd;
  camera(ph, fragCoord, ro, rd);
  setStyle();
  float lift = 0.07 * gHill;                                       // the flight stays above the highest ground of the valley floor
  ro.y += lift;

  // The sun: at the end of the valley; rises higher on wake-up and descends during break.
  float el = radians(clamp(mix(2.5, 22.0, sunHeight) + gElAdd, -3.0, 60.0));
  if (u_awake > 0.0001) {
    float wakeSunDeg = u_awake * (10.5 * (1.0 - u_break) - 4.2 * u_break);
    el = radians(clamp(mix(2.5, 22.0, sunHeight) + gElAdd + wakeSunDeg, -3.0, 60.0));
  }
  float az = radians(100.0);
  vec3 L = vec3(cos(el) * cos(az), sin(el), cos(el) * sin(az));
  vec3 Ll = normalize(vec3(L.x, max(L.y, 0.07), L.z));              // the light on the land never comes from below

  float footK = pixelAngle() * pixelCell();                         // the picture is read once per virtual pixel
  gFoot = footK;
  float tPlane = (rd.y < -1e-4) ? -ro.y / rd.y : 1e9;               // the land is never below y = 0
  float tNear, edgeCov;
  float tT = marchTerrain(ro, rd, min(tPlane, TUNDRA_FAR), 72, tNear, edgeCov);
  bool ground = tT > 0.0 || tPlane < 1e8;
  if (ground && tT < 0.0) tT = TUNDRA_FAR;
  vec3 nor, lp, nl;
  vec4 hh;
  float chord;
  float tO = traceHuts(ro, rd, ground ? min(tT, TUNDRA_FAR) : TUNDRA_FAR, 14, nor, chord, lp, nl, hh);
  vec3 hd = normalize(vec3(rd.x, 0.0, rd.z) + vec3(0.0, 0.0, 1e-5));
  vec2 fogTo = skyValue(hd, L, ph, false);                          // what the far land and the haze melt into: the tone of the far range
  float aO = 0.0, t = TUNDRA_FAR;
  vec2 vO = vec2(0.0), vB = vec2(0.0);
  vec4 hit = vec4(0.0, 1.0, 0.0, 0.0);
  if (tO > 0.0) {                                                   // a hut
    float fw = max(tO * footK, 1e-4);
    aO = clamp(chord / (2.0 * fw), 0.0, 1.0);                       // silhouette filtered to the pixel footprint
    if (ground) aO *= clamp((tT - tO) / (2.0 * fw), 0.0, 1.0);      // and its foot in the snow
    aO *= 1.0 - smoothstep(0.55 * TUNDRA_FAR, 0.9 * TUNDRA_FAR, tO);
    vO = hutValue(lp, nl, nor, hh, Ll, fw, ph);
    float py = ro.y + rd.y * tO;
    vO = mix(vO, fogTo, 1.0 - exp(-tO * gHaze * (1.0 + 1.5 * energy * exp(-max(py, 0.0) / 6.0))));
  }
  if (aO < 0.999) {                                                 // what lies behind (all of the pixel, or the rim of a hut)
    vB = ground ? groundValue(ro, rd, tT, Ll, fogTo, footK, ph) : skyValue(rd, L, ph, true);
    if (edgeCov > 0.0 && tNear < TUNDRA_FAR && (tO < 0.0 || tNear < tO))   // a crest grazed on the way: laid over with its coverage
      vB = mix(vB, groundValue(ro, rd, tNear, Ll, fogTo, footK, ph), edgeCov);
  }
  vec2 vw = mix(vB, vO, aO);
  bool solid = ground || aO > 0.5;
  if (aO > 0.5) t = tO;
  else if (ground) { t = min(tT, TUNDRA_FAR); hit.y = 0.0; }
  return ditherPalette(vw, fragCoord);
}

// ---- Output -----------------------------------------------------------------------------------------------------------------
void main() {
  float cell = pixelCell();
  vec2 vcell = floor(gl_FragCoord.xy / cell);                          // the picture is read once per virtual pixel
  vec2 fc = (vcell + 0.5) * cell;
  float ph = fract(u_time / LOOP_SECONDS);
  vec3 col = (renderScene(fc, ph));
  if (u_awake > 0.0001) {
    float hueAng = u_awake * (-0.08 + 0.07 * sin(TAU * u_phrase) - 0.06 * u_break);
    col = audioHueShift(col, hueAng);
  }
  col = quantize5bit(clamp(col, 0.0, 1.0), vcell);
  col *= clamp(u_intensity, 0.0, 1.0);
  fragColor = vec4(col, 1.0);
}
