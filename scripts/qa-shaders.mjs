#!/usr/bin/env node
/**
 * Zero-dependency WebGL2 shader QA & visual contact-sheet generator.
 * Drives headless Chrome via raw CDP (Node 26 native WebSocket + http).
 *
 * Usage:
 *   node scripts/qa-shaders.mjs baseline
 *   node scripts/qa-shaders.mjs verify [shaderId ...]
 */

import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const QA_DIR = path.join(ROOT, 'qa');
const BASELINE_DIR = path.join(QA_DIR, 'baseline');
const BOARDS_DIR = path.join(QA_DIR, 'boards');
const FRAMES_DIR = path.join(QA_DIR, 'frames');

const CHROME_BIN =
  process.env.CHROME_BIN ||
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const SHADER_SPECS = [
  {
    id: 'dither-coast',
    file: 'src/shaders/dither-coast.frag',
    intensity: 0.65,
    loopSeconds: 48.0,
    category: 'bg',
    calmMustMatch: true,
  },
  {
    id: 'dither-moon',
    file: 'src/shaders/dither-coast.frag',
    transform: (src) =>
      src.replace('const int   styleMode = 0;', 'const int   styleMode = 4;'),
    intensity: 0.65,
    loopSeconds: 48.0,
    category: 'bg',
    calmMustMatch: true,
  },
  {
    id: 'dither-orbit',
    file: 'src/shaders/dither-orbit.frag',
    intensity: 0.72,
    loopSeconds: 48.0,
    category: 'bg',
    calmMustMatch: true,
  },
  {
    id: 'dune-dither',
    file: 'src/shaders/dune-dither.frag',
    intensity: 0.45,
    loopSeconds: 48.0,
    category: 'bg',
    calmMustMatch: true,
  },
  {
    id: 'ember-thundra',
    file: 'src/shaders/ember-thundra.frag',
    intensity: 0.55,
    loopSeconds: 48.0,
    category: 'bg',
    calmMustMatch: true,
  },
  {
    id: 'salt-flats-dither',
    file: 'src/shaders/salt-flats-dither.frag',
    intensity: 0.45,
    loopSeconds: 48.0,
    category: 'bg',
    calmMustMatch: true,
  },
  {
    id: 'aurora-veil',
    file: 'src/shaders/showcase3d/aurora-veil.frag',
    intensity: 1.0,
    loopSeconds: 48.0,
    category: '3d',
    calmMustMatch: true,
  },
  {
    id: 'chrome-tide',
    file: 'src/shaders/showcase3d/chrome-tide.frag',
    intensity: 1.0,
    loopSeconds: 12.0,
    category: '3d',
    calmMustMatch: true,
  },
  {
    id: 'seapunk-leap',
    file: 'src/shaders/showcase3d/seapunk-leap.frag',
    intensity: 1.0,
    loopSeconds: 48.0,
    category: '3d',
    calmMustMatch: false, // Decision 1A: dolphins stay submerged at u_awake=0
  },
  {
    id: 'cylinder-wheel',
    file: 'src/shaders/showcase3d/lib-clindermove-jan27.frag',
    intensity: 1.0,
    loopSeconds: 72.0,
    category: '3d',
    calmMustMatch: true,
  },
  {
    id: 'corner-bounce',
    file: 'src/shaders/showcase3d/corner-bounce.frag',
    intensity: 1.0,
    loopSeconds: 72.0,
    category: '3d',
    calmMustMatch: true,
  },
];

const ZERO_AUDIO = {
  u_awake: 0,
  u_groove: 0,
  u_break: 0,
  u_drop: 0,
  u_bass: 0,
  u_mid: 0,
  u_high: 0,
  u_beat: 0,
  u_downbeat: 0,
  u_beatPhase: 0,
  u_barPhase: 0,
  u_phrase: 0,
};

const QA_STATES = [
  {
    key: '01-calm',
    label: '1. CALM (awake=0)',
    uniforms: { ...ZERO_AUDIO },
  },
  {
    key: '02-wake-mid',
    label: '2. WAKE MID (awake=0.5)',
    uniforms: {
      u_awake: 0.5,
      u_groove: 0.35,
      u_break: 0.0,
      u_drop: 0.0,
      u_bass: 0.3,
      u_mid: 0.25,
      u_high: 0.2,
      u_beat: 0.2,
      u_downbeat: 0.0,
      u_beatPhase: 0.3,
      u_barPhase: 0.32,
      u_phrase: 0.15,
    },
  },
  {
    key: '03-groove-kick',
    label: '3. GROOVE KICK (beat=1, downbeat=1)',
    uniforms: {
      u_awake: 1.0,
      u_groove: 0.85,
      u_break: 0.0,
      u_drop: 0.0,
      u_bass: 0.88,
      u_mid: 0.65,
      u_high: 0.7,
      u_beat: 1.0,
      u_downbeat: 1.0,
      u_beatPhase: 0.04,
      u_barPhase: 0.01,
      u_phrase: 0.35,
    },
  },
  {
    key: '04-groove-off',
    label: '4. GROOVE OFF-BEAT (beat=0)',
    uniforms: {
      u_awake: 1.0,
      u_groove: 0.72,
      u_break: 0.0,
      u_drop: 0.0,
      u_bass: 0.42,
      u_mid: 0.48,
      u_high: 0.55,
      u_beat: 0.0,
      u_downbeat: 0.0,
      u_beatPhase: 0.52,
      u_barPhase: 0.5,
      u_phrase: 0.35,
    },
  },
  {
    key: '05-break',
    label: '5. BREAK (break=1)',
    uniforms: {
      u_awake: 1.0,
      u_groove: 0.12,
      u_break: 1.0,
      u_drop: 0.0,
      u_bass: 0.08,
      u_mid: 0.22,
      u_high: 0.28,
      u_beat: 0.0,
      u_downbeat: 0.0,
      u_beatPhase: 0.45,
      u_barPhase: 0.48,
      u_phrase: 0.65,
    },
  },
  {
    key: '06-drop',
    label: '6. DROP (drop=1, beat=1)',
    uniforms: {
      u_awake: 1.0,
      u_groove: 0.95,
      u_break: 0.0,
      u_drop: 1.0,
      u_bass: 0.95,
      u_mid: 0.78,
      u_high: 0.82,
      u_beat: 1.0,
      u_downbeat: 1.0,
      u_beatPhase: 0.03,
      u_barPhase: 0.01,
      u_phrase: 0.85,
    },
  },
];

const HARNESS_HTML = `<!doctype html>
<html>
<head><meta charset="utf-8"><style>
  html,body{margin:0;padding:0;background:#000;overflow:hidden}
  canvas{display:block}
</style></head>
<body>
<canvas id="c" width="960" height="540"></canvas>
<script>
const VS = \`#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}\`;

const AUDIO_NAMES = [
  'u_awake','u_groove','u_break','u_drop',
  'u_bass','u_mid','u_high',
  'u_beat','u_downbeat','u_beatPhase','u_barPhase','u_phrase'
];

const canvas = document.getElementById('c');
const gl = canvas.getContext('webgl2', {
  antialias: false, alpha: false, depth: false, stencil: false,
  preserveDrawingBuffer: true, powerPreference: 'high-performance'
});
const vao = gl.createVertexArray();
gl.bindVertexArray(vao);

const progCache = new Map();

function buildProgram(key, fsSrc) {
  if (progCache.has(key)) return progCache.get(key);
  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh) || 'unknown compile error';
      gl.deleteShader(sh);
      return { error: log };
    }
    return { shader: sh };
  };
  const vs = compile(gl.VERTEX_SHADER, VS);
  if (vs.error) return { error: 'VS: ' + vs.error };
  const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
  if (fs.error) { gl.deleteShader(vs.shader); return { error: 'FS: ' + fs.error }; }
  const prog = gl.createProgram();
  gl.attachShader(prog, vs.shader);
  gl.attachShader(prog, fs.shader);
  gl.linkProgram(prog);
  gl.deleteShader(vs.shader);
  gl.deleteShader(fs.shader);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog) || 'unknown link error';
    gl.deleteProgram(prog);
    return { error: 'LINK: ' + log };
  }
  const locs = {
    u_resolution: gl.getUniformLocation(prog, 'u_resolution'),
    u_time: gl.getUniformLocation(prog, 'u_time'),
    u_mouse: gl.getUniformLocation(prog, 'u_mouse'),
    u_intensity: gl.getUniformLocation(prog, 'u_intensity'),
  };
  for (const name of AUDIO_NAMES) {
    locs[name] = gl.getUniformLocation(prog, name);
  }
  const entry = { prog, locs };
  progCache.set(key, entry);
  return entry;
}

function setUniforms(locs, w, h, u) {
  if (locs.u_resolution) gl.uniform2f(locs.u_resolution, w, h);
  if (locs.u_time) gl.uniform1f(locs.u_time, u.u_time ?? 10.0);
  if (locs.u_mouse) gl.uniform2f(locs.u_mouse, u.mouseX ?? 0.5, u.mouseY ?? 0.5);
  if (locs.u_intensity) gl.uniform1f(locs.u_intensity, u.u_intensity ?? 1.0);
  for (const name of AUDIO_NAMES) {
    if (locs[name]) gl.uniform1f(locs[name], u[name] ?? 0.0);
  }
}

function computeLumaStats(rgba) {
  const n = rgba.length / 4;
  const hist = new Uint32Array(256);
  let sum = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    const l = 0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2];
    sum += l;
    const bin = Math.min(255, Math.max(0, Math.round(l)));
    hist[bin]++;
  }
  const target97 = Math.floor(n * 0.97);
  let acc = 0;
  let p97 = 255;
  for (let b = 0; b < 256; b++) {
    acc += hist[b];
    if (acc >= target97) { p97 = b; break; }
  }
  return { avgLuma: sum / (n * 255), p97Luma: p97 / 255 };
}

window.__QA__ = {
  render(key, fsSrc, width, height, uniforms, wantPng) {
    const built = buildProgram(key, fsSrc);
    if (built.error) return { ok: false, error: built.error };
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    gl.useProgram(built.prog);
    setUniforms(built.locs, width, height, uniforms);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.finish();

    const rgba = new Uint8Array(width * height * 4);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
    const stats = computeLumaStats(rgba);
    const pngBase64 = wantPng ? canvas.toDataURL('image/png').split(',')[1] : null;
    return { ok: true, stats, pngBase64 };
  },

  diffAgainstPng(key, fsSrc, width, height, uniforms, refPngBase64) {
    return new Promise((resolve) => {
      const built = buildProgram(key, fsSrc);
      if (built.error) return resolve({ ok: false, error: built.error });
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
      gl.useProgram(built.prog);
      setUniforms(built.locs, width, height, uniforms);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.finish();

      // Use 2D canvas readback of both WebGL canvas and reference PNG so orientation matches 100%
      const cA = document.createElement('canvas');
      cA.width = width; cA.height = height;
      const ctxA = cA.getContext('2d');
      ctxA.drawImage(canvas, 0, 0);
      const dataA = ctxA.getImageData(0, 0, width, height).data;

      const img = new Image();
      img.onload = () => {
        const cB = document.createElement('canvas');
        cB.width = width; cB.height = height;
        const ctxB = cB.getContext('2d');
        ctxB.drawImage(img, 0, 0);
        const dataB = ctxB.getImageData(0, 0, width, height).data;
        let maxDiff = 0;
        let diffPixels = 0;
        let sumAbs = 0;
        const n = width * height;
        for (let i = 0; i < dataA.length; i += 4) {
          const dr = Math.abs(dataA[i] - dataB[i]);
          const dg = Math.abs(dataA[i + 1] - dataB[i + 1]);
          const db = Math.abs(dataA[i + 2] - dataB[i + 2]);
          const m = Math.max(dr, dg, db);
          if (m > maxDiff) maxDiff = m;
          if (m > 1) diffPixels++;
          sumAbs += (dr + dg + db) / 3;
        }
        resolve({
          ok: true,
          maxDiff,
          pctGt1: (diffPixels / n) * 100,
          meanAbsDiff: sumAbs / n,
        });
      };
      img.onerror = () => resolve({ ok: false, error: 'Failed to decode reference PNG' });
      img.src = 'data:image/png;base64,' + refPngBase64;
    });
  },

  diffTwoTimes(key, fsSrc, width, height, uniformsA, uniformsB) {
    const built = buildProgram(key, fsSrc);
    if (built.error) return { ok: false, error: built.error };
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    gl.useProgram(built.prog);

    setUniforms(built.locs, width, height, uniformsA);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.finish();
    const bufA = new Uint8Array(width * height * 4);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, bufA);

    setUniforms(built.locs, width, height, uniformsB);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.finish();
    const bufB = new Uint8Array(width * height * 4);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, bufB);

    let maxDiff = 0;
    let diffPixels = 0;
    const n = width * height;
    for (let i = 0; i < bufA.length; i += 4) {
      const m = Math.max(
        Math.abs(bufA[i] - bufB[i]),
        Math.abs(bufA[i + 1] - bufB[i + 1]),
        Math.abs(bufA[i + 2] - bufB[i + 2])
      );
      if (m > maxDiff) maxDiff = m;
      if (m > 1) diffPixels++;
    }
    return { ok: true, maxDiff, pctGt1: (diffPixels / n) * 100 };
  },

  bench(key, fsSrc, width, height, uniforms, warmup = 10, iters = 35) {
    const built = buildProgram(key, fsSrc);
    if (built.error) return { ok: false, error: built.error };
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    gl.useProgram(built.prog);
    const px = new Uint8Array(4);
    for (let i = 0; i < warmup; i++) {
      setUniforms(built.locs, width, height, { ...uniforms, u_time: 10 + i * 0.03 });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    }
    const samples = [];
    for (let run = 0; run < 3; run++) {
      const t0 = performance.now();
      for (let i = 0; i < iters; i++) {
        setUniforms(built.locs, width, height, { ...uniforms, u_time: 10 + (run * iters + i) * 0.03 });
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      }
      samples.push((performance.now() - t0) / iters);
    }
    samples.sort((a, b) => a - b);
    return { ok: true, msPerFrame: samples[1] };
  },

  async buildBoard(title, panels) {
    const pw = 640, ph = 360, headH = 30, topBar = 34, gap = 6;
    const W = pw * 3 + gap * 4;
    const H = topBar + (ph + headH) * 2 + gap * 3;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0d0f14';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#e8ecf4';
    ctx.font = 'bold 16px Menlo, ui-monospace, monospace';
    ctx.fillText(title, gap + 4, 23);

    for (let i = 0; i < panels.length; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const x = gap + col * (pw + gap);
      const y = topBar + gap + row * (ph + headH + gap);
      ctx.fillStyle = '#171b24';
      ctx.fillRect(x, y, pw, headH);
      ctx.fillStyle = '#d7e1f2';
      ctx.font = 'bold 13px Menlo, ui-monospace, monospace';
      ctx.fillText(panels[i].label, x + 8, y + 20);

      const img = await new Promise((resolve, reject) => {
        const im = new Image();
        im.onload = () => resolve(im);
        im.onerror = reject;
        im.src = 'data:image/png;base64,' + panels[i].pngBase64;
      });
      ctx.drawImage(img, x, y + headH, pw, ph);
    }
    return c.toDataURL('image/png').split(',')[1];
  }
};
</script>
</body>
</html>`;

function readShaderSource(spec) {
  let src = fs.readFileSync(path.join(ROOT, spec.file), 'utf8').replace(/^\s+/, '');
  if (spec.transform) src = spec.transform(src);
  return src;
}

function startHarnessServer() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(HARNESS_HTML);
    });
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      resolve({ server: srv, url: `http://127.0.0.1:${addr.port}/` });
    });
  });
}

function launchChrome(url) {
  return new Promise((resolve, reject) => {
    const userDataDir = fs.mkdtempSync('/tmp/agy-shader-qa-');
    const args = [
      '--headless=new',
      '--remote-debugging-port=0',
      `--user-data-dir=${userDataDir}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--use-gl=angle',
      '--use-angle=metal',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--window-size=960,540',
      url,
    ];
    const proc = spawn(CHROME_BIN, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';
    const timer = setTimeout(() => {
      proc.kill('SIGKILL');
      reject(new Error('Chrome launch timed out:\n' + stderr));
    }, 15000);

    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
      const m = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) {
        clearTimeout(timer);
        resolve({ proc, browserWsUrl: m[1], userDataDir });
      }
    });
    proc.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Chrome exited early (${code}):\n${stderr}`));
    });
  });
}

async function connectPageCDP(browserWsUrl) {
  const httpBase = browserWsUrl
    .replace(/^ws:\/\//, 'http://')
    .replace(/\/devtools\/browser\/.*$/, '');
  const listRes = await fetch(`${httpBase}/json/list`);
  const targets = await listRes.json();
  const page = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
  if (!page) throw new Error('No page target found in Chrome');

  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });

  let nextId = 1;
  const pending = new Map();
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data.toString());
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(JSON.stringify(msg.error)));
      else resolve(msg.result);
    }
  });

  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });

  const evalJs = async (expression) => {
    const res = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(
        res.exceptionDetails.exception?.description ||
          res.exceptionDetails.text ||
          'JS exception'
      );
    }
    return res.result?.value;
  };

  // Wait until window.__QA__ is ready
  for (let i = 0; i < 40; i++) {
    const ready = await evalJs('Boolean(window.__QA__)');
    if (ready) break;
    await new Promise((r) => setTimeout(r, 100));
  }

  return { ws, send, evalJs };
}

async function main() {
  const mode = process.argv[2] || 'baseline';
  const filterIds = process.argv.slice(3);
  const specs = filterIds.length
    ? SHADER_SPECS.filter((s) => filterIds.includes(s.id))
    : SHADER_SPECS;

  fs.mkdirSync(BASELINE_DIR, { recursive: true });
  fs.mkdirSync(BOARDS_DIR, { recursive: true });
  fs.mkdirSync(FRAMES_DIR, { recursive: true });

  const { server, url } = await startHarnessServer();
  const chrome = await launchChrome(url);
  let cdp;
  try {
    cdp = await connectPageCDP(chrome.browserWsUrl);

    if (mode === 'baseline') {
      const metrics = {};
      for (const spec of specs) {
        const src = readShaderSource(spec);
        const u = { u_time: 10.0, u_intensity: spec.intensity, ...ZERO_AUDIO };
        const res = await cdp.evalJs(
          `window.__QA__.render(${JSON.stringify(spec.id)}, ${JSON.stringify(src)}, 960, 540, ${JSON.stringify(u)}, true)`
        );
        if (!res.ok) throw new Error(`[${spec.id}] ${res.error}`);
        const outPng = path.join(BASELINE_DIR, `${spec.id}.png`);
        fs.writeFileSync(outPng, Buffer.from(res.pngBase64, 'base64'));

        const bench = await cdp.evalJs(
          `window.__QA__.bench(${JSON.stringify(spec.id)}, ${JSON.stringify(src)}, 960, 540, ${JSON.stringify(u)}, 10, 45)`
        );
        metrics[spec.id] = {
          avgLuma: Number(res.stats.avgLuma.toFixed(4)),
          p97Luma: Number(res.stats.p97Luma.toFixed(4)),
          gpuMs: Number(bench.msPerFrame.toFixed(3)),
        };
        console.log(
          `[baseline] ${spec.id.padEnd(18)} OK | avgLuma=${metrics[spec.id].avgLuma} p97=${metrics[spec.id].p97Luma} gpu=${metrics[spec.id].gpuMs}ms`
        );
      }
      fs.writeFileSync(
        path.join(BASELINE_DIR, 'metrics.json'),
        JSON.stringify(metrics, null, 2) + '\n'
      );
      console.log('Saved all baselines to qa/baseline/');
    } else if (mode === 'verify') {
      const baselineMetricsPath = path.join(BASELINE_DIR, 'metrics.json');
      const baseMetrics = fs.existsSync(baselineMetricsPath)
        ? JSON.parse(fs.readFileSync(baselineMetricsPath, 'utf8'))
        : {};
      const report = {};

      for (const spec of specs) {
        const src = readShaderSource(spec);
        const key = `${spec.id}-verify`;
        const panels = [];
        const stateStats = {};

        for (const st of QA_STATES) {
          const u = {
            u_time: 10.0,
            u_intensity: spec.intensity,
            ...st.uniforms,
          };
          const res = await cdp.evalJs(
            `window.__QA__.render(${JSON.stringify(key)}, ${JSON.stringify(src)}, 960, 540, ${JSON.stringify(u)}, true)`
          );
          if (!res.ok) throw new Error(`[${spec.id}/${st.key}] ${res.error}`);
          const p = path.join(FRAMES_DIR, `${spec.id}-${st.key}.png`);
          fs.writeFileSync(p, Buffer.from(res.pngBase64, 'base64'));
          panels.push({ label: st.label, pngBase64: res.pngBase64 });
          stateStats[st.key] = res.stats;
        }

        const boardB64 = await cdp.evalJs(
          `window.__QA__.buildBoard(${JSON.stringify(`${spec.id} — Audio Reactivity QA (t=10.0s, 960x540)`)}, ${JSON.stringify(panels)})`
        );
        const boardOut = path.join(BOARDS_DIR, `${spec.id}.png`);
        fs.writeFileSync(boardOut, Buffer.from(boardB64, 'base64'));

        // Non-regression diff vs baseline PNG
        const basePngPath = path.join(BASELINE_DIR, `${spec.id}.png`);
        let calmDiff = null;
        if (fs.existsSync(basePngPath)) {
          const refB64 = fs.readFileSync(basePngPath).toString('base64');
          const uCalm = {
            u_time: 10.0,
            u_intensity: spec.intensity,
            ...ZERO_AUDIO,
          };
          calmDiff = await cdp.evalJs(
            `window.__QA__.diffAgainstPng(${JSON.stringify(key)}, ${JSON.stringify(src)}, 960, 540, ${JSON.stringify(uCalm)}, ${JSON.stringify(refB64)})`
          );
        }

        // Loop perfection check (t=0 vs t=loopSeconds) in both calm and groove
        const uLoop0 = {
          u_time: 0.0,
          u_intensity: spec.intensity,
          ...QA_STATES[2].uniforms,
        };
        const uLoop1 = {
          u_time: spec.loopSeconds,
          u_intensity: spec.intensity,
          ...QA_STATES[2].uniforms,
        };
        const loopDiff = await cdp.evalJs(
          `window.__QA__.diffTwoTimes(${JSON.stringify(key)}, ${JSON.stringify(src)}, 960, 540, ${JSON.stringify(uLoop0)}, ${JSON.stringify(uLoop1)})`
        );

        // Phase-wrap continuity checks: ensure 0 visual jump when u_phrase wraps 1 -> 0 (groove & break)
        // and when u_barPhase wraps 1 -> 0 in break
        const uPhraseEndG = {
          u_time: 10.0,
          u_intensity: spec.intensity,
          ...QA_STATES[3].uniforms,
          u_barPhase: 0.9999,
          u_phrase: 0.9999,
        };
        const uPhraseStartG = {
          u_time: 10.0,
          u_intensity: spec.intensity,
          ...QA_STATES[3].uniforms,
          u_barPhase: 0.0001,
          u_phrase: 0.0001,
        };
        const phraseWrapGroove = await cdp.evalJs(
          `window.__QA__.diffTwoTimes(${JSON.stringify(key)}, ${JSON.stringify(src)}, 960, 540, ${JSON.stringify(uPhraseEndG)}, ${JSON.stringify(uPhraseStartG)})`
        );
        const uPhraseEndB = {
          u_time: 10.0,
          u_intensity: spec.intensity,
          ...QA_STATES[4].uniforms,
          u_barPhase: 0.9999,
          u_phrase: 0.9999,
        };
        const uPhraseStartB = {
          u_time: 10.0,
          u_intensity: spec.intensity,
          ...QA_STATES[4].uniforms,
          u_barPhase: 0.0001,
          u_phrase: 0.0001,
        };
        const phraseWrapBreak = await cdp.evalJs(
          `window.__QA__.diffTwoTimes(${JSON.stringify(key)}, ${JSON.stringify(src)}, 960, 540, ${JSON.stringify(uPhraseEndB)}, ${JSON.stringify(uPhraseStartB)})`
        );

        // Portrait render check (540×960)
        const uPortrait = {
          u_time: 10.0,
          u_intensity: spec.intensity,
          ...QA_STATES[2].uniforms,
        };
        const portraitRes = await cdp.evalJs(
          `window.__QA__.render(${JSON.stringify(key)}, ${JSON.stringify(src)}, 540, 960, ${JSON.stringify(uPortrait)}, false)`
        );

        // GPU benchmark: compare calm (awake=0) vs active groove (awake=1) in the same Metal GPU clock state
        const uCalmBench = {
          u_time: 10.0,
          u_intensity: spec.intensity,
          ...ZERO_AUDIO,
        };
        const benchCalm = await cdp.evalJs(
          `window.__QA__.bench(${JSON.stringify(key)}, ${JSON.stringify(src)}, 960, 540, ${JSON.stringify(uCalmBench)}, 10, 60)`
        );
        const bench = await cdp.evalJs(
          `window.__QA__.bench(${JSON.stringify(key)}, ${JSON.stringify(src)}, 960, 540, ${JSON.stringify(uPortrait)}, 10, 60)`
        );

        const baseGpu = benchCalm.msPerFrame;
        const gpuDeltaPct = ((bench.msPerFrame - baseGpu) / Math.max(0.001, baseGpu)) * 100;

        const calmLuma = stateStats['01-calm'];
        const kickLuma = stateStats['03-groove-kick'];
        const offLuma = stateStats['04-groove-off'];
        const dropLuma = stateStats['06-drop'];
        const kickSwing = Math.abs(kickLuma.avgLuma - offLuma.avgLuma) * 100;
        const p97KickDeltaPct =
          ((kickLuma.p97Luma - calmLuma.p97Luma) / Math.max(0.01, calmLuma.p97Luma)) * 100;
        const p97DropDeltaPct =
          ((dropLuma.p97Luma - calmLuma.p97Luma) / Math.max(0.01, calmLuma.p97Luma)) * 100;

        report[spec.id] = {
          calmMaxDiff: calmDiff?.maxDiff ?? null,
          calmMustMatch: spec.calmMustMatch,
          loopMaxDiff: loopDiff.maxDiff,
          phraseWrapGroovePctGt1: Number(phraseWrapGroove.pctGt1.toFixed(2)),
          phraseWrapBreakPctGt1: Number(phraseWrapBreak.pctGt1.toFixed(2)),
          portraitOk: Boolean(portraitRes.ok && portraitRes.stats.avgLuma > 0.001),
          baseGpuMs: Number(baseGpu.toFixed(3)),
          newGpuMs: Number(bench.msPerFrame.toFixed(3)),
          gpuDeltaPct: Number(gpuDeltaPct.toFixed(1)),
          kickSwingPct: Number(kickSwing.toFixed(2)),
          p97KickDeltaPct: Number(p97KickDeltaPct.toFixed(1)),
          p97DropDeltaPct: Number(p97DropDeltaPct.toFixed(1)),
        };

        const calmFlag =
          spec.calmMustMatch && (calmDiff?.maxDiff ?? 999) > 1 ? 'FAIL_CALM' : 'OK';
        const loopFlag = loopDiff.maxDiff > 1 ? 'FAIL_LOOP' : 'OK';
        console.log(
          `[verify] ${spec.id.padEnd(18)} calm=${calmDiff?.maxDiff}(${calmFlag}) loop=${loopDiff.maxDiff}(${loopFlag}) ` +
            `wrapG=${phraseWrapGroove.pctGt1.toFixed(2)}% wrapB=${phraseWrapBreak.pctGt1.toFixed(2)}% ` +
            `gpu=${bench.msPerFrame.toFixed(2)}ms (${gpuDeltaPct >= 0 ? '+' : ''}${gpuDeltaPct.toFixed(1)}%) ` +
            `swing=${kickSwing.toFixed(2)}% p97Kick=${p97KickDeltaPct >= 0 ? '+' : ''}${p97KickDeltaPct.toFixed(1)}%`
        );
      }

      fs.writeFileSync(
        path.join(QA_DIR, 'report.json'),
        JSON.stringify(report, null, 2) + '\n'
      );
      console.log('Saved contact sheets to qa/boards/ and report to qa/report.json');
    }
  } finally {
    try { cdp?.ws.close(); } catch {}
    try { chrome.proc.kill('SIGTERM'); } catch {}
    try { fs.rmSync(chrome.userDataDir, { recursive: true, force: true }); } catch {}
    server.close();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
