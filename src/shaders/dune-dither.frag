#version 300 es
// DUNE DITHER — standalone WebGL2 background for the portfolio.
// A slow walk through sand dunes under a huge low sun, with ruined pyramids and obelisks off the trail.
// Exported from ShaderPusher look "dune-dither" (v2, preset "start"), 2026-12-06.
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
#define VIRTUAL_WIDTH  256.0            // dither grid: the picture is built on a grid this many "big pixels" wide (higher = finer grain)
#define MOUSE_PARALLAX 1.0              // 0 = ignore u_mouse
#define TAU 6.28318530718
#define PI  3.14159265359

// ---- Frozen parameters (preset "start") ---------------------------------------------------------------------------------
const int   speed = 2;                // ripple / shimmer cycles per loop
const float energy = 0.5;
const float paletteVariant = 0.0;
const int   paletteSteps = 4;
const int   ditherPattern = 0;        // 0 Bayer 4x4 · 1 Bayer 8x8 · 2 Lines · 3 None
const float duneHeight = 2.2;
const float duneScale = 1.0;
const float windRipples = 0.6;
const bool  showMonument = true;
const bool  showObelisks = true;
const float monumentSize = 1.0;
const float sunSize = 8.0;            // degrees
const float shimmer = 0.4;
const bool  lightEnabled = true;
const float lightAzimuth = 20.0;
const float lightElevation = 9.0;
const float lightIntensity = 1.6;
const float ambient = 0.35;
const float shadowAmount = 1.0;
const bool  sunVisible = true;
const float skyGradient = 0.45;
const float fogDensity = 0.015;
const float fogStart = 12.0;
const float fogFalloff = 1.0;
const float fogHeight = 3.0;
const int   paletteCount = 4;
const vec4  color1 = vec4(0.16, 0.06, 0.13, 1.0);
const vec4  color2 = vec4(0.56, 0.20, 0.16, 1.0);
const vec4  color3 = vec4(0.93, 0.53, 0.24, 1.0);
const vec4  color4 = vec4(1.00, 0.90, 0.66, 1.0);
const float retroPalette = 0.8;       // CLUT: ramp colours reduced to 10 levels per channel
const float CAM_HEIGHT = 1.6;
#define CAM_FOV 50.0
#define FAR 40.0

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

// Whole-number hash of a cell id (same bits on every GPU).
float hashCell(vec2 c) {
  uint h = uint(int(c.x) + 32768) * 0x9E3779B1u ^ uint(int(c.y) + 32768) * 0x85EBCA77u;
  h ^= h >> 15; h *= 0x2C1B3C6Du; h ^= h >> 12; h *= 0x297A2D39u; h ^= h >> 15;
  return float(h >> 8) / 16777216.0;
}
float sdBox(vec3 p, vec3 b) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}

// ---- Dunes: smooth heightfield, sums of shaped sines with whole-number world periods --------------------------------------
float duneK() {
  float bassBreath = u_awake * (1.0 - u_break) * (0.14 * u_bass + 0.08 * u_drop);
  float breakFlat = u_awake * u_break * 0.14;
  return duneHeight * mix(0.75, 1.25, energy) * (1.0 + bassBreath - breakFlat);
}
float monR() { return 5.0 * monumentSize; }                       // half width of the pyramid base
bool anyMonument() { return showMonument || showObelisks; }
float duneShape(float x) {                                         // one dune per cycle: long windward slope, short lee side
  float a = TAU * fract(x);
  float s = 0.5 + 0.5 * sin(a + 0.55 * sin(a));
  return s * s;
}
// ---- The walk (v2): dunes periodic along x (DUNE_PERIOD), trail, plots ---------------------------------------------------------
#define DUNE_PERIOD 48.0                                           // the dunes repeat every 48 m along the walk (divides every lap)
#define PLOT 24.0                                                  // one plot of ruins every 24 m
float gLaps = 0.0;                                                 // laps walked before this image (free run; 0 in a loop)
float walkLen() { return 2.0 * DUNE_PERIOD; }                       // metres per lap
float plotsPerLap() { return walkLen() / PLOT; }
// Cycles along x of a wave about L metres long: a whole number per DUNE_PERIOD (the dunes close the loop). Rounding of duneScale:
// a different count only when the slider crosses a step.
float cyc(float x, float L) { return x * max(1.0, floor(DUNE_PERIOD / L + 0.5)) / DUNE_PERIOD; }
// Trail: meanders gently across x (whole waves per period), the camera walks on it.
float trailZ(float x) { return 2.0 * sin(TAU * x / DUNE_PERIOD) + 0.6 * sin(TAU * 2.0 * x / DUNE_PERIOD + 1.0); }
float trailSlope(float x) { return (2.0 * cos(TAU * x / DUNE_PERIOD) + 1.2 * cos(TAU * 2.0 * x / DUNE_PERIOD + 1.0)) * TAU / DUNE_PERIOD; }
#define TRAIL_H 0.12                                               // trail level (share of the dune height), a valley floor
float wrapf(float a, float n) { return a - n * floor(a / n); }
// Plot k (whole metres from the start of this lap / PLOT; ahead of the lap end it is the next lap's): identity, then its ruins.
float plotId(float k) {
  return wrapf(k, plotsPerLap());                                  // the loop closes: the same plots every lap
}
// Ruins of a plot: x = 0 none, else x = 1 pyramid / 2 obelisks / 3 both, (y, z) = centre on the ground plane.
float gRuK = -1.0e9;                                               // one-plot cache: groundAt and sdMonument ask for the same plot at every step
vec3 gRuV = vec3(0.0);
vec3 plotRuins(float k) {
  if (k == gRuK) return gRuV;
  float id = plotId(k);
  float h1 = hashCell(vec2(id, 3.0)), h2 = hashCell(vec2(id, 4.0)), h3 = hashCell(vec2(id, 5.0)), h4 = hashCell(vec2(id, 6.0));
  bool built = (wrapf(id, 2.0) < 0.5) || h1 < 0.35;               // every other plot always: every loop shows ruins
  float type = (h3 < 0.4) ? 1.0 : (h3 < 0.75) ? 2.0 : 3.0;
  if (!showMonument) type = (type == 1.0) ? 0.0 : 2.0;
  if (!showObelisks) type = (type == 2.0) ? 0.0 : 1.0;
  if (!built || !anyMonument()) type = 0.0;
  float xc = (k + 0.5) * PLOT;
  float zc = trailZ(xc) + ((h2 < 0.5) ? -1.0 : 1.0) * (14.0 + 5.0 * h4);   // off the trail, in view while ahead
  gRuK = k; gRuV = vec3(type, xc, zc);
  return gRuV;
}
float groundAt(vec2 p) {
  float s = duneScale;
  float w = 1.8 * sin(TAU * fract(p.y / (23.0 * s))) + 0.9 * sin(TAU * fract(cyc(p.x, 17.0 * s) + p.y / (17.0 * s)));
  float h = duneShape(cyc(p.x, 13.0 * s / 0.94) + (0.34 * p.y + w) / (13.0 * s))
          + 0.45 * duneShape(cyc(p.x, 7.0 * s / 0.94) + (0.5 * p.y - 0.7 * w) / (7.0 * s))
          + 0.35 * (0.5 + 0.5 * sin(TAU * fract(cyc(p.x, 31.0 * s / 0.9) - p.y / (31.0 * s))));
  vec3 ru = plotRuins(floor(p.x / PLOT));
  float flatK = (ru.x > 0.5) ? mix(0.25, 1.0, smoothstep(1.0 * monR(), 2.2 * monR(), length(p - ru.yz))) : 1.0;  // calmer bowl round ruins
  float tK = smoothstep(2.5, 9.0, abs(p.y - trailZ(p.x)));         // the trail: a flat valley floor where the camera walks
  return duneK() * (mix(TRAIL_H, h * flatK, tK) - 0.35);
}
float groundMax() { return 1.45 * duneK() + 0.05; }
float monTop() { return 7.0 * monumentSize + u_awake * 1.1; }

// ---- Monument: stepped pyramid (5 nested boxes + shrine) and a ring of 9 obelisks ------------------------------------------
bool obAllowed = true;
float sdPyramid(vec3 p, vec3 c) {
  vec3 q = p - c;
  float W = monR(), hs = monumentSize, d = 1e9;
  for (int k = 0; k < 5; k++) {
    float top = float(k + 1) * hs, w = W * (1.0 - 0.17 * float(k));
    d = min(d, sdBox(vec3(q.x, q.y - 0.5 * (top - 1.5), q.z), vec3(w, 0.5 * (top + 1.5), w)));
  }
  float sw = 0.9 * monumentSize;                                   // shrine on the top terrace
  return min(d, sdBox(vec3(q.x, q.y - 5.0 * hs - 0.75 * monumentSize, q.z), vec3(sw, 0.75 * monumentSize, sw)));
}
#define N_OB 9.0
float obRing() { return min(1.85 * monR(), 9.3); }                 // v2: the ring stays inside its 24 m plot
float sdObelisks(vec3 p, vec3 c0, float id) {
  vec3 pr = p - c0;
  float Ro = obRing();
  float sec = floor(atan(pr.z, pr.x) / TAU * N_OB + 0.5);
  float ang = sec * TAU / N_OB, oid = mod(sec + N_OB, N_OB);
  float hr = hashCell(vec2(oid + 9.0 * wrapf(id, 64.0), 7.0));
  float H = monumentSize * mix(2.4, 6.0, hr), w = 0.45 * monumentSize;
  vec3 c = c0 + vec3(Ro * cos(ang), 0.0, Ro * sin(ang));
  vec3 q = p - c;
  vec2 xz = vec2(cos(ang) * q.x + sin(ang) * q.z, -sin(ang) * q.x + cos(ang) * q.z);
  float tw = w * (1.0 - 0.25 * clamp(q.y / H, 0.0, 1.0));       // slight taper
  float d = sdBox(vec3(xz.x, q.y - 0.5 * (H - 1.5), xz.y), vec3(tw, 0.5 * (H + 1.5), tw));
  if (hr < 0.55) d = max(d, dot(vec3(xz.x, q.y, xz.y), vec3(0.47, 0.82, 0.33)) - 0.82 * 0.8 * H); // broken: slanted break
  else d = max(d, 0.7 * (max(abs(xz.x), abs(xz.y)) + q.y - H));  // whole: pointed top
  return d;
}
// Distance to the ruins of the plot under p (1e9 when none); mat = 1 pyramid, 2 obelisk. A step never leaves the plot by more than
// the 1.5 m margin its ruins keep from the plot edges, so the neighbour plot's ruins are never jumped over.
float sdMonument(vec3 p, out float mat) {
  mat = 1.0;
  if (!anyMonument()) return 1e9;
  float k = floor(p.x / PLOT);
  vec3 ru = plotRuins(k);
  float edge = min(p.x - k * PLOT, (k + 1.0) * PLOT - p.x) + 1.5;
  if (ru.x < 0.5) return edge;
  vec3 c = vec3(ru.y, 0.0, ru.z);
  float reach = (ru.x > 1.5) ? obRing() + 1.2 : 1.45 * monR();
  float bound = max(length(p.xz - c.xz) - reach, p.y - monTop() - 0.5);
  if (bound > 1.0) return min(bound, edge);
  float d = 1e9;
  float ruinRise = u_awake * 0.85 * (1.0 - 0.55 * u_break);
  vec3 pRise = p - vec3(0.0, ruinRise, 0.0);
  if (ru.x != 2.0) {
    vec3 cp = vec3(c.x, 0.0, c.z);
    d = sdPyramid(pRise, cp);
  }
  if (ru.x > 1.5 && obAllowed) { float o = sdObelisks(pRise, c, plotId(k)); if (o < d) { d = o; mat = 2.0; } }
  return min(d, edge);
}
float sceneDist(vec3 p) { float m; return min(sdMonument(p, m), 0.5 * (p.y - groundAt(p.xz))); }

// ---- March: sand crossing found by bisection, ruins by sphere tracing; bounded by distance (minimum step grows with t) ----
float march(vec3 ro, vec3 rd, out float mat, out int used) {
  mat = 0.0; used = 0;
  float yTop = max(groundMax(), anyMonument() ? monTop() + 0.6 : -1e9);
  float t = 0.0;
  if (ro.y > yTop) { if (rd.y >= 0.0) return FAR; t = (ro.y - yTop) / -rd.y; }
  float tPrev = t;
  for (int i = 0; i < 120; i++) {
    used = i;
    if (t > FAR) return FAR;
    vec3 p = ro + rd * t;
    if (p.y > yTop && rd.y >= 0.0) return FAR;
    float dT = p.y - groundAt(p.xz);
    if (dT < 0.0) {                                                // crossed the sand between tPrev and t
      float a = tPrev, b = t;
      for (int k = 0; k < 7; k++) { float m = 0.5 * (a + b); vec3 q = ro + rd * m; if (q.y < groundAt(q.xz)) b = m; else a = m; }
      mat = 0.0;
      return 0.5 * (a + b);
    }
    float mm, dM = sdMonument(p, mm);
    if (dM < contactEps(t)) { mat = mm; return t; }
    tPrev = t;
    t += min(dM, max(0.5 * dT, 0.01 + 0.045 * t));
  }
  return FAR;
}

vec3 groundNormal(vec2 p, float e) {
  float h = groundAt(p);
  return normalize(vec3(h - groundAt(p + vec2(e, 0.0)), e, h - groundAt(p + vec2(0.0, e))));
}
vec3 monNormal(vec3 p) {
  int zero = min(int(u_resolution.x), 0);                            // loop kept rolled (L14)
  vec3 n = vec3(0.0);
  for (int i = zero; i < 4; i++) {
    vec3 e = 0.5773 * (2.0 * vec3(float(((i + 3) >> 1) & 1), float((i >> 1) & 1), float(i & 1)) - 1.0);
    float m;
    n += e * sdMonument(p + 0.002 * e, m);
  }
  return normalize(n);
}

// ---- Light ------------------------------------------------------------------------------------------------------------------
vec3 lightDir() {
  float az = radians(lightAzimuth);
  float elDeg = lightElevation + u_awake * (10.5 * (1.0 - u_break) - 5.2 * u_break);
  float el = radians(elDeg);
  return normalize(vec3(cos(el) * cos(az), sin(el), cos(el) * sin(az)));
}
float sunFlare = 0.0;                                              // sun flare (0 when calm, gentle pulse on kick/drop)

// Soft shadow over sand and ruins. 40 steps whose minimum length grows with t: always reaches 40 units or the top (P19).
float shadowRay(vec3 ro, vec3 L) {
  float k = 14.0;
  float res = 1.0, t = 0.08;
  float top = anyMonument() ? max(monTop() + 0.5, groundMax()) : groundMax();
  for (int i = 0; i < 40; i++) {
    vec3 p = ro + L * t;
    if (p.y > top) break;
    float m, d = min(sdMonument(p, m), 0.6 * (p.y - groundAt(p.xz)));
    res = min(res, k * d / t);
    if (res < 0.004 || t > 40.0) break;
    t += clamp(d, 0.25 + 0.06 * t, 3.0);
  }
  return clamp(res, 0.0, 1.0);
}
float directLight(vec3 pos, vec3 nor, float t) {
  float dif = max(dot(nor, lightDir()), 0.0);
  if (dif > 0.0 && shadowAmount > 0.0) dif *= mix(1.0, shadowRay(pos + nor * (0.02 + 2.0 * contactEps(t)), lightDir()), shadowAmount);
  return dif;
}

// ---- Fog: exponential, thinner with height (fogHeight), starts after fogStart -------------------------------------------------
float fogAmount(vec3 ro, vec3 rd, float t) {
  float d = max(t - fogStart, 0.0);
  if (d <= 0.0) return 0.0;
  vec3 start = ro + rd * fogStart;
  float H = max(fogHeight, 0.05);
  float dy = rd.y * d / H;
  float heightFactor = exp(-start.y / H) * ((abs(dy) < 1e-3) ? 1.0 : (1.0 - exp(-dy)) / dy);
  return 1.0 - exp(-pow(fogDensity * d * heightFactor, fogFalloff));
}

// ---- Sky (grey value): bright horizon band, darker zenith, glow round the sun; disc drawn by skyValueSun ----------------------
float skyValue(vec3 rd) {
  float g = 1.0 - smoothstep(-0.03, mix(0.12, 1.0, skyGradient), rd.y);
  float v = mix(0.2, 0.8, g) + 0.14 * sunFlare;
  if (u_awake * u_break > 0.001) {
    v *= mix(1.0, 0.66, u_awake * u_break * (1.0 - 0.35 * g));
  }
  if (lightEnabled) {
    float mu = max(dot(rd, lightDir()), 0.0);
    v += (1.0 + 0.8 * sunFlare) * (0.25 * pow(mu, 6.0) + 0.15 * pow(mu, 40.0)) * min(lightIntensity / 1.6, 1.5);
  }
  return v;
}
float skyValueSun(vec3 rd) {
  float v = skyValue(rd);
  if (!lightEnabled || !sunVisible) return v;
  float ang = acos(clamp(dot(rd, lightDir()), -1.0, 1.0));
  float r = radians(sunSize) * (1.0 + 0.3 * sunFlare), pa = pixelAngle() * (0.5 + pixelCell());
  return mix(v, 1.5, 1.0 - smoothstep(r - pa, r + pa, ang));
}

// ---- Textures (procedural, read with the nearest texel) -----------------------------------------------------------------------
// Wind ripples: 32 × 32 texels per 4 units, 8 asymmetric ripples across, wavy; drift = one ripple (4 texels) per cycle.
float rippleTexel(vec2 t) {
  t = mod(t, 32.0);
  float y = TAU * t.y / 32.0;
  float s = fract((t.x + 3.0 * sin(y) + 1.5 * sin(2.0 * y + 1.0)) / 4.0);
  return (s < 0.6) ? s / 0.6 : (1.0 - s) / 0.4;
}
// Stone courses: 16 × 16 texels per quad, blocks 8 × 4 with staggered rows, dark mortar, each block its own tone.
float stoneTexel(vec2 t) {
  t = mod(t, 16.0);
  float row = floor(t.y / 4.0), sx = t.x + 4.0 * mod(row, 2.0);
  vec2 lt = vec2(mod(sx, 8.0), mod(t.y, 4.0));
  if (lt.x < 1.0 || lt.y < 1.0) return 0.5;
  return 0.78 + 0.22 * hashCell(vec2(floor(sx / 8.0) + 17.0 * row, row));
}
// Texture read: nearest texel (PS1 style).
float texRead(vec2 uv, float size, bool stone) {
  vec2 t0 = floor(uv * size);                                      // Nearest (Retro texture filter 0)
  return stone ? stoneTexel(t0) : rippleTexel(t0);
}
vec2 quadUV(vec3 pos, vec3 o, vec3 ax, vec3 ay, float tile) {
  return fract(vec2(dot(pos - o, ax), dot(pos - o, ay)) / tile);
}

// ---- Surface: grey value (albedo × light) ---------------------------------------------------------------------------------------
float surfaceValue(vec3 pos, vec3 nor, float mat, vec3 rd, float ph, float t) {
  float cellPx = pixelCell();
  float foot = t * pixelAngle() * cellPx / max(abs(dot(nor, rd)), 0.15);  // size of one (virtual) pixel on the surface
  float alb, rip = 0.0;
  if (mat < 0.5) {                                                 // sand with wind ripples, faded to their mean when sub-pixel
    float tex = 4.0 / 32.0;
    float detail = (1.0 - smoothstep(0.6 * tex, 2.0 * tex, foot)) * smoothstep(0.6, 0.9, nor.y);
    float r = 0.5;
    if (detail > 0.0 && windRipples > 0.0) {
      // Plain (perspective-correct) uv: the sand is a heightfield, not polygons.
      vec2 uv = fract(pos.xz / 4.0);
      r = texRead(uv + vec2(fract(ph * float(speed)) * 4.0 / 32.0, 0.0), 32.0, false);
    }
    rip = windRipples * mix(0.6, 1.4, energy) * (r - 0.5) * detail;  // −0.5..0.5: ripple faces toward / away from the wind
    // Layer B groove: traveling sand wave synced to 4-beat bar + high-frequency grain glints
    float grooveAct = u_awake * (1.0 - u_break);
    if (grooveAct > 0.001) {
      float wavePhase = fract(pos.x / 18.0 - u_barPhase);
      float sandWave = exp(-pow((wavePhase - 0.5) / 0.15, 2.0)) * (0.45 + 0.55 * u_groove);
      rip += grooveAct * 0.32 * sandWave;
      float glintH = hashCell(floor(pos.xz * 5.0));
      float glint = step(0.955, glintH) * (0.5 + 0.5 * sin(TAU * (u_beatPhase + glintH * 4.0))) * detail;
      rip += grooveAct * u_high * 0.85 * glint;
    }
    alb = 0.9 * (1.0 + 0.3 * rip);
  } else {                                                         // stone courses
    float tile = 2.0 * monumentSize, tex = tile / 16.0;
    float detail = 1.0 - smoothstep(0.6 * tex, 2.0 * tex, foot);
    vec3 a = abs(nor);
    vec2 uv = (a.y >= max(a.x, a.z)) ? quadUV(pos, vec3(0.0), vec3(1.0, 0.0, 0.0), vec3(0.0, 0.0, 1.0), tile)
            : (a.x >= a.z) ? quadUV(pos, vec3(0.0), vec3(0.0, 0.0, 1.0), vec3(0.0, 1.0, 0.0), tile)
                           : quadUV(pos, vec3(0.0), vec3(1.0, 0.0, 0.0), vec3(0.0, 1.0, 0.0), tile);
    alb = ((mat < 1.5) ? 0.82 : 0.7) * mix(0.8, texRead(uv, 16.0, true), detail);
    // Layer A/B: distant ruins illuminate subtly when music awakens and pulse on Beat 1 / Drop
    if (u_awake > 0.001) {
      alb += u_awake * (0.24 * (1.0 - 0.5 * u_break) + 0.22 * u_downbeat * (1.0 - u_break) + 0.28 * u_drop);
    }
  }
  if (!lightEnabled) return alb * (0.45 + 0.35 * ambient);
  float lit = directLight(pos, nor, t);
  lit *= 1.0 + 1.2 * rip;                                          // ripples catch the low sun: a slope effect on the direct light
  return alb * (lightIntensity * 0.75 * (1.0 + 1.5 * sunFlare) * lit + ambient * 0.55 * (0.55 + 0.45 * nor.y));
}

// ---- The ramp: grey value → paletteSteps levels of color1..color4, ordered dither on the virtual pixel grid --------------------
float ditherThreshold(vec2 cell) {                                 // 0..1, cell = whole (virtual) pixel coordinates
  if (ditherPattern == 3) return 0.5;                              // None: plain posterize
  ivec2 c = ivec2(mod(cell, 8.0));
  if (ditherPattern == 2) return (float(c.y & 3) + 0.5) / 4.0;     // Lines
  int x = c.x, xy = c.x ^ c.y;
  if (ditherPattern == 0) return (float(((xy & 1) << 3) | ((x & 1) << 2) | (xy & 2) | ((x & 2) >> 1)) + 0.5) / 16.0;
  return (float(((xy & 1) << 5) | ((x & 1) << 4) | ((xy & 2) << 2) | ((x & 2) << 1) | ((xy & 4) >> 1) | ((x & 4) >> 2)) + 0.5) / 64.0;
}
vec3 rampKey(int i) { return (i == 0) ? color1.rgb : (i == 1) ? color2.rgb : (i == 2) ? color3.rgb : color4.rgb; }
vec3 rampColor(float x) {                                          // x 0..1 → sRGB, keys = the first paletteCount colours
  float n = float(clamp(paletteCount, 2, 4));
  float f = clamp(x, 0.0, 1.0) * (n - 1.0);
  int i = int(min(floor(f), n - 2.0));
  return mix(rampKey(i), rampKey(i + 1), f - float(i));
}
// Small palette (CLUT) imitation: the ramp colour is reduced to 10 levels per channel (counted on sqrt of the linear value),
// rounding softened over +-0.1 % of a step so that a GPU rounding difference cannot flip a whole level.
vec3 paletteSoft(vec3 c) {
  if (retroPalette <= 0.0) return c;
  float n = floor(mix(31.0, 3.0, retroPalette) + 0.5);
  vec3 y = sqrt(max(c, 0.0)) * n;
  vec3 s = (floor(y) + smoothstep(0.499, 0.501, fract(y))) / n;
  return s * s;
}
vec3 ditherRamp(float v, vec2 fragCoord) {
  float cellPx = pixelCell();
  float x = pow(clamp(v, 0.0, 1.0), exp2(-1.4 * paletteVariant));
  float N = float(paletteSteps);
  float g = x * (N - 1.0) + ditherThreshold(floor(fragCoord / cellPx)) - 0.5;
  float lvl = clamp(floor(g) + smoothstep(0.47, 0.53, fract(g)), 0.0, N - 1.0);
  vec3 c = srgbToLinear(rampColor(lvl / (N - 1.0)));
  c = paletteSoft(c);                                              // fewer colours in the ramp itself (CLUT)
  return c * (1.0 + 1.5 * max(v - 1.0, 0.0));                      // the sun disc goes above white (bloom, if any)
}



// ---- Camera: the walk along the trail (camPathShape 4), wider & higher framing when music awakens ------------------------
void camera(float ph, vec2 fragCoord, out vec3 ro, out vec3 rd) {
  float f = 0.5 / tan(radians(CAM_FOV) * 0.5) * fovFit() * (1.0 - u_awake * 0.11);
  pixelAngleNow = 1.0 / (f * u_resolution.y);
  vec2 uv = (fragCoord - 0.5 * u_resolution) / u_resolution.y;
  float a = TAU * fract(ph);
  float x = walkLen() * a / TAU;
  ro = vec3(x, duneK() * (TRAIL_H - 0.35) + CAM_HEIGHT + u_awake * (0.95 - 0.35 * u_break), trailZ(x));
  vec2 m = (mouse01() - 0.5) * MOUSE_PARALLAX;
  float yaw = 0.7 * atan(trailSlope(x)) - 0.10 * m.x;
  float pitch = atan(1.0 - CAM_HEIGHT, 6.0) + 0.05 * m.y + u_awake * (0.045 - 0.025 * u_break);
  vec3 fwd = vec3(cos(pitch) * cos(yaw), sin(pitch), cos(pitch) * sin(yaw));
  vec3 right = normalize(cross(fwd, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(right, fwd);
  rd = normalize(uv.x * right + uv.y * up + f * fwd);
}

// ---- Pass 0: the scene -> linear colour --------------------------------------------------------------------------------------
vec3 renderScene(vec2 fragCoord, float ph) {
  sunFlare = u_awake * (1.0 - u_break) * (0.14 * u_beat + 0.22 * u_drop);
  vec3 ro, rd;
  camera(ph, fragCoord, ro, rd);
  // Heat shimmer: rays near the horizon waver (whole cycles per loop).
  if (shimmer > 0.0) {
    float az = atan(rd.z, rd.x);
    rd.y += shimmer * 0.006 * exp(-abs(rd.y) * 22.0) * sin(TAU * fract(fract(ph * float(speed) * 2.0) + fract(az * 48.0 / TAU) + fract(rd.y * 260.0 / TAU)));
    rd = normalize(rd);
  }
  float mat;
  int used;
  float t = march(ro, rd, mat, used);
  float v;
  if (t < FAR) {
    vec3 pos = ro + rd * t;
    vec3 nor = (mat < 0.5) ? groundNormal(pos.xz, max(0.02, 0.5 * t * pixelAngle())) : monNormal(pos);
    v = surfaceValue(pos, nor, mat, rd, ph, t);
    v = mix(v, skyValue(rd), fogAmount(ro, rd, t));
    v = mix(v, skyValue(rd), smoothstep(0.6 * FAR, FAR, t));       // far fade: the dunes melt into the sky before FAR
  } else {
    v = skyValueSun(rd);
  }
  // Layer C break: slow horizontal drifting dust veil across the horizon
  if (u_awake * u_break > 0.005) {
    float az = atan(rd.z, rd.x);
    float dustBand = exp(-pow((rd.y - 0.02) / 0.14, 2.0));
    float streak = 0.5 + 0.5 * sin(rd.y * 42.0 + sin(az * 6.0 - TAU * (ph * 2.0 + u_phrase)));
    float dust = dustBand * smoothstep(0.35, 0.92, streak) * (0.28 + 0.72 * smoothstep(8.0, FAR, t));
    v = mix(v, 0.42, dust * 0.42 * u_awake * u_break);
  }
  return ditherRamp(v, fragCoord);
}

// ---- Output -----------------------------------------------------------------------------------------------------------------
void main() {
  float cell = pixelCell();
  vec2 vcell = floor(gl_FragCoord.xy / cell);                          // the picture is read once per virtual pixel
  vec2 fc = (vcell + 0.5) * cell;
  float ph = fract(u_time / LOOP_SECONDS);
  vec3 col = linearToSrgb(renderScene(fc, ph));
  if (u_awake > 0.0001) {
    float hueAng = u_awake * (-0.08 + 0.07 * sin(TAU * u_phrase) - 0.06 * u_break);
    col = audioHueShift(col, hueAng);
  }
  col = quantize5bit(clamp(col, 0.0, 1.0), vcell);
  col *= clamp(u_intensity, 0.0, 1.0);
  fragColor = vec4(col, 1.0);
}
