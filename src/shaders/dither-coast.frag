#version 300 es
// DITHER COAST — standalone WebGL2 background for the portfolio.
// A slow walk along a dithered coast at dusk: cliffs, surf and foam lines, sea stacks, dark posts in the water, a low sun and its road on the sea.
// Exported from ShaderPusher look "dither-coast" (v1, preset "start"), 2026-12-06.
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
#define VIRTUAL_WIDTH  320.0            // dither grid: the picture is built on a grid this many "big pixels" wide (higher = finer grain)
#define MOUSE_PARALLAX 1.0              // 0 = ignore u_mouse
#define TAU 6.28318530718
#define PI  3.14159265359

// ---- Frozen parameters (preset "start") ---------------------------------------------------------------------------------
const int   styleMode = 0;            // 0 Cold Dusk (default) · 1 Peach Haze · 2 Mint Fog · 3 Blood Tide · 4 Drowned Moon
const int   speed = 2;                // wave cycles per loop
const float waves = 0.6;
const float scale = 0.8;              // cliff / stack size
const float sunHeight = 0.3;
const float watchers = 0.6;           // posts standing in the surf
const float lofi = 0.5;               // scanlines, hum bar, tape noise
const float energy = 0.5;
const float paletteVariant = 0.0;
const bool  lightEnabled = true;

// ---- Small replacements for the shared chain of the original ----------------------------------------------------------------
float pixelAngleNow = 0.0;                                           // angle covered by one pixel (set once per pixel by camera())
float pixelAngle() { return pixelAngleNow; }
float contactEps(float t) { return clamp(0.5 * t * pixelAngle(), 0.0002, 0.02); }
// Size of one virtual pixel, in canvas pixels (grows coarser during break, snaps crisp on drop).
float pixelCell() {
  float baseCell = max(floor(max(u_resolution.x, u_resolution.y) / VIRTUAL_WIDTH + 0.5), 1.0);
  if (u_awake * u_break > 0.001) {
    float coarse = 1.0 + 1.55 * u_awake * u_break;
    return max(floor(baseCell * coarse + 0.5), 1.0);
  }
  return baseCell;
}
vec3 audioHueShift(vec3 col, float ang) {
  if (abs(ang) < 0.0001) return col;
  float c = cos(ang), s = sin(ang);
  vec3 k = vec3(0.57735027);
  return clamp(col * c + cross(k, col) * s + k * dot(k, col) * (1.0 - c), 0.0, 1.0);
}
vec3 srgbToLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 linearToSrgb(vec3 c) { c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
// Focal factor: the vertical field of view is kept on landscape screens; on a portrait phone the view widens (never below x0.62)
// so the horizon does not turn into a narrow slit.
float fovFit() { return clamp(u_resolution.x / u_resolution.y * 1.25, 0.62, 1.0); }
vec2 mouse01() { return (u_mouse.x == 0.0 && u_mouse.y == 0.0) ? vec2(0.5) : clamp(u_mouse, 0.0, 1.0); }
// 5 bits per channel with a PS1-style 4x4 ordered dither, on display values 0..1 (palette keys sit in the middle of a 5-bit bin).
vec3 quantize5bit(vec3 col, vec2 v) {
  const mat4 ps1 = mat4(-4.0, 2.0, -3.0, 3.0,  0.0, -2.0, 1.0, -1.0,  -3.0, 3.0, -4.0, 2.0,  1.0, -1.0, 0.0, -2.0);
  ivec2 i = ivec2(mod(v, 4.0));
  float d = ps1[i.x][i.y];
  vec3 c = clamp(floor(col * 255.0 + 0.5) + d, 0.0, 255.0);
  return floor(c / 8.0) / 31.0;
}

#define COAST_P 256.0                                               // the coast repeats every COAST_P units along the walk (z)
#define COAST_FAR 420.0                                             // everything melts into the horizon before this distance
#define HMAX 96.0                                                   // nothing is taller than this
#define SIDE 1.0                                                    // u = SIDE × x: u > 0 the cliffs, u < 0 the sea
#define CORR_LO -30.0                                               // free corridor (beach, surf, posts): stacks stay below this u,
#define CORR_HI 7.0                                                 // cliffs above this one
#define POST_CELL 16.0                                              // one post per cell along z (16 cells per period)

// Whole-number hash (same bits on every GPU, P17).
uint hashU(ivec2 c, uint salt) {
  uint h = uint(c.x + 32768) * 0x9E3779B1u ^ uint(c.y + 32768) * 0x85EBCA77u ^ salt * 0xC2B2AE3Du;
  h ^= h >> 15; h *= 0x2C1B3C6Du; h ^= h >> 12; h *= 0x297A2D39u; h ^= h >> 15;
  return h;
}
float u10(uint h, int k) { return float((h >> uint(10 * k)) & 1023u) / 1024.0; }
// Value noise on a whole-number lattice; the second axis wraps every (maskZ + 1) cells (periodic along the walk).
float vnoise(vec2 p, int maskZ) {
  vec2 fl = floor(p), f = p - fl;
  f = f * f * (3.0 - 2.0 * f);
  ivec2 i = ivec2(fl);
  int x0 = i.x & 127, x1 = (i.x + 1) & 127, z0 = i.y & maskZ, z1 = (i.y + 1) & maskZ;
  float a = u10(hashU(ivec2(x0, z0), 3u), 0), b = u10(hashU(ivec2(x1, z0), 3u), 0);
  float c = u10(hashU(ivec2(x0, z1), 3u), 0), d = u10(hashU(ivec2(x1, z1), 3u), 0);
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

// ---- Style ------------------------------------------------------------------------------------------------------------------
float gTones, gSkyTop, gSkyHor, gSkyFall, gHalo, gHaloK, gBand, gBandW, gSea, gSwell, gRefl, gFoam, gSand, gCliffD, gCliffL, gHaze, gHazeTo, gElAdd, gSunScale, gCloud;
float gFoot, gBreath;                                               // pixel footprint (angle), breath of the sun band 
int gSun;                                                           // 0 disc, 1 huge pale disc, 2 none, 3 dim disc, 4 crescent
bool gStars;
void setStyle() {
  // Cold Dusk: navy sky, violet haze, a peach band on the sea horizon, pale sun disc
  gTones = 5.0; gSkyTop = 0.05; gSkyHor = 0.60; gSkyFall = 4.5; gHalo = 0.24; gHaloK = 6.0; gBand = 0.20; gBandW = 0.035; gSea = 0.09; gSwell = 0.10;
  gRefl = 0.80; gFoam = 0.85; gSand = 0.31; gCliffD = 0.0; gCliffL = 0.15; gHaze = 0.0030; gHazeTo = 0.50; gElAdd = 0.0; gSunScale = 1.0; gCloud = 0.16;
  gSun = 0; gStars = false;
  if (styleMode == 1) {            // Peach Haze: bright warm air, a huge pale sun, light sand, plum cliffs
    gTones = 5.0; gSkyTop = 0.48; gSkyHor = 0.90; gSkyFall = 3.0; gHalo = 0.10; gHaloK = 4.0; gBand = 0.06; gSea = 0.55; gSwell = 0.09;
    gRefl = 0.40; gFoam = 1.0; gSand = 0.72; gCliffD = 0.08; gCliffL = 0.34; gHaze = 0.0065; gHazeTo = 0.84; gElAdd = 5.0; gSunScale = 2.6; gCloud = -0.10; gSun = 1;
  } else if (styleMode == 2) {     // Mint Fog: pale mint, thick fog that swallows the cliffs, no sun at all
    gTones = 4.0; gSkyTop = 0.64; gSkyHor = 0.80; gSkyFall = 2.5; gHalo = 0.14; gHaloK = 2.5; gBand = 0.0; gSea = 0.50; gSwell = 0.11;
    gRefl = 0.25; gFoam = 1.0; gSand = 0.62; gCliffD = 0.0; gCliffL = 0.20; gHaze = 0.017; gHazeTo = 0.78; gCloud = 0.0; gSun = 2;
  } else if (styleMode == 3) {     // Blood Tide: red and black, half-set sun cut by black cloud bars, black sea, red foam, black fog
    gTones = 4.0; gSkyTop = 0.0; gSkyHor = 0.46; gSkyFall = 13.0; gHalo = 0.30; gHaloK = 8.0; gBand = 0.30; gBandW = 0.022; gSea = 0.0; gSwell = 0.0;
    gRefl = 0.60; gFoam = 0.66; gSand = 0.05; gCliffD = 0.0; gCliffL = 0.32; gHaze = 0.004; gHazeTo = 0.0; gElAdd = -5.6; gSunScale = 1.9; gCloud = -0.45; gSun = 3;
  } else if (styleMode == 4) {     // Drowned Moon: teal-black night, a thin crescent, stars, phosphorescent foam
    gTones = 5.0; gSkyTop = 0.0; gSkyHor = 0.20; gSkyFall = 5.0; gHalo = 0.12; gHaloK = 5.0; gBand = 0.05; gSea = 0.03; gSwell = 0.05;
    gRefl = 0.75; gFoam = 1.0; gSand = 0.13; gCliffD = 0.0; gCliffL = 0.34; gHaze = 0.005; gHazeTo = 0.10; gElAdd = 15.0; gSunScale = 1.5; gCloud = 0.10; gSun = 4; gStars = true;
  }
}
// Palette key from 5-bit channel numbers (0..31): the middle of a 15-bit bin, exact black and exact white kept.
vec3 k5(float r, float g, float b) {
  vec3 m = vec3(r, g, b);
  return (8.0 * m + 4.0 - 4.0 * step(m, vec3(0.5)) + 3.0 * step(vec3(30.5), m)) / 255.0;
}
vec3 styleKey(int i) {                                              // sRGB, darkest first
  if (styleMode == 1) return (i == 0) ? k5(8.0, 2.0, 5.0) : (i == 1) ? k5(20.0, 8.0, 8.0) : (i == 2) ? k5(29.0, 16.0, 10.0) : (i == 3) ? k5(31.0, 25.0, 16.0) : k5(31.0, 31.0, 27.0);
  if (styleMode == 2) return (i == 0) ? k5(1.0, 5.0, 5.0) : (i == 1) ? k5(8.0, 16.0, 14.0) : (i == 2) ? k5(18.0, 26.0, 21.0) : k5(27.0, 31.0, 26.0);
  if (styleMode == 3) return (i == 0) ? vec3(0.0) : (i == 1) ? k5(7.0, 0.0, 0.0) : (i == 2) ? k5(17.0, 0.0, 1.0) : k5(31.0, 4.0, 2.0);
  if (styleMode == 4) return (i == 0) ? vec3(0.0) : (i == 1) ? k5(0.0, 5.0, 5.0) : (i == 2) ? k5(1.0, 13.0, 11.0) : (i == 3) ? k5(9.0, 26.0, 18.0) : k5(27.0, 31.0, 23.0);
  return (i == 0) ? k5(0.0, 0.0, 3.0) : (i == 1) ? k5(5.0, 5.0, 14.0) : (i == 2) ? k5(15.0, 9.0, 19.0) : (i == 3) ? k5(30.0, 16.0, 12.0) : k5(31.0, 29.0, 22.0);
}

// ---- Dither: value 0..1 → one of the gTones tones of the style (Bayer 4×4 on the virtual pixel grid) -------------------------
float bayer4(vec2 cell) {
  ivec2 c = ivec2(cell) & 3;
  int x = c.x, xy = c.x ^ c.y;
  return (float(((xy & 1) << 3) | ((x & 1) << 2) | (xy & 2) | ((x & 2) >> 1)) + 0.5) / 16.0;
}
vec3 ditherPalette(float v, vec2 cell) {
  float x = pow(clamp(v, 0.0, 1.0), exp2(-1.2 * paletteVariant));
  // During break, tighten palette range gently; during groove, let bass breathe the dither threshold
  float breakK = u_awake * u_break;
  if (breakK > 0.0001) {
    x = mix(x, clamp((x - 0.10) * 0.80 + 0.07, 0.0, 1.0), breakK * 0.72);
  }
  float bassBreath = u_awake * (1.0 - u_break) * (u_bass - 0.35) * 0.16;
  float g = x * (gTones - 1.0) + bayer4(cell) - 0.5 + bassBreath;
  float lvl = clamp(floor(g) + smoothstep(0.47, 0.53, fract(g)), 0.0, gTones - 1.0);   // rounding softened over 6 % of a tone (P18)
  int i = int(min(floor(lvl), gTones - 2.0));
  return mix(styleKey(i), styleKey(i + 1), lvl - float(i));
}

// ---- Terrain: height of the cliffs (u > CORR_HI) and of the sea stacks (u < CORR_LO) above the beach plane; q = (u, z) ----------
float cliffEdge(float z) {
  float a = TAU * z / COAST_P;
  return 17.0 + 4.5 * sin(2.0 * a + 1.0) + 2.5 * sin(5.0 * a + 2.3);
}
float terrainH(vec2 q) {
  if (q.x > CORR_HI) {                                              // the cliffs: a steep wall, coves and headlands, a ragged top
    float a = TAU * q.y / COAST_P;
    float n = vnoise(vec2(q.x / 6.0, q.y / 8.0), 31);
    float d = q.x - cliffEdge(q.y) + 3.0 * (n - 0.5);
    float top = 0.60 + 0.24 * sin(3.0 * a + 4.0) + 0.10 * sin(7.0 * a + 0.5) + 0.34 * n;
    return 62.0 * scale * smoothstep(0.0, 4.0 + 6.0 * n, d) * top + 0.10 * max(d, 0.0);
  }
  if (q.x < CORR_LO) {                                              // sea stacks: one per 64 units, one of the four is huge
    float kz = floor(q.y / 64.0);
    int ki = int(kz) & 3;
    uint hs = hashU(ivec2(ki, 11), 5u);
    float big = (ki == 1) ? 1.0 : 0.0;
    float R = mix(6.0 + 9.0 * u10(hs, 0), 24.0, big);
    vec2 c = vec2(-mix(48.0 + 60.0 * u10(hs, 1), 64.0, big), (kz + 0.35 + 0.3 * u10(hs, 2)) * 64.0);
    float r = length(q - c) / R;
    if (r < 1.0) {
      float n = vnoise(q / 4.0, 63);
      return mix(16.0 + 26.0 * u10(hs, 1), 86.0, big) * scale * pow(1.0 - r, 0.55) * (0.72 + 0.5 * n);
    }
  }
  return 0.0;
}

// Walk along the ray: distance to the terrain before tMax, or -1. Bounded steps, the free corridor is jumped in one go, the contact
// is refined by bisection. `cov` = how deep the ray dives under the surface just after the contact, in pixel footprints: it falls to 0
// on a silhouette, so the caller fades the edge (P35).
float traceTerrain(vec3 ro, vec3 rd, float tMax, int steps, out float cov) {
  cov = 0.0;
  float t = 0.0, tPrev = 0.0, du = SIDE * rd.x;
  for (int i = 0; i < 80; i++) {
    if (i >= steps) break;
    vec3 p = ro + rd * t;
    float u = SIDE * p.x;
    if (p.y > HMAX && rd.y >= 0.0) break;
    if (u > CORR_LO && u < CORR_HI) {
      if (abs(du) < 1e-4) break;
      t += ((du > 0.0 ? CORR_HI : CORR_LO) - u) / du + 0.02;
      tPrev = t;
      if (t > tMax) break;
      continue;
    }
    float h = terrainH(vec2(u, p.z));
    if (p.y < h) {
      float lo = tPrev, hi = t;
      for (int k = 0; k < 6; k++) {
        float m = 0.5 * (lo + hi);
        vec3 pm = ro + rd * m;
        if (pm.y < terrainH(vec2(SIDE * pm.x, pm.z))) hi = m; else lo = m;
      }
      float fw = max(hi * gFoot, 1e-3);
      vec3 p2 = ro + rd * (hi + 3.0 * fw);
      cov = clamp((terrainH(vec2(SIDE * p2.x, p2.z)) - p2.y) / (1.5 * fw), 0.0, 1.0);
      return hi;
    }
    tPrev = t;
    t += clamp(0.5 * (p.y - h), 0.35 + 0.045 * t, 5.0 + 0.045 * t);
    if (t > tMax) break;
  }
  return -1.0;
}

// ---- Posts: one dark post per cell along z, standing in the surf (u between −16 and −8) ---------------------------------------
bool cellPost(int k, out vec3 ctr, out vec3 hs) {
  uint a = hashU(ivec2(k & 15, 23), 9u);
  ctr = vec3(0.0); hs = vec3(0.0);
  if (u10(a, 0) >= watchers) return false;
  uint b = hashU(ivec2(k & 15, 29), 9u);
  float hw = 0.30 + 0.28 * u10(b, 0), H = 3.2 + 7.5 * u10(b, 1) * u10(b, 1);
  ctr = vec3(SIDE * -(8.0 + 8.0 * u10(a, 1)), 0.5 * H, (float(k) + 0.2 + 0.6 * u10(a, 2)) * POST_CELL);
  hs = vec3(hw, 0.5 * H, hw);
  return true;
}
float tracePosts(vec3 ro, vec3 rd, float tMax, out vec3 nor, out float chord, out int hitPostK) {
  nor = vec3(0.0, 1.0, 0.0); chord = 0.0; hitPostK = -1;
  vec3 d = vec3(abs(rd.x) < 1e-5 ? 1e-5 : rd.x, abs(rd.y) < 1e-5 ? 1e-5 : rd.y, abs(rd.z) < 1e-5 ? 1e-5 : rd.z);
  vec3 inv = 1.0 / d;
  float kf = floor(ro.z / POST_CELL);
  int k = int(kf), stp = d.z > 0.0 ? 1 : -1;
  float tSide = ((kf + max(float(stp), 0.0)) * POST_CELL - ro.z) * inv.z, tDelta = abs(POST_CELL * inv.z), tCell = 0.0;
  for (int i = 0; i < 10; i++) {
    if (tCell > tMax) break;
    vec3 ctr, hs;
    if (cellPost(k, ctr, hs)) {
      vec3 n = (ctr - ro) * inv, kk = abs(inv) * hs;
      vec3 t1 = n - kk, t2 = n + kk;
      float tN = max(max(t1.x, t1.y), t1.z), tF = min(min(t2.x, t2.y), t2.z);
      if (tN < tF && tN > 0.0 && tN < tMax) {
        nor = -sign(d) * step(t1.yzx, t1.xyz) * step(t1.zxy, t1.xyz);
        chord = tF - tN;
        hitPostK = k;
        return tN;
      }
    }
    tCell = tSide; tSide += tDelta; k += stp;
  }
  return -1.0;
}

// ---- Sky: value of the sky in direction rd (gradient, halo, horizon band, cloud streaks, stars, the sun of the style) -----------
float skyV(vec3 rd, vec3 L, float ph, bool withSun) {
  float e = max(rd.y, 0.0);
  float v = mix(gSkyTop, gSkyHor, exp(-e * gSkyFall));
  vec3 dl = rd - L;
  float ang = length(dl);                                           // chord ≈ angle from the sun
  v += gHalo * gBreath * exp(-ang * gHaloK);
  if (gBand > 0.0) v += gBand * exp(-e / (gBandW * gBreath)) * (0.35 + 0.65 * exp(-ang * 1.5));   // the band on the sea horizon
  if (gStars && rd.y > 0.02) {                                      // stars: fixed in the world, one per cell of a coarse 3D grid
    vec3 sp = rd * 40.0, sc = floor(sp);
    uint h = hashU(ivec2(int(sc.x) + 131 * int(sc.y), int(sc.z)), 21u);
    vec3 q = sp - sc - (0.25 + 0.5 * vec3(u10(h, 0), u10(h, 1), u10(h, 2)));
    if ((h >> 30) == 0u) {
      float starTw = 1.0 + u_awake * u_high * (0.30 * sin(TAU * (u_barPhase + u10(h, 1))));
      v = max(v, 0.9 * starTw * (1.0 - smoothstep(0.006, 0.016, dot(q, q))) * smoothstep(0.02, 0.07, rd.y));
    }
  }
  float cl = 0.0;
  if (gCloud != 0.0 && rd.y > 0.004) {                              // long cloud streaks lying across the walk, swaying slowly there and back
    vec2 c = rd.xz / (rd.y + 0.16);
    float n = vnoise(vec2(c.x * 0.45 + 60.0 + 0.8 * sin(TAU * ph), c.y * 2.4 + 60.0), 127);
    n = 0.7 * n + 0.3 * vnoise(vec2(c.x * 1.1 + 20.0, c.y * 6.0 + 20.0), 127);
    cl = smoothstep(0.50, 0.72, n) * smoothstep(0.004, 0.05 + 0.3 * abs(rd.x), rd.y);
    if (gCloud > 0.0) v += gCloud * cl * (0.75 + 0.25 * exp(-e * 3.0));
  }
  if (withSun && gSun != 2) {
    float r = 0.06 * gSunScale, aa = max(gFoot, 1e-4);
    if (gSun == 1) v = mix(v, 1.0, 1.0 - smoothstep(r - aa - 0.02, r + aa + 0.02, ang));          // huge pale disc, soft rim
    else if (gSun == 4) {                                           // thin crescent
      vec3 sx = normalize(vec3(L.z, 0.0, -L.x));
      float m = (1.0 - smoothstep(r - aa, r + aa, ang)) * smoothstep(r - aa, r + aa, length(dl - 0.45 * r * sx + 0.25 * r * vec3(0.0, 1.0, 0.0)) * 1.08);
      v = mix(v, 1.0, m);
    } else v = mix(v, 1.0, 1.0 - smoothstep(r - aa, r + aa, ang));  // plain disc (Blood Tide: half under the horizon)
  }
  if (gCloud < 0.0) v *= 1.0 + gCloud * 2.0 * cl * (0.3 + 0.7 * exp(-e * 2.0))* 0.5;   // dark bars: over the sun and the band too
  return v;
}



// ---- Camera: slow "flyby" straight along +z (drift 0.5: gentle sway, breathing speed, small nods) ------------------------------
#define FLY_PERIOD 256.0
#define FLY_SWAY   2.5
#define CAM_HEIGHT 3.0
#define CAM_FOV    50.0
float flyPitch(float a) { return 0.07 + 0.02 * sin(a + 0.7); }
void camera(float ph, vec2 fragCoord, out vec3 ro, out vec3 rd) {
  float f = 0.5 / tan(radians(CAM_FOV) * 0.5) * fovFit();
  pixelAngleNow = 1.0 / (f * u_resolution.y);
  vec2 uv = (fragCoord - 0.5 * u_resolution) / u_resolution.y;
  float a = TAU * fract(ph);
  float W = 0.5;                                                      // 1 - camFlyDrift
  float s = FLY_PERIOD * (a / TAU - 0.35 * W * sin(2.0 * a) / (2.0 * TAU));
  ro = vec3(-W * FLY_SWAY * sin(2.0 * a + 0.6), CAM_HEIGHT * (1.0 + W * 0.12 * sin(3.0 * a + 1.3)) + u_awake * (1.85 - 0.65 * u_break), s);
  vec2 m = (mouse01() - 0.5) * MOUSE_PARALLAX;
  float yaw = 0.5 * PI + 0.18 * W * sin(2.0 * a + 1.0) - 0.10 * m.x;
  float pitch = flyPitch(a) + 0.05 * m.y + u_awake * ((styleMode == 4 ? 0.095 : 0.068) - 0.03 * u_break);
  float roll = W * 0.04 * sin(2.0 * a);
  vec3 fwd = vec3(cos(pitch) * cos(yaw), sin(pitch), cos(pitch) * sin(yaw));
  vec3 right = normalize(cross(fwd, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(right, fwd);
  float cr = cos(roll), sr = sin(roll);
  uv = vec2(cr * uv.x - sr * uv.y, sr * uv.x + cr * uv.y);
  rd = normalize(uv.x * right + uv.y * up + f * fwd);
}

vec3 renderScene(vec2 fragCoord, float ph) {
  vec3 ro, rd;
  camera(ph, fragCoord, ro, rd);
  setStyle();

  float cellPx = pixelCell();
  float footK = pixelAngle() * cellPx;
  gFoot = footK;
  float wv = fract(ph * float(speed));                              // wave cycle
  float grooveAct = u_awake * (1.0 - u_break);
  float kick = grooveAct * (0.42 * u_beat + 0.25 * u_drop);
  gBreath = 1.0 + grooveAct * (0.12 * u_bass + 0.14 * u_beat + 0.22 * u_drop);

  // Layer A wake-up: sun/moon rises higher & larger, river reflection & horizon band light up
  gSunScale *= 1.0 + u_awake * ((styleMode == 4 ? 0.28 : 0.42) * (1.0 - 0.35 * u_break) + 0.10 * u_drop);
  gRefl *= 1.0 + u_awake * (0.24 * (1.0 - 0.45 * u_break) + 0.10 * u_drop);
  gBand *= 1.0 + u_awake * (0.20 * (1.0 - 0.5 * u_break) + 0.12 * u_drop);

  // The sun/moon: ahead of the walk, over the sea; wakes higher above the horizon when music plays.
  float wakeElDeg = (styleMode == 4 ? 4.0 : 11.0) * (1.0 - 0.55 * u_break);
  float el = radians(clamp(mix(1.5, 17.0, sunHeight) + gElAdd + u_awake * wakeElDeg, -4.0, 60.0));
  vec3 L = vec3(-SIDE * 0.42 * cos(el), sin(el), 0.9075 * cos(el));

  float tG = (rd.y < -1e-4) ? -ro.y / rd.y : 1e9;
  bool ground = tG < 1e8;
  float tMax = min(tG, COAST_FAR);
  vec3 hd = normalize(vec3(rd.x, 0.0, rd.z) + vec3(0.0, 0.0, 1e-5));
  float mist = gHaze * (0.35 + 1.3 * energy);

  // What lies behind the objects: the sky, or the plane of the beach and the sea.
  float vB;
  if (ground) {
    float hz = skyV(hd, L, ph, true);                               // the far plane takes the value of the horizon above it (no seam)
    float farK = smoothstep(0.45 * COAST_FAR, COAST_FAR, tG);
    vB = hz;
    if (farK < 1.0) {
      vec3 pos = ro + rd * tG;
      float u = SIDE * pos.x, a = TAU * pos.z / COAST_P;
      float foot = tG * footK / max(-rd.y, 0.02);
      float lace = 1.2 * sin(6.0 * a + 0.4) + 0.7 * sin(17.0 * a + 2.0) + 0.5 * sin(41.0 * a + 4.4 * sin(TAU * wv));
      float reach = 2.6 * waves;
      float shore = -6.5 + lace * (0.4 + 0.6 * waves) + reach * sin(TAU * wv) + 3.4 * kick * (0.3 + waves);
      float wetTop = -6.5 + lace * (0.4 + 0.6 * waves) + reach + 1.2;
      float d = shore - u;                                          // > 0: in the water
      vec3 rr = vec3(rd.x, -rd.y, rd.z);
      float v;
      float foamM = 0.0;
      if (d > 0.0) {                                                // the sea: swell bands rolling to the shore, foam lines, the road of the sun
        float wob = 0.6 * sin(3.0 * a + 1.0) + 0.3 * sin(11.0 * a);
        float s = sin(TAU * (d / 11.0 + wv + 0.22 * kick + wob * 0.2));
        float fadeS = 1.0 - smoothstep(2.0, 7.0, foot);
        float s2 = sin(TAU * (d / 4.5 + wv + 0.22 * kick + wob * 0.35));
        float fadeF = 1.0 - smoothstep(0.7, 3.0, foot);
        rr = normalize(vec3(rd.x + 0.035 * s2 * fadeF * waves, -rd.y * (1.0 + 0.5 * s * fadeS * waves) + 0.004, rd.z));
        v = gSea + gSwell * s * fadeS * (0.3 + waves);
        float refl = skyV(rr, L, ph, lightEnabled);
        v += gRefl * (refl - gSkyHor * 0.55) * (0.55 + 0.45 * s2 * fadeF);
        // Layer B groove: luminous wave runs up the sun/moon road toward the camera on every kick
        if (grooveAct > 0.001) {
          float sunRoad = pow(max(dot(hd, normalize(vec3(L.x, 0.0, L.z))), 0.0), 7.0);
          float waveDist = mix(125.0, 5.0, u_beatPhase);
          float wavePulse = exp(-pow((tG - waveDist) / 14.0, 2.0)) * (0.35 + 0.65 * u_beat + 0.35 * u_drop);
          v += grooveAct * (0.19 * wavePulse * (0.28 + 0.72 * sunRoad) + 0.05 * u_groove * sunRoad);
        }
        foamM = smoothstep(0.80, 0.97, s2) * fadeF * exp(-d / 16.0) * (0.25 + waves + grooveAct * 0.18 * u_high);        // crest lines, brighter near the shore
        foamM = max(foamM, (1.0 - smoothstep(0.0, 0.5 + 0.6 * waves + max(foot, 0.0), d)));     // the edge of the surf
        v = mix(v, gFoam, clamp(foamM, 0.0, 1.0));
      } else if (u < wetTop) {                                      // wet sand: dark and glossy, it mirrors the sky
        float w = smoothstep(wetTop, wetTop - 1.2, u);
        v = mix(gSand, mix(0.4 * gSand, skyV(rr, L, ph, lightEnabled), 0.62), w);
        foamM = 0.25 * w;
      } else {                                                      // dry sand: grain, a trail of footprints ahead
        float det = 1.0 - smoothstep(0.15, 0.6, foot);
        v = gSand + 0.06 * (vnoise(pos.xz * vec2(SIDE, 1.0) * 2.0, 511) - 0.5) * det;
        float kz = floor(pos.z / 1.6);
        float sd = (mod(kz, 2.0) < 0.5) ? 0.34 : -0.34;
        vec2 fp = vec2(u - 2.2 - 1.3 * sin(4.0 * a) - sd, pos.z - (kz + 0.5) * 1.6) / vec2(0.24, 0.46);
        v -= 0.6 * gSand * (1.0 - smoothstep(0.5, 1.0 + 2.0 * foot, dot(fp, fp))) * det;
        v *= 0.82 + 0.18 * smoothstep(CORR_HI - 2.0, CORR_HI + 6.0, cliffEdge(pos.z) - u + 4.0);   // darker at the foot of the cliff
      }
      v = mix(v, gHazeTo, 1.0 - exp(-tG * mist));
      vB = mix(v, hz, farK);
    }
  } else vB = skyV(rd, L, ph, true);

  // Cliffs and sea stacks.
  float v = vB, t = COAST_FAR;
  bool solid = ground;
  vec4 hit = vec4(0.0, ground ? 0.0 : 1.0, 0.0, 0.0);
  if (ground) t = tMax;
  float cov;
  float farT = COAST_FAR;
  float tT = traceTerrain(ro, rd, min(tMax, farT), 72, cov);
  if (tT > 0.0) {
    vec3 pos = ro + rd * tT;
    vec2 q = vec2(SIDE * pos.x, pos.z);
    float fw = max(tT * footK, 1e-3), e = max(0.3, 1.5 * fw);
    vec3 n = normalize(vec3(-(terrainH(q + vec2(e, 0.0)) - terrainH(q - vec2(e, 0.0))) * SIDE, 2.0 * e, -(terrainH(q + vec2(0.0, e)) - terrainH(q - vec2(0.0, e)))));
    float dif = lightEnabled ? pow(max(dot(n, L), 0.0), 0.7) : 0.0;
    float det = 1.0 - smoothstep(0.5, 2.5, fw);
    float strata = mix(0.5, smoothstep(0.15, 0.85, 0.5 + 0.5 * sin(pos.y * 0.95 + 6.0 * vnoise(q / 8.0, 31))), det);   // tilted beds of rock, melted far away
    float vT = gCliffD + gCliffL * dif + 0.34 * (0.25 + gCliffL) * strata * (0.45 + 0.55 * dif + 0.4 * n.y) + 0.10 * gSkyHor * n.y;
    vT *= 0.45 + 0.55 * smoothstep(0.0, 5.0, pos.y);                // wet and dark at the foot
    vT = mix(vT, mix(gHazeTo, skyV(hd, L, ph, false), 0.5), 1.0 - exp(-tT * mist));
    float aT = cov * (1.0 - smoothstep(0.6 * farT, 0.95 * farT, tT));
    if (ground) aT *= clamp((tG - tT) * max(-rd.y, 0.02) / fw, 0.0, 1.0);
    v = mix(v, vT, aT);
    if (aT > 0.5) { t = tT; solid = true; hit.y = 1.0; }
  }

  // The posts: black watchers in the surf, a thin lit side (Beat 1 illuminates a monolith).
  if (watchers > 0.0) {
    vec3 nor;
    float chord;
    int hitPostK;
    float tO = tracePosts(ro, rd, min(tMax, (tT > 0.0) ? tT : tMax), nor, chord, hitPostK);
    if (tO > 0.0) {
      vec3 pos = ro + rd * tO;
      float fw = max(tO * footK, 1e-4);
      float aO = clamp(chord / (1.5 * fw), 0.0, 1.0);
      if (ground) aO *= clamp((tG - tO) * max(-rd.y, 0.02) / fw, 0.0, 1.0);
      float dif = lightEnabled ? max(dot(nor, L), 0.0) : 0.0;
      float vO = gCliffD + 0.9 * gCliffL * dif;
      if (grooveAct > 0.001) {
        int activeBand = int(floor(u_phrase * 8.0)) & 1;
        float postMatch = ((hitPostK & 1) == activeBand) ? 1.0 : 0.25;
        vO += grooveAct * (u_downbeat * 0.62 * postMatch + u_drop * 0.45) * (0.45 + 0.55 * dif);
      }
      vO = mix(vO, gHazeTo, 1.0 - exp(-tO * mist));
      aO *= 1.0 - smoothstep(110.0, 150.0, tO);
      v = mix(v, vO, aO);
      if (aO > 0.5) { t = tO; solid = true; hit.y = 1.0; }
    }
  }

  // Lo-fi, before the dither: scanlines, a hum bar rolling up the picture, tape noise in short horizontal runs (two draws faded).
  vec2 cell = floor(fragCoord / cellPx);
  if (lofi > 0.0) {
    float rows = max(u_resolution.y / cellPx, 1.0);
    float yb = fract(cell.y / rows - wv);
    float hum = smoothstep(0.0, 0.05, yb) * (1.0 - smoothstep(0.05, 0.32, yb));
    float c8 = wv * 8.0, i8 = floor(c8);
    ivec2 blk = ivec2(int(cell.x) >> 2, int(cell.y));
    float n0 = u10(hashU(blk & 1023, 40u + uint(i8)), 0), n1 = u10(hashU(blk & 1023, 40u + uint(mod(i8 + 1.0, 8.0))), 0);
    float tn = mix(n0, n1, smoothstep(0.3, 0.7, c8 - i8)) - 0.5;
    v = v * (1.0 - 0.10 * lofi * mod(cell.y, 2.0)) + lofi * (0.07 * hum + 0.11 * tn) * (0.25 + v);
  }

  return ditherPalette(v, cell);
}

// ---- Output -----------------------------------------------------------------------------------------------------------------
void main() {
  float cell = pixelCell();
  vec2 vcell = floor(gl_FragCoord.xy / cell);                          // the picture is read once per virtual pixel
  vec2 fc = (vcell + 0.5) * cell;
  float ph = fract(u_time / LOOP_SECONDS);
  vec3 col = (renderScene(fc, ph));
  if (u_awake > 0.0001) {
    float hueAng = u_awake * ((styleMode == 4 ? -0.14 : 0.14) + 0.10 * sin(TAU * u_phrase) - 0.08 * u_break);
    col = audioHueShift(col, hueAng);
  }
  col = quantize5bit(clamp(col, 0.0, 1.0), vcell);
  col *= clamp(u_intensity, 0.0, 1.0);
  fragColor = vec4(col, 1.0);
}
