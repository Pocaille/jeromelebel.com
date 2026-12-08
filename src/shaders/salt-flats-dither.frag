#version 300 es
// SALT FLATS DITHER — standalone WebGL2 background for the portfolio.
// A slow flight over a cracked salt flat at dusk: tall monoliths and slabs with long shadows, a low sun, heat shimmer on the horizon.
// Exported from ShaderPusher look "salt-flats-dither" (v1, preset "start"), 2026-12-06.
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
const int   styleMode = 0;            // 0 Original (default) · 1 1-Bit · 2 Pocket Green · 3 Moon Night · 4 Blood · 5 Eclipse
const int   speed = 2;                // shimmer / cloud-bar cycles per loop
const float monoliths = 0.55;
const float scale = 1.0;              // slab size
const float sunHeight = 0.3;
const float sunSize = 1.0;
const float crackAmount = 0.6;
const float energy = 0.5;             // heat shimmer + mirage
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

#define CELL 40.0                                                   // one object per cell of this size (world units)
#define ZCELLS 8                                                    // the scene repeats every ZCELLS cells along the flight (power of 2)
#define SALT_FAR 420.0                                              // objects and ground melt into the horizon before this distance
#define HMAX 76.0                                                   // nothing is taller than this
#define POLY 2.5                                                    // size of a salt polygon (CELL × ZCELLS / POLY = 128 polygons per period)

// Whole-number hash (same bits on every GPU, P17).
uint hashU(ivec2 c, uint salt) {
  uint h = uint(c.x + 32768) * 0x9E3779B1u ^ uint(c.y + 32768) * 0x85EBCA77u ^ salt * 0xC2B2AE3Du;
  h ^= h >> 15; h *= 0x2C1B3C6Du; h ^= h >> 12; h *= 0x297A2D39u; h ^= h >> 15;
  return h;
}
float u10(uint h, int k) { return float((h >> uint(10 * k)) & 1023u) / 1024.0; }   // three 10-bit numbers per hash

// ---- Style ------------------------------------------------------------------------------------------------------------------
float gTones, gSkyTop, gSkyHor, gSkyFall, gHalo, gHaloK, gGround, gShadow, gCrack, gHaze, gHazeTo, gFaceDark, gFaceLit, gElAdd, gSunScale, gGlare, gBars, gHazeSky, gFoot;
int gSun;                                                           // 0 disc, 1 square, 2 moon, 3 eclipse ring
bool gStars;
void setStyle() {
  // Original: orange dusk, bright horizon, dark monoliths against the light
  gTones = 5.0; gSkyTop = 0.34; gSkyHor = 0.80; gSkyFall = 5.0; gHalo = 0.22; gHaloK = 9.0; gGround = 0.60; gShadow = 0.16; gCrack = -0.42;
  gHaze = 0.0035; gHazeTo = 0.78; gFaceDark = 0.06; gFaceLit = 0.50; gElAdd = 0.0; gSunScale = 1.0; gGlare = 0.30; gBars = -0.12; gSun = 0; gStars = false; gHazeSky = 1.0;
  if (styleMode == 1) {            // 1-Bit: black sky, white disc, no haze, hard shadows
    gTones = 2.0; gSkyTop = 0.0; gSkyHor = 0.42; gSkyFall = 9.0; gHalo = 0.25; gHaloK = 30.0; gGround = 0.64; gShadow = 0.0; gCrack = -0.75;
    gHaze = 0.0008; gHazeTo = 0.5; gFaceDark = 0.0; gFaceLit = 1.0; gElAdd = 7.0; gGlare = 0.5; gBars = -0.3;
  } else if (styleMode == 2) {     // Pocket Green: four greens, square sun, thick haze
    gTones = 4.0; gSkyTop = 0.52; gSkyHor = 0.86; gSkyFall = 4.0; gHalo = 0.10; gHaloK = 14.0; gGround = 0.62; gShadow = 0.14; gCrack = -0.34;
    gHaze = 0.0075; gHazeTo = 0.84; gFaceDark = 0.0; gFaceLit = 0.40; gElAdd = 4.0; gSunScale = 1.15; gGlare = 0.15; gBars = 0.14; gSun = 1;
  } else if (styleMode == 3) {     // Moon Night: cyan night, a huge moon, stars, moonlit path on the salt
    gTones = 5.0; gSkyTop = 0.0; gSkyHor = 0.30; gSkyFall = 6.0; gHalo = 0.16; gHaloK = 5.0; gGround = 0.30; gShadow = 0.03; gCrack = -0.22;
    gHaze = 0.003; gHazeTo = 0.28; gFaceDark = 0.0; gFaceLit = 0.46; gElAdd = 13.0; gSunScale = 3.6; gGlare = 0.50; gBars = -0.10; gSun = 2; gStars = true;
  } else if (styleMode == 4) {     // Blood: red and black, half-set sun, black fog, the cracks glow
    gTones = 4.0; gSkyTop = 0.0; gSkyHor = 0.62; gSkyFall = 16.0; gHalo = 0.30; gHaloK = 14.0; gGround = 0.07; gShadow = 0.0; gCrack = 0.75;
    gHaze = 0.007; gHazeTo = 0.0; gFaceDark = 0.0; gFaceLit = 0.36; gElAdd = -8.0; gSunScale = 1.9; gGlare = 0.42; gBars = -0.35; gHazeSky = 0.0;
  } else if (styleMode == 5) {     // Eclipse: violet-black, thin ring of an eclipsed sun, stars, rim-lit stones
    gTones = 5.0; gSkyTop = 0.0; gSkyHor = 0.20; gSkyFall = 10.0; gHalo = 0.34; gHaloK = 22.0; gGround = 0.15; gShadow = 0.0; gCrack = -0.15;
    gHaze = 0.004; gHazeTo = 0.10; gFaceDark = 0.0; gFaceLit = 0.70; gElAdd = 9.0; gSunScale = 1.9; gGlare = 0.36; gBars = 0.0; gSun = 3; gStars = true; gHazeSky = 0.6;
  }
}
// Palette key from 5-bit channel numbers (0..31): the middle of a 15-bit bin (8 m + 4)/255, exact black and exact white kept.
vec3 k5(float r, float g, float b) {
  vec3 m = vec3(r, g, b);
  return (8.0 * m + 4.0 - 4.0 * step(m, vec3(0.5)) + 3.0 * step(vec3(30.5), m)) / 255.0;
}
vec3 styleKey(int i) {                                              // sRGB, darkest first
  if (styleMode == 1) return (i == 0) ? vec3(0.0) : vec3(1.0);
  if (styleMode == 2) return (i == 0) ? k5(1.0, 6.0, 2.0) : (i == 1) ? k5(6.0, 12.0, 6.0) : (i == 2) ? k5(17.0, 21.0, 2.0) : k5(26.0, 30.0, 9.0);
  if (styleMode == 3) return (i == 0) ? vec3(0.0) : (i == 1) ? k5(0.0, 5.0, 9.0) : (i == 2) ? k5(1.0, 14.0, 19.0) : (i == 3) ? k5(15.0, 28.0, 30.0) : vec3(1.0);
  if (styleMode == 4) return (i == 0) ? vec3(0.0) : (i == 1) ? k5(8.0, 0.0, 0.0) : (i == 2) ? k5(19.0, 0.0, 1.0) : k5(31.0, 5.0, 2.0);
  if (styleMode == 5) return (i == 0) ? vec3(0.0) : (i == 1) ? k5(4.0, 1.0, 9.0) : (i == 2) ? k5(12.0, 5.0, 20.0) : (i == 3) ? k5(25.0, 20.0, 31.0) : vec3(1.0);
  return (i == 0) ? k5(2.0, 0.0, 1.0) : (i == 1) ? k5(14.0, 4.0, 2.0) : (i == 2) ? k5(27.0, 12.0, 3.0) : (i == 3) ? k5(31.0, 24.0, 12.0) : k5(31.0, 31.0, 27.0);
}

// ---- Dither: value 0..1 → one of the gTones tones of the style (Bayer 4×4 on the virtual pixel grid) -------------------------
float bayer4(vec2 cell) {
  ivec2 c = ivec2(cell) & 3;
  int x = c.x, xy = c.x ^ c.y;
  return (float(((xy & 1) << 3) | ((x & 1) << 2) | (xy & 2) | ((x & 2) >> 1)) + 0.5) / 16.0;
}
vec3 ditherPalette(float v, vec2 fragCoord, float ph) {
  float cellPx = pixelCell();
  vec2 cell = floor(fragCoord / cellPx);
  float thr = bayer4(cell);
  float x = pow(clamp(v, 0.0, 1.0), exp2(-1.2 * paletteVariant));
  float g = x * (gTones - 1.0) + thr - 0.5;
  float lvl = clamp(floor(g) + smoothstep(0.47, 0.53, fract(g)), 0.0, gTones - 1.0);   // rounding softened over 6 % of a tone (P18)
  int i = int(min(floor(lvl), gTones - 2.0));
  return mix(styleKey(i), styleKey(i + 1), lvl - float(i));
}

// ---- Objects: one box per cell (a thin monolith, sometimes a huge slab, or nothing) -------------------------------------------
// The box stays 1 unit inside its cell, so the first box met by the grid walk is the nearest. The two columns next to x = 0 keep
// a corridor of ±9 units free: the camera (Flyby along z, sway ±CAM_FLY_SWAY) never meets a stone.
bool cellObject(ivec2 c, out vec3 ctr, out vec3 hs) {
  ivec2 w = ivec2(c.x & 15, c.y & (ZCELLS - 1));
  uint a = hashU(w, 1u);
  float h0 = u10(a, 0);
  bool slab = h0 < 0.12 && scale > 0.05;
  ctr = vec3(0.0); hs = vec3(0.0);
  if (!slab && (h0 < 0.12 || h0 > 0.12 + 0.5 * monoliths)) return false;
  uint b = hashU(w, 2u);
  float hw, hd, H;
  if (slab) {
    hw = (5.0 + 4.0 * u10(a, 1)) * scale; hd = 0.7 + 0.6 * u10(a, 2); H = (26.0 + 30.0 * u10(b, 0)) * scale;
    if (u10(b, 1) > 0.72) { float tmp = hw; hw = hd; hd = tmp; }  // some slabs stand edge-on
  } else {
    float k = u10(b, 0);
    hw = 0.55 + 0.8 * u10(a, 1); hd = 0.4 + 0.5 * u10(a, 2); H = 7.0 + 22.0 * k * k;
  }
  // Layer A wake-up: monoliths rise taller; subtle height swell on bass/drop
  if (u_awake > 0.0001) {
    float hScale = 1.0 + u_awake * (0.26 * (1.0 - 0.45 * u_break) + 0.07 * u_bass * (1.0 - u_break) + 0.10 * u_drop);
    H = min(H * hScale, HMAX - 1.0);
  }
  float lo = hw + 1.0, hi = CELL - hw - 1.0;
  if (c.x == 0) lo = 9.0 + hw;
  if (c.x == -1) hi = CELL - 9.0 - hw;
  float lz = hd + 1.0;
  ctr = vec3((float(c.x) + 0.0) * CELL + mix(lo, hi, u10(b, 2)), 0.5 * H, float(c.y) * CELL + mix(lz, CELL - lz, u10(a, 1) * 0.37 + u10(b, 1) * 0.63));
  hs = vec3(hw, 0.5 * H, hd);
  return true;
}

// Grid walk along the ray: distance to the first box before tMax, or -1. `steps` cells at most. `chord` = length of the ray inside
// that box: it falls to 0 on the silhouette, so the caller fades the edge over one pixel (P35, and no hit / miss coin toss between GPUs, P18).
float traceObjects(vec3 ro, vec3 rd, float tMax, int steps, out vec3 nor, out float chord) {
  nor = vec3(0.0, 1.0, 0.0); chord = 0.0;
  vec3 d = vec3(abs(rd.x) < 1e-5 ? 1e-5 : rd.x, abs(rd.y) < 1e-5 ? 1e-5 : rd.y, abs(rd.z) < 1e-5 ? 1e-5 : rd.z);
  vec3 inv = 1.0 / d;
  vec2 cf = floor(ro.xz / CELL);
  ivec2 c = ivec2(cf);
  ivec2 stp = ivec2(d.x > 0.0 ? 1 : -1, d.z > 0.0 ? 1 : -1);
  vec2 tDelta = abs(CELL * inv.xz);
  vec2 tSide = ((cf + max(vec2(stp), 0.0)) * CELL - ro.xz) * inv.xz;
  float tCell = 0.0;
  for (int i = 0; i < 16; i++) {
    if (i >= steps || tCell > tMax) break;
    if (ro.y + d.y * tCell > HMAX && d.y > 0.0) break;              // above every stone and rising
    vec3 ctr, hs;
    if (cellObject(c, ctr, hs)) {
      vec3 n = (ctr - ro) * inv, k = abs(inv) * hs;
      vec3 t1 = n - k, t2 = n + k;
      float tN = max(max(t1.x, t1.y), t1.z), tF = min(min(t2.x, t2.y), t2.z);
      if (tN < tF && tN > 0.0 && tN < tMax) {
        nor = -sign(d) * step(t1.yzx, t1.xyz) * step(t1.zxy, t1.xyz);
        chord = tF - tN;                                            // length of the ray inside the box: 0 on the silhouette (edge filter)
        return tN;
      }
    }
    if (tSide.x < tSide.y) { tCell = tSide.x; tSide.x += tDelta.x; c.x += stp.x; }
    else { tCell = tSide.y; tSide.y += tDelta.y; c.y += stp.y; }
  }
  return -1.0;
}

// ---- Salt polygons: distance to the nearest crack (in polygon units) and a number per plate -------------------------------------
vec2 polySite(ivec2 c) {
  uint h = hashU(ivec2(c.x & 127, c.y & 127), 7u);
  return 0.15 + 0.7 * vec2(u10(h, 0), u10(h, 1));
}
float saltCracks(vec2 p, out float plate) {
  vec2 fl = floor(p), f = p - fl;
  ivec2 ip = ivec2(fl);
  ivec2 mg = ivec2(0);
  vec2 mr = vec2(0.0);
  float md = 8.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    ivec2 g = ivec2(i, j);
    vec2 r = vec2(g) + polySite(ip + g) - f;
    float d = dot(r, r);
    if (d < md) { md = d; mr = r; mg = g; }
  }
  plate = u10(hashU(ivec2((ip.x + mg.x) & 127, (ip.y + mg.y) & 127), 9u), 0);
  md = 8.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    ivec2 g = mg + ivec2(i, j);
    vec2 r = vec2(g) + polySite(ip + g) - f;
    vec2 dr = r - mr;
    float l2 = dot(dr, dr);
    if (l2 > 1e-5) md = min(md, dot(0.5 * (mr + r), dr * inversesqrt(l2)));
  }
  return md;
}

// ---- Sky: value of the sky in direction rd (gradient, halo, cloud bars, stars, the sun of the style) ------------------------------
float skyValue(vec3 rd, vec3 L, float ph, bool withSun) {
  float e = max(rd.y, 0.0);
  float v = mix(gSkyTop, gSkyHor, exp(-e * gSkyFall));
  vec3 dl = rd - L;
  float ang = length(dl);                                           // chord ≈ angle from the sun
  v += gHalo * exp(-ang * gHaloK);
  if (gStars && rd.y > 0.02) {                                      // stars: fixed in the world, one per cell of a coarse 3D grid
    vec3 sp = rd * 46.0, sc = floor(sp);
    uint h = hashU(ivec2(int(sc.x) + 131 * int(sc.y), int(sc.z)), 21u);
    vec3 q = sp - sc - (0.25 + 0.5 * vec3(u10(h, 0), u10(h, 1), u10(h, 2)));
    if ((h >> 30) == 0u) v = max(v, 0.9 * (1.0 - smoothstep(0.006, 0.014, dot(q, q))) * smoothstep(0.02, 0.07, rd.y));
  }
  if (gBars != 0.0 && e > 1.0 / 46.0 && e < 0.97) {               // thin cloud bars drifting around the sky
    float er = e * 46.0, row = floor(er), fr = er - row;
    uint h = hashU(ivec2(int(row), 5), 33u);
    if (u10(h, 0) < 0.42) {
      float aaR = clamp(gFoot * 46.0, 0.02, 0.5);                   // top and bottom of a bar filtered to the pixel
      float edge = smoothstep(0.0, aaR, fr) * smoothstep(0.0, aaR, 1.0 - fr);
      float azi = atan(rd.x, rd.z);
      float n = 2.0 + floor(u10(h, 1) * 3.0);                       // whole waves around the horizon: no seam behind
      float w = sin(azi * n + TAU * (u10(h, 2) + fract(ph * float(speed)) * (u10(h, 1) < 0.5 ? 1.0 : -1.0)));
      v += gBars * edge * smoothstep(0.3, 0.9, w) * mix(0.5, 1.0, 1.0 - smoothstep(0.2, 0.34, e)) * (1.0 - smoothstep(0.85, 0.97, e));
    }
  }
  if (!withSun) return v;
  float r = 0.055 * sunSize * gSunScale, aa = max(gFoot, 1e-4);     // every edge of the disc filtered to the pixel footprint
  if (gSun == 1) {                                                  // square sun
    vec3 sx = normalize(vec3(L.z, 0.0, -L.x)), sy = cross(sx, L);
    vec2 u = vec2(dot(dl, sx), dot(dl, sy));
    v = mix(v, 1.0, 1.0 - smoothstep(0.85 * r - aa, 0.85 * r + aa, max(abs(u.x), abs(u.y))));
  } else if (gSun == 2) {                                           // huge moon: seas and a soft terminator
    float m = 1.0 - smoothstep(r - aa, r + aa, ang);
    if (m > 0.0) {
      vec3 sx = normalize(vec3(L.z, 0.0, -L.x)), sy = cross(sx, L);
      vec2 u = vec2(dot(dl, sx), dot(dl, sy)) / r;
      float seas = sin(u.x * 5.0 + 1.0) * sin(u.y * 4.0 - 0.5) + 0.6 * sin(u.x * 9.0 - u.y * 7.0);
      v = mix(v, 0.97 - 0.16 * smoothstep(0.1, 0.7, seas) - 0.5 * smoothstep(0.25, 1.05, u.x * 0.8 - u.y * 0.45 + 0.35), m);
    }
  } else if (gSun == 3) {                                           // eclipse: black disc, thin white ring, corona
    float o = max(ang - r, 0.0);
    v = smoothstep(r - aa, r + aa, ang) * (max(v, 1.25 * exp(-o / (0.10 * r))) + 0.30 * exp(-o / (0.9 * r)));
  } else v = mix(v, 1.0, 1.0 - smoothstep(r - aa, r + aa, ang));    // plain disc
  return v;
}



// ---- Camera: slow "flyby" straight along +z (drift 0.5: gentle sway, breathing speed, small nods) ------------------------------
#define FLY_PERIOD (CELL * float(ZCELLS))
#define FLY_SWAY   6.0
#define CAM_HEIGHT 3.0
#define CAM_FOV    50.0
float flyPitch(float a) { return 0.075 + 0.02 * sin(a + 0.7); }
void camera(float ph, vec2 fragCoord, out vec3 ro, out vec3 rd) {
  float f = 0.5 / tan(radians(CAM_FOV) * 0.5) * fovFit();
  pixelAngleNow = 1.0 / (f * u_resolution.y);
  vec2 uv = (fragCoord - 0.5 * u_resolution) / u_resolution.y;
  float a = TAU * fract(ph);
  float W = 0.5;                                                      // 1 - camFlyDrift
  float s = FLY_PERIOD * (a / TAU - 0.35 * W * sin(2.0 * a) / (2.0 * TAU));
  ro = vec3(-W * FLY_SWAY * sin(2.0 * a + 0.6), CAM_HEIGHT * (1.0 + W * 0.12 * sin(3.0 * a + 1.3)) + u_awake * (1.25 - 0.55 * u_break), s);
  vec2 m = (mouse01() - 0.5) * MOUSE_PARALLAX;
  float yaw = 0.5 * PI + 0.18 * W * sin(2.0 * a + 1.0) - 0.10 * m.x;
  float pitch = flyPitch(a) + 0.05 * m.y + u_awake * (0.045 - 0.040 * u_break);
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

  // The sun: ahead of the flight; rises higher on wake-up, Beat 1 pivots monolith shadows cleanly
  float grooveAct = u_awake * (1.0 - u_break);
  float mirrorK = u_awake * u_break;
  float wakeSunDeg = u_awake * (10.0 * (1.0 - u_break) - 3.0 * u_break);
  float el = radians(clamp(mix(3.0, 28.0, sunHeight) + gElAdd + wakeSunDeg, 1.2, 60.0));
  float az = radians(104.0);
  float azS = az + radians(grooveAct * (13.0 * u_downbeat + 4.5 * sin(TAU * u_barPhase)));
  vec3 L = vec3(cos(el) * cos(az), sin(el), cos(el) * sin(az));
  vec3 Ls = vec3(cos(el) * cos(azS), sin(el), cos(el) * sin(azS));

  // Heat shimmer (Energy): softens during mirror break so the Salar de Uyuni reflection reads cleanly
  float heat = energy * (1.0 - 0.72 * mirrorK);
  float shim = heat * exp(-abs(rd.y) * 26.0);
  if (shim > 0.002) {
    float sw = sin(rd.y * 520.0 + TAU * fract(ph * float(speed) * 2.0));
    rd = normalize(rd + 0.007 * shim * sw * normalize(vec3(rd.z, 0.0, -rd.x) + vec3(1e-4, 0.0, 0.0)));
  }

  float footK = pixelAngle() * pixelCell();                         // the picture is read once per virtual pixel
  gFoot = footK;
  float tG = (rd.y < -1e-4) ? -ro.y / rd.y : 1e9;
  bool ground = tG < 1e8;
  vec3 nor;
  float chord;
  float tO = traceObjects(ro, rd, min(tG, SALT_FAR), 16, nor, chord);
  vec3 hd = normalize(vec3(rd.x, 0.0, rd.z) + vec3(0.0, 0.0, 1e-5));
  float aO = 0.0, vO = 0.0, vB = 0.0, t = SALT_FAR;
  vec4 hit = vec4(0.0, 1.0, 0.0, 0.0);
  if (tO > 0.0) {                                                   // a stone: dark against the light, one side catches the sun
    vec3 pos = ro + rd * tO;
    float fw = max(tO * footK, 1e-4);
    aO = clamp(chord / (2.0 * fw), 0.0, 1.0);                       // silhouette filtered to the pixel footprint
    if (tG < SALT_FAR) aO *= clamp((tG - tO) * max(-rd.y, 0.02) / fw, 0.0, 1.0);   // and the foot of the stone on the salt
    aO *= 1.0 - smoothstep(0.55 * SALT_FAR, 0.95 * SALT_FAR, tO);   // far stones melt away before the end of the walk
    float dif = lightEnabled ? pow(max(dot(nor, L), 0.0), 0.6) : 0.0;
    vO = mix(gFaceDark, gFaceLit, dif) + 0.16 * exp(-pos.y / 4.0) * gGround + 0.10 * clamp(pos.y / 40.0, 0.0, 1.0) * gSkyHor;
    vO = mix(vO, mix(gHazeTo, skyValue(rd, L, ph, false), gHazeSky), 1.0 - exp(-tO * gHaze));   // haze: a far stone dissolves into the sky behind it
  }
  if (aO < 0.999) {                                                 // what lies behind (all of the pixel, or the rim of a stone)
    if (ground) {                                                   // the salt
      float hz = skyValue(hd, L, ph, true);                         // the far salt takes the value of the horizon above it (no seam, the low sun included)
      float farK = smoothstep(0.45 * SALT_FAR, SALT_FAR, tG);
      vB = hz;
      if (farK < 1.0) {
        vec3 pos = ro + rd * tG;
        float foot = tG * footK / max(-rd.y, 0.02);
        float plate;
        float ed = saltCracks(pos.xz / POLY, plate) * POLY;
        float det = 1.0 - smoothstep(0.25 * POLY, 1.1 * POLY, foot);
        float lw = 0.08 + 0.22 * crackAmount, w = max(lw, foot);
        float crackL = (1.0 - smoothstep(0.0, w, ed)) * (lw / w) * det * step(0.001, crackAmount);
        float v = gGround + 0.07 * (plate - 0.5) * det;
        vec3 rr = vec3(rd.x, -rd.y, rd.z);
        v += gGlare * pow(max(dot(rr, L), 0.0), 24.0);              // glare: the path of the sun on the salt
        float crackV = gCrack * crackAmount * crackL;
        if (gCrack > 0.0) crackV *= exp(-tG * 0.012);               // glowing cracks: near the camera only, the far salt stays black
        // Layer A/B: cracks stay defined and send luminous radial waves from each monolith foot on every kick
        if (grooveAct > 0.001) {
          ivec2 gc = ivec2(floor(pos.xz / CELL));
          vec3 mCtr, mHs;
          vec2 waveOrigin = cellObject(gc, mCtr, mHs) ? mCtr.xz : (vec2(gc) + 0.5) * CELL;
          float dMono = length(pos.xz - waveOrigin);
          float waveR = 4.0 + u_beatPhase * 26.0;
          float crackWave = exp(-pow((dMono - waveR) / 5.2, 2.0)) * (0.35 + 0.65 * u_beat + 0.60 * u_drop);
          float radialGlow = crackWave * 1.15 * grooveAct * exp(-tG * 0.006);
          crackV = mix(crackV, 0.52 * crackL, clamp(radialGlow, 0.0, 1.0));
          v += 0.42 * crackL * clamp(radialGlow, 0.0, 1.0);
        }
        v += crackV * (1.0 - 0.85 * mirrorK);
        if (lightEnabled && tG < 330.0) {                           // long shadows: a second walk towards the sun, edge filtered like the stones
          vec3 n2;
          float sc;
          float tS = traceObjects(pos + vec3(0.0, 0.02, 0.0), Ls, 250.0, 10, n2, sc);
          if (tS > 0.0) v = mix(v, gShadow, 0.92 * (1.0 - 0.55 * mirrorK) * clamp(sc / (2.0 * max(tG * footK, 0.01)), 0.0, 1.0) * (1.0 - smoothstep(170.0, 250.0, tS)) * (1.0 - smoothstep(250.0, 330.0, tG)));
        }
        // Layer C break: Salar de Uyuni sky-mirror reflection across the salt flat
        if (mirrorK > 0.002) {
          float skyRefl = skyValue(rr, L, ph, true);
          float fres = 0.62 + 0.34 * pow(1.0 - clamp(-rd.y, 0.0, 1.0), 2.0);
          v = mix(v, skyRefl * 0.94, mirrorK * fres);
        }
        // mirage: bands of sky lying on the far salt, drifting to the horizon
        float band = sin(TAU * (log2(max(tG, 1.0)) * 3.0 - fract(ph * float(speed))));
        v = mix(v, hz + 0.1, heat * 0.8 * smoothstep(70.0, 260.0, tG) * smoothstep(0.1, 0.7, band));
        v = mix(v, gHazeTo, 1.0 - exp(-tG * gHaze));
        vB = mix(v, hz, farK);
      }
    } else vB = skyValue(rd, L, ph, true);
  }
  float v = mix(vB, vO, aO);
  bool solid = ground || aO > 0.5;
  if (aO > 0.5) t = tO;
  else if (ground) { t = min(tG, SALT_FAR); hit.y = 0.0; }
  return ditherPalette(v, fragCoord, ph);
}

// ---- Output -----------------------------------------------------------------------------------------------------------------
void main() {
  float cell = pixelCell();
  vec2 vcell = floor(gl_FragCoord.xy / cell);                          // the picture is read once per virtual pixel
  vec2 fc = (vcell + 0.5) * cell;
  float ph = fract(u_time / LOOP_SECONDS);
  vec3 col = (renderScene(fc, ph));
  if (u_awake > 0.0001) {
    float hueAng = u_awake * (-0.08 + 0.07 * sin(TAU * u_phrase) - 0.07 * u_break);
    col = audioHueShift(col, hueAng);
  }
  col = quantize5bit(clamp(col, 0.0, 1.0), vcell);
  col *= clamp(u_intensity, 0.0, 1.0);
  fragColor = vec4(col, 1.0);
}
