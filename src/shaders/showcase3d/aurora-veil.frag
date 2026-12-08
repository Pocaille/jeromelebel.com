#version 300 es
// Aurora Veil — standalone WebGL2 background for the portfolio.
// Flight into green northern lights: glowing curtains and veils pass through the camera over a dark starry lake.
// Exported from ShaderPusher look "aurora-veil" (v4, preset "polar-night"), 2026-12-07.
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
#define LOOP_SECONDS   48.0            // one lap = one seamless loop (original: 8 s at 120 BPM; the web version runs 1.5x slower)
#define MOUSE_PARALLAX 1.0              // 0 = ignore u_mouse
#define TAU 6.28318530718
#define PI  3.14159265359
#define RENDERSIZE u_resolution

// ---- Frozen parameters (preset "polar-night") ----
const int speed = 1;
const float paletteVariant = 0.0;
const int curtainCount = 2;
const float foldAmount = 0.35;
const float rayStreaks = 0.8;
const float layerVariety = 0.6;
const float veilLength = 0.6;
const float diveAmount = 0.7;
const int colorScheme = 0;
const float auroraHeight = 1.4;
const float auroraGlow = 0.8;
const float stars = 1.0;
const int groundMode = 0;
const float bpm = 120.0;
const int beatsPerLoop = 16;
const int camPathShape = 5;
const int camSpeed = 1;
const float camHeight = 1.7;
const float camFov = 39.0;
const int lensType = 0;
const float lensFov = 180.0;
const bool domeOutput = false;
const float domeFov = 210.0;
const float domeRotation = 0.0;
const float domeElevation = 0.0;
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
float beatPulse(float ph) { return min(0.0 * slowPulse(fract(barPhaseNow(ph) * 4.0)), 1.0); }
float barPulse(float ph) { return min(0.0 * slowPulse(barPhaseNow(ph)), 1.0); }
int   beatStep(float ph) { return 0; }
float energyNow() { return clamp(0.2, 0.0, 1.0); }
float domeCover(vec2 fc) { return 1.0; }
#define BEAT_GATE 1.0
#define uWide 0.0                                                    // (32:9 wide mode of the original: off)
#define uAspectRatio (u_resolution.x / u_resolution.y)
vec2 mouse01() { return (u_mouse.x == 0.0 && u_mouse.y == 0.0) ? vec2(0.5) : clamp(u_mouse, 0.0, 1.0); }

// ---- Scene (verbatim from the look, plus the parts of the shared chain it uses) ----
const int LENS_DOME = 13;
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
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
int nCurt = 0;
float foldA = 0.0, beatEnv = 0.0, beatTau = 0.0, spanH = 30.0, phNow = 0.0, layD = 20.0;
float layerSpacing() { return 60.0 / float(curtainCount); }
float hashC(vec2 c, float k) {
  uint h = uint(int(c.x) + 32768) * 0x9E3779B1u ^ uint(int(c.y) + 32768) * 0x85EBCA77u ^ uint(int(k) + 1) * 0xC2B2AE3Du;
  h ^= h >> 15; h *= 0x2C1B3C6Du; h ^= h >> 12; h *= 0x297A2D39u; h ^= h >> 15;
  return float(h >> 8) / 16777216.0;
}
float sq(float x) { return x * x; }
vec3 schemeCol(float x) {
  vec3 a, b, c;
  if (colorScheme == 0) { a = vec3(0.30, 1.00, 0.50); b = vec3(0.05, 0.85, 0.30); c = vec3(0.02, 0.45, 0.42); }
  else if (colorScheme == 1) { a = vec3(0.30, 1.00, 0.50); b = vec3(0.05, 0.80, 0.30); c = vec3(0.70, 0.08, 0.75); }
  else if (colorScheme == 2) { a = vec3(1.00, 0.45, 0.35); b = vec3(0.85, 0.08, 0.15); c = vec3(0.45, 0.02, 0.22); }
  else { a = vec3(0.80, 0.95, 1.00); b = vec3(0.25, 0.65, 1.00); c = vec3(0.32, 0.18, 0.95); }
  vec3 col = mix(a, b, smoothstep(0.0, 0.25, x));
  col = mix(col, c, smoothstep(0.3, 0.85, x));
  return (paletteVariant > 0.0) ? colorTurn(col, 6.28318530718 * 0.75 * paletteVariant) : col;
}
void setupLayers(float ph) {
  nCurt = curtainCount;
  layD = layerSpacing();
  foldA = foldAmount * mix(0.6, 1.3, energyNow());
  spanH = 30.0 * auroraHeight;
  beatEnv = 0.0;
  beatTau = 0.0;
  if (u_awake > 0.0001) {
    float grooveAct = u_awake * (1.0 - u_break);
    foldA *= 1.0 + grooveAct * (0.58 * u_bass + 0.25 * u_drop) - u_awake * u_break * 0.52;
    spanH *= 1.0 + u_awake * (0.28 * (1.0 - u_break) - 0.14 * u_break);
    beatEnv = grooveAct * (0.14 * u_beat + 0.22 * u_drop);
    beatTau = u_beatPhase;
  }
}
float diveK(int mi) { return (mi % 3 == 1) ? diveAmount : 0.0; }
vec3 emitLayer(int mi, float u, float y, float fpU) {
  vec2 id = vec2(float(mi), 5.0);
  float h1 = hashC(id, 1.0), h2 = hashC(id, 2.0), h3 = hashC(id, 3.0), h4 = hashC(id, 4.0), h5 = hashC(id, 5.0);
  float sp = float(speed);
  float c1 = fract(phNow * sp), c2 = fract(phNow * 2.0 * sp);
  float tsel = fract(float(mi) * 0.381966 + 0.1);
  int type = (tsel < 0.35 * layerVariety) ? 2 : ((tsel < 0.7 * layerVariety) ? 1 : 0);
  float L1 = 1.0 / (55.0 + 30.0 * h5);
  float a1 = 1.0 - smoothstep(0.12, 0.3, fpU * L1), a2 = 1.0 - smoothstep(0.12, 0.3, fpU / 29.0), a3 = 1.0 - smoothstep(0.12, 0.3, fpU / 12.0);
  float p1 = 6.28318530718 * fract(fract(u * L1) + fract(h1 + c1)), p2 = 6.28318530718 * fract(fract(u / 29.0) + fract(h2 - c2)), p3 = 6.28318530718 * fract(fract(u / 12.0) + fract(h3 + c1));
  float F = 0.55 * a1 * sin(p1) + 0.3 * a2 * sin(p2) + 0.15 * a3 * sin(p3);
  float dF = 0.55 * a1 * 6.28318530718 * L1 * cos(p1) + 0.3 * a2 * 6.28318530718 / 29.0 * cos(p2) + 0.15 * a3 * 6.28318530718 / 12.0 * cos(p3);
  float slope = 14.0 * foldA * dF;
  float shade = min(sqrt(1.0 + slope * slope), 3.0);
  float rd = (h4 < 0.5) ? -1.0 : 1.0;
  float s = 0.45 * (1.0 - smoothstep(0.25, 0.5, fpU / 1.1)) * sin(6.28318530718 * fract(fract(u / 1.1) + fract(rd * c2 + h4)))
          + 0.35 * (1.0 - smoothstep(0.25, 0.5, fpU / 2.7)) * sin(6.28318530718 * fract(fract(u / 2.7) + fract(h5 - rd * c1)))
          + 0.20 * (1.0 - smoothstep(0.25, 0.5, fpU / 6.3)) * sin(6.28318530718 * fract(fract(u / 6.3) + fract(h1 + rd * c1)));
  float P = mix(1.0, smoothstep(-0.5, 0.9, sin(6.28318530718 * fract(fract(u / 57.0) + fract(h2 + c1)))), mix(0.45, 0.85, energyNow()));
  float x, body, rays, gain;
  float dv = diveK(mi);
  float lenV = mix(1.0, mix(0.4, 1.7, hashC(id, 6.0)), veilLength);
  float dipW = 1.0 - smoothstep(3.0, 9.0, abs(u));
  float hemDrop = dv * dipW;
  vec3 col;
  if (type == 1) {
    float yc = 9.0 + 10.0 * h1 + 4.0 * F * (0.5 + foldA) + 3.0 * sin(6.28318530718 * fract(fract(u / 83.0) + fract(h3 - c1)));
    yc = mix(yc, camHeight + 2.0 + 0.6 * F, hemDrop);
    float w = 2.2 + 1.5 * h2;
    float q = (y - yc) / w;
    body = (q < 0.0) ? exp(-3.0 * q * q) : exp(-0.5 * q * q);
    x = clamp(0.15 + 0.12 * q, 0.0, 1.0);
    rays = 0.8; gain = 1.25;
  } else if (type == 2) {
    float yb = 14.0 + 8.0 * h3 + 3.0 * F;
    yb = mix(yb, camHeight + 2.0 - 6.0 + 2.0 * F, hemDrop);
    x = (y - yb) / (spanH * 1.1 * lenV);
    body = exp(-sq((x - 0.35) / 0.32));
    x = 0.55 + 0.4 * clamp(x, 0.0, 1.0);
    rays = 0.35; gain = 0.55;
  } else {
    float yb = 6.0 + 7.0 * h2 + 1.3 * sin(6.28318530718 * fract(fract(u / 41.0) + h3)) + 2.0 * F * foldA;
    yb = mix(yb, camHeight + 2.0 - 1.5 + 0.8 * F, hemDrop);
    x = (y - yb) / (spanH * lenV);
    body = smoothstep(-0.6, 1.4, y - yb) * exp(-2.0 * max(x, 0.0)) * (1.0 - smoothstep(0.7, 1.0, x)) * step(-0.12, x)
         * (1.0 + 1.5 * exp(-sq((y - yb - 0.7) / 1.1)));
    rays = 1.0; gain = 1.0;
  }
  float gap = smoothstep(-0.1, 0.6, sin(6.28318530718 * fract(fract(u / (60.0 + 50.0 * h5)) + fract(h4 + rd * c1))));
  float xc = 120.0 * (hashC(id, 7.0) - 0.5);
  float hl = mix(400.0, mix(12.0, 160.0, hashC(id, 8.0)), veilLength);
  if (u_awake * u_break > 0.001) {
    float br = u_awake * u_break;
    xc = mix(xc, 0.0, br * 0.85);
    hl = mix(hl, 15.0, br * 0.88);
  }
  gap = mix(gap, 1.0, hemDrop);
  body *= gap * max(1.0 - smoothstep(0.6 * hl, hl, abs(u - xc)), hemDrop);
  if (u_awake * u_break > 0.001 && (mi & 1) != 0) {
    body *= 1.0 - 0.85 * u_awake * u_break;
  }
  if (body <= 1e-4) return vec3(0.0);
  float S = exp(1.3 * rayStreaks * rays * s) / (1.0 + 0.35 * rayStreaks * rays);
  float boost = 1.0 + beatEnv * (1.8 * exp(-sq((clamp(x, -0.2, 1.2) - 1.3 * beatTau + 0.05) / 0.16)) + 0.25);
  if (u_awake > 0.0001) {
    float grooveAct = u_awake * (1.0 - u_break);
    float chaseX = mix(-36.0, 36.0, u_beatPhase);
    float chase = exp(-sq((u - chaseX) / 13.0)) * (0.35 + 0.65 * u_beat + 0.45 * u_drop);
    boost *= 1.0 + grooveAct * (0.44 * chase + 0.18 * u_downbeat * exp(-sq(u / 24.0)));
  }
  col = schemeCol(clamp(x, 0.0, 1.0));
  if (layerVariety > 0.0) col = colorTurn(col, layerVariety * 1.4 * (h4 - 0.5));
  if (u_awake > 0.0001) {
    float hueDrift = u_awake * (0.28 + 0.30 * sin(TAU * u_phrase) - 0.24 * u_break);
    col = colorTurn(col, hueDrift);
  }
  return col * (gain * body * S * P * shade * boost);
}
vec3 aurora(vec3 ro, vec3 rd, float pa, float tMax) {
  float D = layD;
  float sg = (rd.z >= 0.0) ? 1.0 : -1.0;
  float mBase = floor(ro.z / D);
  float reach = 0.75 * float(16) * D;
  vec3 acc = vec3(0.0);
  for (int j = -1; j < 16; j++) {
    float m = (sg > 0.0) ? mBase + float(j) : mBase + 1.0 - float(j);
    int mi = int(m) - 8 * int(floor(m / float(8)));
    float k = 0.06 * (2.0 * hashC(vec2(float(mi), 9.0), 1.0) - 1.0) * layerVariety;
    float den = rd.z - k * rd.x;
    if (abs(den) < 1e-5) continue;
    float t = (m * D + k * ro.x - ro.z) / den;
    if (t <= 0.0 || t >= tMax || t * length(rd.xz) >= reach) continue;
    vec3 P = ro + rd * t;
    float yLo = (diveK(mi) > 0.0) ? -1.0 : 6.0 - 2.0;
    if (P.y < yLo || P.y > 22.0 + 1.6 * spanH * ((veilLength > 0.0) ? 1.7 : 1.0)) continue;
    float cosA = abs(den) / sqrt(1.0 + k * k);
    float fpU = t * pa / max(cosA, 0.05);
    float th = t * length(rd.xz);
    float dv = diveK(mi);
    float fade = smoothstep(mix(2.0, 1.5, dv), mix(14.0, 5.0, dv), t) * (1.0 - smoothstep(0.45 * reach, reach, th));
    acc += emitLayer(mi, P.x, P.y, fpU) * (fade * min(1.0 / max(cosA, 1e-3), 3.0));
  }
  if (rd.y > 0.02) {
    float tc = (70.0 - ro.y) / rd.y;
    vec3 P = ro + rd * tc;
    float th = tc * length(rd.xz);
    if (tc < tMax && th < reach) {
      float mr = floor(P.z / D + 0.5);
      int mi = int(mr) - 8 * int(floor(mr / float(8)));
      vec2 id = vec2(float(mi), 5.0);
      float h1 = hashC(id, 1.0), h4 = hashC(id, 4.0), h5 = hashC(id, 5.0);
      float fp = tc * pa / rd.y;
      float c1 = fract(phNow * float(speed));
      float wav = 0.22 * D * sin(6.28318530718 * fract(fract(P.x / (70.0 + 30.0 * h5)) + fract(h1 + c1)));
      float band = exp(-sq((P.z - mr * D - wav) / (0.2 * D + max(fp, 0.0))));
      float st = 1.0 - smoothstep(0.25, 0.5, fp / 1.7);
      float S = exp(0.9 * rayStreaks * st * sin(6.28318530718 * fract(fract(P.x / 1.7) + h4))) / (1.0 + 0.3 * rayStreaks);
      vec3 cc = schemeCol(0.8);
      if (layerVariety > 0.0) cc = colorTurn(cc, layerVariety * 1.4 * (h4 - 0.5));
      acc += cc * (band * S * ((domeOutput || lensType == LENS_DOME) ? 0.45 : 0.25) * (1.0 - smoothstep(0.45 * reach, reach, th)));
    }
  }
  return acc * (0.22 * auroraGlow);
}
vec3 skyCol(vec3 rd) {
  float el = max(rd.y, 0.0);
  vec3 base = vec3(0.0012, 0.0022, 0.0060) + vec3(0.0020, 0.0035, 0.0080) * (1.0 - smoothstep(0.0, 0.6, el));
  return base + schemeCol(0.05) * (0.010 * auroraGlow * float(nCurt) / 3.0) * exp(-el / 0.07);
}
vec3 starField(vec3 rd, float pa) {
  if (stars <= 0.0 || rd.y < -0.02) return vec3(0.0);
  vec3 a = abs(rd);
  vec2 uv; float face;
  if (a.y >= a.x && a.y >= a.z) { uv = rd.xz / a.y; face = (rd.y > 0.0) ? 2.0 : 3.0; }
  else if (a.x >= a.z) { uv = rd.zy / a.x; face = (rd.x > 0.0) ? 0.0 : 1.0; }
  else { uv = rd.xy / a.z; face = (rd.z > 0.0) ? 4.0 : 5.0; }
  const float M = 60.0;
  vec2 g = (uv * 0.5 + 0.5) * M;
  vec2 cell = min(floor(g), M - 1.0);
  vec2 id = cell + vec2(face * 64.0, 0.0);
  if (hashC(id, 11.0) > 0.12 + 0.38 * stars) return vec3(0.0);
  vec2 sp = ((cell + 0.25 + 0.5 * vec2(hashC(id, 12.0), hashC(id, 13.0))) / M) * 2.0 - 1.0;
  float du = length(uv - sp);
  float d = du / (1.0 + dot(uv, uv));
  float r0 = 0.0006, rs = max(r0, 1.1 * pa);
  float win = 1.0 - smoothstep(0.6, 1.0, du * M * 2.0);
  float hb = hashC(id, 14.0);
  float tw = 0.75 + 0.25 * sin(6.28318530718 * fract(phNow * (2.0 + floor(3.0 * hashC(id, 15.0))) + hb));
  if (u_awake > 0.0001) {
    float hiSpark = 0.5 + 0.5 * sin(TAU * (u_barPhase * 2.0 + hb * 5.0));
    tw *= 1.0 + u_awake * u_high * (0.75 * hiSpark);
  }
  float b = 1.8 * (0.25 + 3.0 * hb * hb * hb) * tw * stars * sq(r0 / rs) * exp(-sq(d / rs)) * win;
  vec3 tint = mix(vec3(1.0, 0.85, 0.7), vec3(0.75, 0.85, 1.0), hashC(id, 16.0));
  return tint * b * smoothstep(-0.02, 0.08, rd.y);
}
vec3 crossWash(vec3 ro, vec3 rd) {
  if (diveAmount <= 0.0) return vec3(0.0);
  vec3 w = vec3(0.0);
  float mB = floor(ro.z / layD);
  for (int j = 0; j < 2; j++) {
    float m = mB + float(j);
    int mi = int(m) - 8 * int(floor(m / float(8)));
    float dv = diveK(mi);
    if (dv <= 0.0) continue;
    float k = 0.06 * (2.0 * hashC(vec2(float(mi), 9.0), 1.0) - 1.0) * layerVariety;
    float dz = abs(ro.z - (m * layD + k * ro.x));
    vec3 c = schemeCol(0.25);
    if (layerVariety > 0.0) c = colorTurn(c, layerVariety * 1.4 * (hashC(vec2(float(mi), 5.0), 4.0) - 0.5));
    w += c * (dv * exp(-sq(dz / 3.0)));
  }
  return w * (0.05 * auroraGlow) * (0.5 + 0.5 * smoothstep(-0.3, 0.6, rd.y));
}
vec3 skyAll(vec3 ro, vec3 rd, float pa) {
  vec3 c = skyCol(rd) + starField(rd, pa) + aurora(ro, rd, pa, 1e6);
  // Layer C break: crisp diagonal shooting star across the polar night sky
  if (u_awake * u_break > 0.01 && rd.y > 0.04) {
    vec2 sp = vec2(atan(rd.x, rd.z), rd.y);
    float sPh = fract(phNow * 3.0 + u_phrase);
    vec2 head = vec2(-0.55 + sPh * 1.10, 0.44 - sPh * 0.26);
    vec2 dir = normalize(vec2(1.10, -0.26));
    vec2 rel = sp - head;
    float proj = clamp(dot(rel, -dir), 0.0, 0.20);
    float perp = length(rel + dir * proj);
    float streak = (1.0 - smoothstep(0.0008, 0.0032, perp)) * (1.0 - proj / 0.20) * sin(PI * sPh);
    c += vec3(0.85, 0.96, 1.0) * streak * 1.5 * u_awake * u_break;
  }
  return c;
}
vec3 carveP, carveV;
float carveInv, carveR;
vec3 customCamPos(float a) {
  if (camPathShape == 5) return vec3(0.25 * camPathRadius * sin(a), camHeight + 2.0 + 0.8 * sin(a + 1.0), (a / 6.28318530718 * float(8) + 0.5) * layerSpacing());
  return vec3(0.5 * camPathRadius * sin(a), camHeight, 0.0);
}
float customCamYaw(float a) { return 0.5 * 3.14159265359 + ((camPathShape == 5) ? 0.07 * cos(a) : 0.18 * sin(a)); }
float customCamRoll(float a) { return (camPathShape == 5) ? 0.04 * sin(a) : 0.0; }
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

vec4 renderScene(vec2 fragCoord, float ph) {
  vec3 ro, rd;
  camera(ph, fragCoord, ro, rd);
  float cover = (domeOutput || lensType == LENS_DOME) ? domeCover(fragCoord) : 1.0;
  phNow = ph;
  if (!(domeOutput || lensType == LENS_DOME)) {
    vec3 cp, right, up, fwd; float roll, f, a;
    camFrame(ph, cp, right, up, fwd, roll, f, a);
    float tilt = radians(6.0) - atan(1.0 - camHeight, 6.0);
    if (u_awake > 0.0001) {
      tilt += radians(10.0 * u_awake * (1.0 - 0.35 * u_break));
    }
    rd = normalize(rd * cos(tilt) + cross(right, rd) * sin(tilt) + right * dot(right, rd) * (1.0 - cos(tilt)));
  }
  setupLayers(ph);
  float pa = pixelAngle();
  float covG = (groundMode == 2) ? clamp(0.5 - rd.y / (2.0 * pa), 0.0, 1.0) : clamp(0.5 - rd.y / (2.0 * pa), 0.0, 1.0);
  vec3 col = vec3(0.0);
  if (covG < 1.0) col = skyAll(ro, rd, pa);
  float tG = 40.0;
  if (covG > 0.0) {
    vec3 g = vec3(0.0008);
    vec3 rdg = vec3(rd.x, min(rd.y, -1e-4), rd.z);
    tG = ro.y / -rdg.y;
    if (groundMode != 2) {
      vec3 P = ro + rdg * tG;
      vec3 rr = vec3(rdg.x, -rdg.y, rdg.z);
      vec3 hor = skyCol(vec3(rdg.x, 0.0, rdg.z));
      float reflW = (domeOutput || lensType == LENS_DOME) ? smoothstep(0.24, 0.6, -rdg.y) * (1.0 - smoothstep(3.0, 12.0, tG)) : 1.0;
      if (groundMode == 1) {
        float fpG = tG * pa / max(-rdg.y, 1e-3);
        float c2 = fract(ph * 2.0 * float(speed)), c3 = fract(ph * 3.0 * float(speed));
        float a1 = 1.0 - smoothstep(0.15, 0.5, fpG / 3.2), a2 = 1.0 - smoothstep(0.15, 0.5, fpG / 1.3);
        vec2 nr = 0.006 * a1 * vec2(cos(6.28318530718 * (P.x / 3.2 + c2)), cos(6.28318530718 * (P.z / 2.7 - c3)))
                + 0.004 * a2 * vec2(cos(6.28318530718 * (P.z / 1.3 + c3) + 1.0), cos(6.28318530718 * (P.x / 1.5 - c2) + 2.0));
        nr *= smoothstep(0.02, 0.2, -rdg.y);
        rr = reflect(rdg, normalize(vec3(nr.x, 1.0, nr.y)));
        rr.y = max(rr.y, 1e-4);
        float R = mix(0.3, 0.9, pow(1.0 + rdg.y, 6.0));
        g = mix(vec3(0.0008, 0.0015, 0.003), skyCol(rr) + starField(rr, pa) + aurora(P, rr, pa, 1e6) * reflW, R);
      } else {
        vec3 amb = schemeCol(0.1) * (0.035 * auroraGlow * float(nCurt) / 3.0) + vec3(0.010, 0.014, 0.024);
        float fpG = tG * pa / max(-rdg.y, 1e-3);
        float dr = (1.0 - smoothstep(0.12, 0.3, fpG / 9.0)) * sin(6.28318530718 * P.x / 9.0) * sin(6.28318530718 * P.z / 6.5)
                 + (1.0 - smoothstep(0.12, 0.3, fpG / 23.0)) * sin(6.28318530718 * (P.x + 0.6 * P.z) / 23.0);
        if (u_awake * u_break > 0.001) {
          float br = u_awake * u_break;
          dr *= 1.0 - 0.92 * br;
          g = 0.85 * amb * (1.0 + 0.22 * dr) + mix(0.15, 0.45, br) * aurora(P, rr, pa, 1e6) * reflW;
        } else {
          g = 0.85 * amb * (1.0 + 0.22 * dr) + 0.15 * aurora(P, rr, pa, 1e6) * reflW;
        }
      }
      g = mix(g, hor, smoothstep(80.0, 900.0, tG));
    }
    g += aurora(ro, rd, pa, tG);
    col = mix(col, g, covG);
  }
  col += crossWash(ro, rd);
  float depth = (covG >= 0.5) ? -tG : 40.0;
  if (alphaMode != 0 && covG < 0.5) {
    float A = clamp(max(col.r, max(col.g, col.b)) * 3.0, 0.0, 1.0) * cover;
    return vec4(col * cover, -40.0 - A);
  }
  if ((domeOutput || lensType == LENS_DOME) && cover <= 0.0) depth = 40.0;
  return vec4(col * cover, depth);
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
