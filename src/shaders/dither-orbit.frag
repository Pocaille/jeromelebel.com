#version 300 es
// DITHER ORBIT — standalone WebGL2 space background for the Music section.
// An original dithered deep-space variation in the same PS1 4x4 Bayer aesthetic:
// drifting starfield, cosmic nebula dust, a giant ringed gas planet with limb glow,
// a small orbiting moon, and distant orbital beacons drifting in zero-gravity.
// Self-contained: no #include, no audio dependency. Output: opaque RGB, A = 1.
//
// Uniforms:
//   u_resolution  canvas size in pixels
//   u_time        seconds (seamless loop of LOOP_SECONDS)
//   u_mouse       0..1 over the page (subtle gaze parallax)
//   u_intensity   0..1 brightness multiplier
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

#define LOOP_SECONDS   48.0
#define VIRTUAL_WIDTH  320.0
#define MOUSE_PARALLAX 1.0
#define TAU 6.28318530718
#define PI  3.14159265359

const float lofi = 0.45;

float pixelCell() {
  return max(floor(max(u_resolution.x, u_resolution.y) / VIRTUAL_WIDTH + 0.5), 1.0);
}

float fovFit() {
  return clamp(u_resolution.x / max(u_resolution.y, 1.0) * 1.2, 0.65, 1.0);
}

vec2 mouse01() {
  return (u_mouse.x == 0.0 && u_mouse.y == 0.0) ? vec2(0.5) : clamp(u_mouse, 0.0, 1.0);
}

vec3 audioHueShift(vec3 col, float ang) {
  if (abs(ang) < 0.0001) return col;
  float c = cos(ang), s = sin(ang);
  vec3 k = vec3(0.57735027);
  return clamp(col * c + cross(k, col) * s + k * dot(k, col) * (1.0 - c), 0.0, 1.0);
}

// 5-bit channel key helper & PS1 4x4 ordered quantization
vec3 k5(float r, float g, float b) {
  vec3 m = vec3(r, g, b);
  return (8.0 * m + 4.0 - 4.0 * step(m, vec3(0.5)) + 3.0 * step(vec3(30.5), m)) / 255.0;
}

vec3 quantize5bit(vec3 col, vec2 v) {
  const mat4 ps1 = mat4(
    -4.0,  2.0, -3.0,  3.0,
     0.0, -2.0,  1.0, -1.0,
    -3.0,  3.0, -4.0,  2.0,
     1.0, -1.0,  0.0, -2.0
  );
  ivec2 i = ivec2(mod(v, 4.0));
  float d = ps1[i.x][i.y];
  vec3 c = clamp(floor(col * 255.0 + 0.5) + d, 0.0, 255.0);
  return floor(c / 8.0) / 31.0;
}

// Whole-number hash (deterministic across GPUs)
uint hashU(ivec2 c, uint salt) {
  uint h = uint(c.x + 32768) * 0x9E3779B1u ^ uint(c.y + 32768) * 0x85EBCA77u ^ salt * 0xC2B2AE3Du;
  h ^= h >> 15; h *= 0x2C1B3C6Du;
  h ^= h >> 12; h *= 0x297A2D39u;
  h ^= h >> 15;
  return h;
}

float u10(uint h, int k) {
  return float((h >> uint(10 * k)) & 1023u) / 1024.0;
}

float bayer4(vec2 cell) {
  ivec2 c = ivec2(cell) & 3;
  int x = c.x, xy = c.x ^ c.y;
  return (float(((xy & 1) << 3) | ((x & 1) << 2) | (xy & 2) | ((x & 2) >> 1)) + 0.5) / 16.0;
}

// 5-tone cosmic palette: deep void -> indigo -> violet nebula -> astral lavender-cyan -> starlight
vec3 spaceKey(int i) {
  if (i <= 0) return k5(1.0, 0.0, 4.0);
  if (i == 1) return k5(6.0, 3.0, 14.0);
  if (i == 2) return k5(15.0, 7.0, 23.0);
  if (i == 3) return k5(22.0, 21.0, 31.0);
  return k5(30.0, 30.0, 31.0);
}

vec3 ditherSpace(float v, vec2 cell) {
  float x = clamp(v, 0.0, 1.0);
  float g = x * 4.0 + bayer4(cell) - 0.5;
  float lvl = clamp(floor(g) + smoothstep(0.47, 0.53, fract(g)), 0.0, 4.0);
  int i = int(min(floor(lvl), 3.0));
  return mix(spaceKey(i), spaceKey(i + 1), lvl - float(i));
}

// Smooth periodic 2D value noise (wraps modulo 128)
float vnoise(vec2 p) {
  vec2 fl = floor(p), f = p - fl;
  f = f * f * (3.0 - 2.0 * f);
  ivec2 i = ivec2(fl);
  int x0 = i.x & 127, x1 = (i.x + 1) & 127;
  int y0 = i.y & 127, y1 = (i.y + 1) & 127;
  float a = u10(hashU(ivec2(x0, y0), 7u), 0);
  float b = u10(hashU(ivec2(x1, y0), 7u), 0);
  float c = u10(hashU(ivec2(x0, y1), 7u), 0);
  float d = u10(hashU(ivec2(x1, y1), 7u), 0);
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float s = 0.0;
  float a = 0.52;
  mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    s += a * vnoise(p);
    p = rot * p * 2.05 + vec2(17.3, 9.7);
    a *= 0.5;
  }
  return s;
}

// Ray-sphere intersection: returns vec2(tNear, tFar), or (-1, -1) if miss
vec2 intersectSphere(vec3 ro, vec3 rd, vec3 center, float radius) {
  vec3 oc = ro - center;
  float b = dot(oc, rd);
  float c = dot(oc, oc) - radius * radius;
  float h = b * b - c;
  if (h < 0.0) return vec2(-1.0);
  h = sqrt(h);
  return vec2(-b - h, -b + h);
}

// Multi-layer 3D starfield on a directional grid
float starLayer(vec3 dir, float scale, uint salt, float ph, float twinkleSpeed) {
  vec3 sp = dir * scale;
  vec3 sc = floor(sp);
  uint h = hashU(ivec2(int(sc.x) + 137 * int(sc.y), int(sc.z) * 31 + int(sc.y)), salt);
  if ((h & 15u) != 0u) return 0.0;
  vec3 jitter = 0.22 + 0.56 * vec3(u10(h, 0), u10(h, 1), u10(h, 2));
  vec3 q = sp - sc - jitter;
  float d2 = dot(q, q);
  float r2 = mix(0.008, 0.026, u10(h, 2));
  float star = 1.0 - smoothstep(r2 * 0.25, r2, d2);
  float tw = 0.72 + 0.28 * sin(TAU * (ph * twinkleSpeed + u10(h, 1)));
  if (u_awake > 0.0001) {
    float hiSpark = 0.5 + 0.5 * sin(TAU * (u_barPhase * 2.0 + u10(h, 0) * 3.0));
    tw *= 1.0 + u_awake * u_high * (0.38 * hiSpark);
  }
  return star * tw * mix(0.55, 1.0, u10(h, 0));
}

// Distant drifting cosmic dust / orbital asteroid specks
float orbitDebris(vec3 ro, vec3 rd, float ph, vec3 lightDir, float tLimit) {
  float acc = 0.0;
  float bestT = min(tLimit, 34.0);
  float a = TAU * ph;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float ang = a * (1.0 + mod(fi, 2.0)) + fi * 1.17;
    float rad = 11.5 + 3.2 * sin(fi * 2.3);
    vec3 c = vec3(
      cos(ang) * rad - 2.0,
      sin(ang * 0.5 + fi) * 2.4 - 1.2,
      sin(ang) * rad + 20.0
    );
    float r = 0.16 + 0.08 * fract(fi * 0.37);
    vec2 hit = intersectSphere(ro, rd, c, r);
    if (hit.x > 0.0 && hit.x < bestT) {
      bestT = hit.x;
      vec3 n = normalize(ro + rd * hit.x - c);
      acc = 0.22 + 0.78 * max(dot(n, lightDir), 0.0);
    }
  }
  return acc;
}

vec3 renderScene(vec2 fragCoord, float ph) {
  float cellPx = pixelCell();
  vec2 cell = floor(fragCoord / cellPx);
  vec2 uv = (fragCoord - 0.5 * u_resolution) / max(u_resolution.y, 1.0);

  float a = TAU * ph;
  vec2 m = (mouse01() - 0.5) * MOUSE_PARALLAX;

  // Gentle orbital camera sway + Layer A wake-up pull-back & rise to unveil the full ringed planet
  float awake = u_awake;
  float grooveAct = awake * (1.0 - u_break);
  vec3 ro = vec3(
    1.8 * sin(a) + 0.7 * m.x - awake * 1.6,
    0.7 * cos(a) + 0.45 * m.y + awake * 2.35,
    -18.0 + 1.2 * cos(a) - awake * 5.2
  );
  float yaw = 0.07 * sin(a + 0.5) - 0.12 * m.x + awake * 0.05;
  float pitch = 0.04 + 0.03 * cos(a) + 0.08 * m.y - awake * 0.068;
  float roll = 0.05 * sin(a + 1.1);

  float f = 1.18 * fovFit();
  vec3 fwd = normalize(vec3(sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch)));
  vec3 right = normalize(cross(fwd, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(right, fwd);
  float cr = cos(roll), sr = sin(roll);
  uv = vec2(cr * uv.x - sr * uv.y, sr * uv.x + cr * uv.y);
  vec3 rd = normalize(uv.x * right + uv.y * up + f * fwd);

  // Distant starlight direction (crisp sunlit crescent & atmospheric rim)
  vec3 lightDir = normalize(vec3(-0.72, 0.46, -0.52));

  // Rotate starfield very slowly across one full loop
  float cs = cos(0.08 * sin(a)), sn = sin(0.08 * sin(a));
  vec3 skyDir = normalize(vec3(cs * rd.x - sn * rd.z, rd.y, sn * rd.x + cs * rd.z));

  // 1. Deep-space nebula & Milky Way diagonal ribbon
  float gal = exp(-pow((skyDir.y * 0.85 - skyDir.x * 0.52 + 0.12), 2.0) * 7.5);
  vec2 nebUV = vec2(atan(skyDir.z, skyDir.x) * 2.2, skyDir.y * 4.2);
  float n1 = fbm(nebUV + vec2(0.35 * sin(a), 0.25 * cos(a)));
  float n2 = fbm(nebUV * 2.1 - vec2(0.45 * cos(a), 0.2 * sin(a)));
  float neb = smoothstep(0.36, 0.84, n1 * 0.65 + n2 * 0.35);
  float v = 0.02 + 0.28 * gal * neb + 0.14 * smoothstep(0.45, 0.88, n2);

  // 2. Layered starfield (distant dense stars + bright foreground stars + subtle distant sun halo)
  float starsFar = starLayer(skyDir, 44.0, 19u, ph, 2.0);
  float starsNear = starLayer(skyDir, 22.0, 37u, ph, 3.0);
  v = max(v, starsFar * 0.82);
  v = max(v, starsNear * 0.98);

  // Layer C break: rare diagonal shooting stars drifting across upper sky
  if (awake * u_break > 0.01 && skyDir.y > -0.15) {
    vec2 sp = skyDir.xy;
    float sPhase = fract(ph * 4.0 + u_phrase);
    vec2 sHead = vec2(-0.55 + sPhase * 1.15, 0.42 - sPhase * 0.36);
    vec2 sDir = normalize(vec2(1.15, -0.36));
    vec2 rel = sp - sHead;
    float proj = clamp(dot(rel, -sDir), 0.0, 0.22);
    float perp = length(rel + sDir * proj);
    float streak = (1.0 - smoothstep(0.002, 0.009, perp)) * (1.0 - proj / 0.22) * sin(PI * sPhase);
    v = max(v, streak * 0.92 * awake * u_break);
  }

  // Subtle distant star glow near lightDir
  float sunAlign = max(dot(rd, lightDir), 0.0);
  v += 0.18 * pow(sunAlign, 18.0) + 0.55 * pow(sunAlign, 220.0);

  // 3. Giant ringed gas planet positioned low-right / horizon-framing (swells ~2.5% on bass)
  vec3 planetPos = vec3(3.4, -3.1, 7.5);
  float planetR = 5.4 * (1.0 + grooveAct * (0.025 * u_bass + 0.03 * u_drop));
  vec2 hitP = intersectSphere(ro, rd, planetPos, planetR);
  float tPlanet = (hitP.x > 0.0) ? hitP.x : 1e9;

  // Tilted planetary ring plane (opens wider toward camera on wake-up)
  vec3 ringN = normalize(vec3(
    -0.24,
    0.90 - awake * 0.24 * (1.0 - 0.35 * u_break),
    -0.36 - awake * 0.24 * (1.0 - 0.3 * u_break)
  ));
  vec3 ringU = normalize(cross(ringN, vec3(0.0, 0.0, 1.0)));
  vec3 ringV = cross(ringN, ringU);
  float denom = dot(rd, ringN);
  float tRing = 1e9;
  float ringAlpha = 0.0;
  float ringVal = 0.0;

  if (abs(denom) > 1e-4) {
    float tr = dot(planetPos - ro, ringN) / denom;
    if (tr > 0.0) {
      vec3 rp = ro + rd * tr - planetPos;
      float rDist = length(rp);
      float rInner = planetR * (1.28 + awake * u_break * 0.16);
      float rOuter = planetR * (2.38 + awake * u_break * 0.36);
      if (rDist > rInner && rDist < rOuter) {
        tRing = tr;
        float rn = (rDist - rInner) / (rOuter - rInner);
        float edge = smoothstep(0.0, 0.07, rn) * (1.0 - smoothstep(0.90, 1.0, rn));
        // Cassini division & delicate orbital ringlets
        float cassiniW = 0.032 + awake * u_break * 0.028;
        float cassini = 1.0 - 0.85 * exp(-pow((rn - 0.62) / cassiniW, 2.0));
        float ringlets = 0.62 + 0.24 * sin(rn * 54.0 + 0.5) + 0.14 * sin(rn * 128.0 - 1.2);
        float angR = atan(dot(rp, ringV), dot(rp, ringU));
        float shimmer = mix(0.9 + 0.1 * sin(angR * 6.0 - a * 2.0), 0.92, awake * u_break);
        // Layer B groove: radial wave sweeps outward through the rings on every kick
        float ringWave = 0.0;
        if (grooveAct > 0.001) {
          float wPos = u_beatPhase;
          ringWave = exp(-pow((rn - wPos) / 0.11, 2.0)) * (0.30 + 0.70 * u_beat + 0.45 * u_drop) * grooveAct;
        }
        // Planet shadow cast across the ring
        vec2 shadowHit = intersectSphere(planetPos + rp, lightDir, planetPos, planetR);
        float inShadow = (shadowHit.x > 0.0) ? 0.14 : 1.0;
        ringAlpha = clamp(edge * cassini * (0.48 + 0.42 * ringlets + 0.22 * ringWave), 0.0, 0.95);
        ringVal = clamp((0.26 + 0.66 * ringlets * shimmer + 0.34 * ringWave) * inShadow, 0.06, 0.98);
      }
    }
  }

  // Back half of the ring (behind planet)
  if (tRing < 1e8 && tRing > tPlanet) {
    v = mix(v, ringVal, ringAlpha);
  }

  // Soft atmospheric halo around the planet limb (visible against space)
  vec3 ocP = planetPos - ro;
  float projP = dot(ocP, rd);
  if (projP > 0.0) {
    float dPerp = length(ocP - rd * projP);
    float limbDist = max(dPerp - planetR, 0.0) / planetR;
    float halo = exp(-limbDist * 7.5) * smoothstep(-0.3, 0.7, dot(normalize(ro + rd * projP - planetPos), lightDir));
    v += 0.34 * halo;
  }

  // Planet surface shading (slowly spinning bands + swirling storms + Fresnel rim)
  if (tPlanet < 1e8) {
    vec3 pHit = ro + rd * tPlanet;
    vec3 n = normalize(pHit - planetPos);
    float diff = max(dot(n, lightDir), 0.0);
    float term = smoothstep(-0.08, 0.35, dot(n, lightDir));
    float fresnel = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);

    // Tilt planet coordinates to align bands with ring plane (bands step seamlessly on every Beat 1)
    float lat = dot(n, ringN);
    float barStep = floor(u_phrase * 8.0) + smoothstep(0.0, 0.16, u_barPhase);
    float lon = atan(dot(n, ringV), dot(n, ringU)) - a * 0.25;
    float turb = fbm(vec2(lon * 2.2, lat * 6.5));
    float bandStep = grooveAct * (0.95 * sin(barStep * (TAU / 8.0)) + 0.45 * u_downbeat);
    float bands = 0.5 + 0.32 * sin(lat * 20.0 + turb * 3.8 + bandStep) + 0.18 * cos(lat * 38.0 - turb * 2.1 - 0.5 * bandStep);

    // Ring shadow on the planet surface
    float ringShadow = 1.0;
    float ld = dot(lightDir, ringN);
    if (abs(ld) > 1e-4) {
      float ts = dot(planetPos - pHit, ringN) / ld;
      if (ts > 0.0) {
        float rs = length(pHit + lightDir * ts - planetPos);
        if (rs > planetR * 1.28 && rs < planetR * 2.38) {
          float rn = (rs - planetR * 1.28) / (planetR * 1.10);
          float gap = exp(-pow((rn - 0.62) / 0.035, 2.0));
          ringShadow = mix(0.45, 1.0, gap);
        }
      }
    }

    float planetVal = (0.04 + (0.28 + 0.54 * bands) * pow(diff, 0.78) * ringShadow)
                    + (0.48 + 0.18 * grooveAct * u_drop) * fresnel * (0.18 + 0.82 * term);
    v = clamp(planetVal, 0.02, 0.98);
  }

  // Front half of the ring (in front of planet)
  if (tRing < 1e8 && tRing < tPlanet) {
    v = mix(v, ringVal, ringAlpha);
  }

  // 4. Orbiting moon passing forward on wake-up and drifting even closer in slow orbit during break
  vec3 moonPos = planetPos + vec3(
    -7.8 + 1.8 * cos(a) + awake * (2.6 + 2.0 * u_break),
     5.2 + 0.8 * sin(a) - awake * (1.2 + 0.9 * u_break),
    -4.6 + 2.6 * sin(a) - awake * (4.4 + 3.4 * u_break)
  );
  float moonR = 0.92;
  vec2 hitM = intersectSphere(ro, rd, moonPos, moonR);
  if (hitM.x > 0.0 && hitM.x < min(tPlanet, tRing)) {
    vec3 mp = ro + rd * hitM.x;
    vec3 mn = normalize(mp - moonPos);
    float mDiff = max(dot(mn, lightDir), 0.0);
    float craters = vnoise(vec2(atan(mn.z, mn.x) * 4.5, mn.y * 6.5));
    float mRim = pow(1.0 - max(dot(mn, -rd), 0.0), 2.8) * smoothstep(-0.1, 0.6, dot(mn, lightDir));
    v = clamp(0.05 + (0.45 + 0.42 * craters) * pow(mDiff, 0.8) + 0.35 * mRim, 0.02, 0.98);
  }

  // 5. Distant drifting orbital micro-rocks (depth-tested against planet, ring & moon)
  float tClosest = min(tPlanet, tRing);
  if (hitM.x > 0.0) tClosest = min(tClosest, hitM.x);
  float deb = orbitDebris(ro, rd, ph, lightDir, tClosest);
  if (deb > 0.0) {
    v = max(v, deb * 0.85);
  }

  // 6. Subtle lo-fi CRT scanlines & slow rolling hum bar (matches other shaders)
  if (lofi > 0.0) {
    float rows = max(u_resolution.y / cellPx, 1.0);
    float yb = fract(cell.y / rows - fract(ph * 2.0));
    float hum = smoothstep(0.0, 0.05, yb) * (1.0 - smoothstep(0.05, 0.28, yb));
    v = v * (1.0 - 0.08 * lofi * mod(cell.y, 2.0)) + lofi * 0.045 * hum * (0.25 + v);
  }

  return ditherSpace(v, cell);
}

void main() {
  float cell = pixelCell();
  vec2 vcell = floor(gl_FragCoord.xy / cell);
  vec2 fc = (vcell + 0.5) * cell;
  float ph = fract(u_time / LOOP_SECONDS);
  vec3 col = renderScene(fc, ph);
  if (u_awake > 0.0001) {
    float hueAng = u_awake * (0.16 + 0.12 * sin(TAU * u_phrase) - 0.10 * u_break);
    col = audioHueShift(col, hueAng);
  }
  col = quantize5bit(clamp(col, 0.0, 1.0), vcell);
  col *= clamp(u_intensity, 0.0, 1.0);
  fragColor = vec4(col, 1.0);
}
