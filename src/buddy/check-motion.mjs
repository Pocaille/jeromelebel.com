// Run from project root with node src/buddy/check-motion.mjs (Node 24+).
// Real Three.js skeleton/mixer, deterministic time, synthetic DOM rectangles.
// No network, audio device, GPU, local storage or files written.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import fs from 'node:fs';
import { transformSync } from 'esbuild';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

registerHooks({
  resolve(id, ctx, next) {
    if (id.startsWith('.') && ctx.parentURL?.endsWith('.ts') && !id.endsWith('.js')) id += '.ts';
    return next(id, ctx);
  },
  load(url, ctx, next) {
    if (!url.endsWith('.ts')) return next(url, ctx);
    let source = fs.readFileSync(new URL(url), 'utf8');
    if (url.endsWith('/useBestOfAudio.ts')) {
      source = source.replace("import { useCallback, useEffect, useRef, useState } from 'react';",
        "const { useCallback, useEffect, useRef, useState } = globalThis.testHooks;");
      source += '\nexport { sampleBeatGrid, isInManualBreak };';
    }
    return { format: 'module', source: transformSync(source, { loader: 'ts', format: 'esm', define: { 'import.meta.env.DEV': 'true' } }).code, shortCircuit: true };
  }
});
// Keep hook state between simulated React renders. Drive the original event
// callbacks and beat sampler with a deterministic media clock and no FFT.
const slots = [];
let hook = 0;
globalThis.testHooks = {
  useCallback: fn => fn,
  useEffect: fn => fn(),
  useRef: value => slots[hook++] ??= { current: value },
  useState: value => {
    const i = hook++;
    return [slots[i] ??= value, next => { slots[i] = next; }];
  }
};
const { sampleBeatGrid, isInManualBreak, useBestOfAudio } = await import('../hooks/useBestOfAudio.ts');
const { BEST_OF_TRACKS } = await import('../data/bestOfTracks.ts');
const { ZERO_AUDIO_METRICS, computeSafeIntensity, computeShaderTimeSpeed } = await import('../lib/audioUniforms.ts');
const { setupJeromeRig } = await import('./rigSolver.ts');
const { buildBuddyProps } = await import('./propsBuilder.ts');
const { JeromeChoreographer } = await import('./choreography.ts');
const { CornerDepthOccluder, computeViewportProjection } = await import('./domPlatforms.ts');
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({ width: 1024, height: 1024, close() { } });
const fetchBlob = globalThis.fetch;
globalThis.fetch = async url => String(url).startsWith('blob:') ? fetchBlob(url) : new Response(fs.readFileSync('public' + url));
const read = async name => new GLTFLoader().parseAsync(Uint8Array.from(fs.readFileSync('public/assets/models/' + name + '.glb')).buffer, '');
let seed = 1833;
Math.random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
const box = (left, top, width, height, id) => ({
  dataset: { projectId: id }, scrollTop: 0,
  getBoundingClientRect: () => ({ left, top, width, height, right: left + width, bottom: top + height })
});

function fixture(width, height) {
  const p = computeViewportProjection(width, height);
  let route = 'motion';
  const shell = box(12, 12, width - 24, height - 24);
  const main = box(12, 100, width - 24, height - 130);
  const profile = box(22, height - 340, width - 44, 290);
  const cards = [1, 2, 3].map(i => box(40, 270 + i * 110, width - 80, 90, 'project' + i));
  globalThis.window = { scrollY: 0 };
  globalThis.document = {
    createElement: () => ({ getContext: () => ({ createRadialGradient: () => ({ addColorStop() { } }), fillRect() { } }) }),
    querySelector: s => s === '.console-shell' ? shell : s === '.console-main' ? main : s === '[data-buddy-home]' && route === 'profil' ? profile : null,
    querySelectorAll: s => s.includes('music-ctrl') ? [box(105, 170, 34, 36)] : route === 'profil' ? [] : cards,
  };
  const data = new Map();
  globalThis.localStorage = { getItem: k => data.get(k), setItem: (k, v) => data.set(k, v) };
  return { p, setPage: r => { route = r; } };
}
function timeline() {
  let count = 0, anchors = 0;
  for (const t of BEST_OF_TRACKS) {
    const grid = s => sampleBeatGrid(t.grid, s, t.bpm, t.fourCountAnchors);
    const manual = t.cues.filter(c => c.source === 'rekordbox');
    count += manual.length;
    if (t.id === 'cordrazine') {
      const entry = t.cues.find(c => c.kind === 'drop' && c.source === 'auto' && c.timeSec > 127.784 && c.timeSec < 147.139);
      assert.ok(entry && !isInManualBreak(t, entry.timeSec));
    }
    if (t.id === 'children-of-boyard') assert.ok(Math.abs(t.grid[0][0] - (.094 - 2112 / 44100)) < 1e-8);
    if (t.id === 'ambien-paradise') assert.deepEqual(manual.filter(c => c.hotCue <= 4).map(c => [c.timeSec, c.barBeat]), [[42.465, 3], [85.131, 3], [159.798, 3]]);
    for (const [start, end] of t.breaks) {
      assert.ok(isInManualBreak(t, start));
      assert.ok(!isInManualBreak(t, end));
      assert.ok(!manual.some(c => c.hotCue <= 4 && c.timeSec >= start && c.timeSec < end));
    }
    let prev;
    for (const sec of t.fourCountAnchors) {
      const a = grid(sec);
      assert.equal(a.beatInBar, 1);
      if (prev) {
        assert.equal(a.barIndex, prev.barIndex + 1);
        assert.ok(Math.abs((a.phrase - prev.phrase + 1) % 1 - .125) < .00001);
      }
      prev = a;
      anchors++;
    }
    for (const [s] of t.grid) {
      const l = grid(s - .001), r = grid(s + .001);
      assert.ok(r.barIndex >= l.barIndex && r.barIndex - l.barIndex <= 1);
      assert.ok((r.phrase - l.phrase + 1) % 1 < .001);
    }
  }
  assert.equal(count, 66);
  console.log('Timing:', count, 'Hot Cues,', anchors, 'downbeats OK');
}
function audioController() {
  const wall = performance;
  let clock = 1000;
  globalThis.performance = { now: () => clock };
  globalThis.window = { location: { search: '' } };
  let audio;
  globalThis.Audio = class extends EventTarget {
    duration = 600;
    paused = true;
    currentTime = 0;
    constructor() { super(); audio = this; }
    play() { this.paused = false; this.dispatchEvent(new Event('play')); return Promise.resolve(); }
    load() { this.currentTime = 0; }
    pause() { this.paused = true; this.dispatchEvent(new Event('pause')); }
  };
  function render() { hook = 0; return useBestOfAudio(); }
  const controller = render();
  function sample() {
    clock += 20;
    return controller.getBeatMetrics();
  }
  let builds = 0;
  for (const [i, t] of BEST_OF_TRACKS.entries()) {
    controller.playTrack(i);
    render();
    const first = sample();
    assert.equal(first.buildup, 0);
    assert.equal(first.drop, 0);
    for (const [index, cue] of t.cues.entries()) {
      if (cue.kind !== 'buildup') continue;
      const next = t.cues[index + 1];
      assert.ok(next.hotCue <= 4, 'buildup must lead into a manual return');
      controller.seek((cue.timeSec + next.timeSec) / 2);
      const m = sample();
      assert.equal(m.activeCue, 'buildup');
      assert.ok(Math.abs(m.buildup - .5) < .001);
      assert.equal(m.cueImpulse, 0);
      audio.currentTime = next.timeSec;
      const hit = sample();
      assert.equal(hit.activeCue, next.kind);
      assert.ok(hit.cueImpulse > .9);
      assert.equal(hit.buildup, 0);
      controller.seek(0);
      const start = sample();
      assert.equal(start.cueImpulse, 0);
      assert.equal(start.drop, 0);
      assert.equal(start.buildup, 0);
      assert.equal(start.activeCue, t.cues[0].timeSec === 0 ? t.cues[0].kind : null);
      builds++;
    }
  }
  audio.dispatchEvent(new Event('ended'));
  render();
  assert.equal(audio.src, BEST_OF_TRACKS[0].src);
  assert.equal(sample().cueImpulse, 0);
  slots.length = 0;
  window.location.search = '?audiosim=1';
  render();
  const sim = window.__AUDIO_SIM__;
  assert.equal(sim.getMetrics().bpm, 124);
  for (const groove of [0, .25, .5, .75, 1]) {
    sim.setOverrides({ awake: 1, groove });
    clock += 20;
    const m = sim.getMetrics();
    assert.equal(m.groove, groove);
    assert.ok(Math.abs(computeShaderTimeSpeed('gentle', m) - 1) < .120001);
    assert.ok(Math.abs(computeSafeIntensity(1, m) - 1) < .050001);
  }
  sim.reset();
  globalThis.performance = wall;
  console.log('Playback:', builds, 'buildups, seeks, manual and automatic track changes, audiosim and shader limits OK');
}
export async function scenario(width, height) {
  const { p, setPage } = fixture(width, height);
  const model = await read(width > 700 ? 'jerome-hd' : 'jerome-biped');
  const rig = setupJeromeRig(model.scene, model.animations, '#58b9d3', '#161316');
  const props = buildBuddyProps('#58b9d3');
  const c = new JeromeChoreographer(rig, props, new CornerDepthOccluder());
  const snapshot = {};
  c.initializeAtRoute('motion', p, false);
  const library = c.graph.library;
  for (const pack of ['reactions', 'sneak', 'climb', 'surprises', 'dances']) library.preload(pack);
  for (let i = 0; i < 150 && library.clips.size < 32; i++) await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(library.clips.size, 32);
  // Every clip must bind to the production skeleton, including the rare ones.
  for (const [name, clip] of library.clips) {
    const action = rig.mixer.clipAction(clip);
    assert.ok(clip.duration > 0, name);
    for (const track of clip.tracks) {
      assert.ok(rig.modelRoot.getObjectByName(track.name.split('.')[0]), track.name);
      assert.ok(track.times.every((v, i, a) => !i || v > a[i - 1]), name);
    }
    action.reset().play();
    action.paused = true;
    for (let k = 0; k < 24; k++) {
      action.time = k / 24 * clip.duration;
      rig.mixer.update(0);
      rig.root.updateMatrixWorld(true);
      for (const b of rig.skinnedMesh.skeleton.bones) {
        assert.ok(Math.abs(b.quaternion.length() - 1) < .002, name + ' ' + b.name);
        assert.ok(b.matrixWorld.elements.every(Number.isFinite), name + ' ' + b.name);
      }
    }
    action.stop();
  }
  let clock = 0;
  const a = { ...ZERO_AUDIO_METRICS };
  function run(seconds, modal = false, reduced = false) {
    for (let i = 0; i < Math.round(seconds * 30); i++) {
      clock += 1 / 30;
      if (a.playing) Object.assign(a, sampleBeatGrid([], clock, 120), { groove: .7 });
      c.step(1 / 30, clock, a, p, reduced, modal, snapshot);
      if (snapshot.visible) {
        assert.ok(Number.isFinite(snapshot.screenX + snapshot.screenY));
        for (const bone of rig.skinnedMesh.skeleton.bones) {
          assert.ok(Math.abs(bone.quaternion.length() - 1) < .002, bone.name);
          assert.ok(bone.matrixWorld.elements.every(Number.isFinite), bone.name);
        }
      }
      if (modal) assert.equal(snapshot.clickable, false);
    }
  }
  const page = r => { setPage(r); c.setRoute(r, p, a.playing); };
  return { c, rig, props, a, p, snapshot, run, page, now: () => clock };
}
async function test(width, height) {
  const { c, rig, props, a, p, snapshot: s, run, page, now } = await scenario(width, height);
  const h = p.pxPerMeter * rig.heightMeters;
  assert.ok(p.isMobile ? h >= 80 && h <= 110 : h >= 160 && h <= 260);
  run(1.5);
  assert.equal(s.visible, false);
  for (let i = 0; i < 45 && s.mode !== 'HOME_CORNER_PEEK'; i++) run(.1);
  assert.equal(s.mode, 'HOME_CORNER_PEEK');
  run(1); run(7, true); assert.ok(s.visible && !s.clickable);
  run(.1);
  assert.equal(c.tap(now(), false), 'profile');
  page('profil'); run(6);
  assert.equal(s.mode, 'STAND_WAIT');
  run(.6, true); assert.ok(s.visible && !s.clickable);
  run(.1); assert.ok(s.clickable);
  for (let i = 1; i <= 4; i++) {
    assert.equal(c.tap(now(), false), i === 4 ? 'music' : 'reaction');
    if (i === 4) { a.playing = true; page('musique'); }
    run(i === 3 ? 3 : 1);
  }
  run(5);
  assert.equal(s.mode, 'DANCE');
  assert.equal(c.airPodsInEars, true);
  a.breakAmt = .8; a.activeCue = 'break'; run(9);
  assert.equal(c.danceMove, 'chill-nod');
  a.activeCue = 'buildup'; a.buildup = .75; run(1);
  assert.equal(c.danceMove, 'build'); assert.equal(c.music.breakBeats, 0);
  a.activeCue = 'drop'; a.buildup = 0; a.drop = 1; a.cueImpulse = 1; run(.1);
  assert.ok(['pop', 'hiphop', 'shuffle', 'Bass_Beats'].includes(c.danceMove));
  a.cueImpulse = 0; a.breakAmt = 0; run(2, true); assert.ok(s.visible && !s.clickable);
  a.activeCue = 'groove'; a.drop = 0; page('design'); run(5);
  assert.ok(c.airPodsInEars);
  a.playing = false; run(.4); a.playing = true; run(3);
  assert.equal(s.mode, 'DANCE');
  a.playing = false; run(3);
  assert.ok(!c.airPodsInEars);
  for (let i = 0; i < 3; i++) { c.tap(now(), false); run(.2); }
  run(4); assert.equal(c.waitForFourth, true);
  a.playing = true; run(6);
  assert.equal(s.mode, 'DANCE');
  a.playing = false; run(3);
  page('motion'); run(6);
  c.startDrag(100, 220, p);
  if (p.isMobile) {
    assert.equal(c.drag.state, null);
    const el = c.currentPlatform.element;
    const original = el.getBoundingClientRect;
    const before = c.rootPos.y;
    el.getBoundingClientRect = () => ({ ...original(), top: original().top - 15 });
    c.onScroll(p);
    run(.1);
    assert.ok(Math.abs(c.rootPos.y - before - 15 / p.pxPerMeter) < .001);
    assert.equal(s.clickable, false);
    el.getBoundingClientRect = () => ({ ...original(), top: -250 });
    c.onScroll(p);
    run(.1);
    assert.equal(s.visible, false);
    el.getBoundingClientRect = original;
    run(5);
    assert.equal(s.visible, true);
  } else {
    assert.equal(c.drag.state, 'held');
    c.drag.move(230, 80, p); run(.4); c.drag.release(); run(3);
    assert.equal(c.drag.state, null);
  }
  run(40);
  page('profil'); run(39);
  assert.equal(c.invited, false);
  for (let i = 0; i < 110 && !c.invited; i++) run(.1);
  run(.4);
  assert.ok(Math.abs(c.autoMusiqueTabPos.y - c.rootPos.y - 1.6) < .25);
  assert.ok(props.ladder.rungSpacing < .32);
  assert.equal(c.invited, true);
  assert.equal(a.playing, false);
  if (p.isMobile) {
    run(11);
    assert.equal(props.ladder.root.visible, false);
    assert.equal(s.mode, 'STAND_WAIT');
  }
  page('musique'); run(2.5);
  assert.equal(s.mode, 'AUTO_GOTO_MUSIQUE');
  run(4); assert.equal(a.playing, false);
  page('home');
  let loops = 0;
  c.triggerHomeSoundClick(p, () => loops++);
  run(4);
  assert.equal(loops, 1);
  assert.equal(c.homeVideoDancing, true);
  page('profil'); run(.5, false, true); assert.ok(s.visible);
  for (let i = 1; i <= 4; i++) assert.equal(c.tap(now(), false), i === 4 ? 'music' : 'reaction');
  page('design'); run(.5, false, true); assert.equal(s.visible, false);
  c.dispose(); props.dispose();
  assert.equal(rig.mixer.stats.actions.inUse, 0);
  console.log(width, height, 'scenario OK, simulated seconds', now().toFixed(1));
}
if (import.meta.main) {
  timeline();
  audioController();
  await test(1440, 900);
  await test(390, 844);
}
