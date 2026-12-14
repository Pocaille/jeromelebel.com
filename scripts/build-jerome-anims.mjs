// Bake Mixamo world-space bind deltas against the actual Blender-exported skeleton.
// No UI or GPU required. Run with node scripts/build-jerome-anims.mjs.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { AnimationMixer, LoopOnce, Object3D, Quaternion, Vector3 } from 'three';

const output = fileURLToPath(new URL('../public/assets/models/', import.meta.url));
const inputs = fileURLToPath(new URL('../../dances/', import.meta.url));
const glb = fs.readFileSync(output + 'jerome-biped.glb');
const rig = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)));
const clips = {
  core: { idle: 'Idle', relax: 'Idle (1)', look: 'Looking', wave: 'Waving', walk: 'Walking', scan: 'Looking Right' },
  sneak: { sneak: 'Sneaking Forward', cover: 'Right Cover Sneak', swagger: 'Swagger Walk', crouch: 'Standing To Crouched', press: 'Button Pushing' },
  climb: { ladder: 'Climbing Ladder', descend: 'Climbing Down Wall', hang: 'Braced Hang Shimmy', shimmy: 'Left Shimmy', fall: 'Falling Idle', roll: 'Falling To Roll', slip: 'Slipping' },
  reactions: { dodge: 'click/Dodging Right', shoved: 'click/Shoved', down: 'Knocked Down', recover: 'Getting Up', duck: 'Ducking' },
  dances: { shuffle: 'Shuffling', hiphop: 'Hip Hop Dancing', pop: 'Hip Hop Dancing (1)', groove: 'Dancing', swing: 'Swing Dancing' },
  surprises: { macarena: 'Macarena Dance', gangnam: 'Gangnam Style', silly: 'Silly Dancing', twerk: 'Dancing Twerk' },
};
const aliases = { Spine02: 'Spine', Spine01: 'Spine1', Spine: 'Spine2', neck: 'Neck' };
const world = o => o.getWorldQuaternion(new Quaternion());
const pos = o => o.getWorldPosition(new Vector3());
const target = rig.nodes.map(n => {
  const bone = new Object3D();
  bone.name = n.name;
  if (n.translation) bone.position.fromArray(n.translation);
  if (n.rotation) bone.quaternion.fromArray(n.rotation).normalize();
  return bone;
});
rig.nodes.forEach((n, i) => n.children?.forEach(k => target[i].add(target[k])));
const get = name => target.find(b => b.name === name);
const hips = get('Hips'), base = hips.position.clone();
const bones = [];
hips.traverse(b => {
  if (!/Coat|_end|_End|headfront/.test(b.name)) {
    bones.push({ b, rest: world(b), local: b.quaternion.clone(), name: aliases[b.name] ?? b.name });
  }
});
const feet = ['LeftFoot', 'RightFoot', 'LeftToeBase', 'RightToeBase'].map(get);
const heights = feet.map(o => pos(o).y);
const fps = 30;

function bake(name, path) {
  const source = new FBXLoader().parse(new Uint8Array(fs.readFileSync(inputs + path + '.fbx')).buffer, '');
  const clip = source.animations[0];
  const mixer = new AnimationMixer(source);
  const rows = bones.map(({ b, rest, local, name: src }) => {
    const from = source.getObjectByName('mixamorig' + src);
    if (!from) throw new Error(path + ': missing ' + src);
    return { b, from, local, correction: world(from).invert().multiply(rest), frames: [] };
  });
  const root = rows[0].from;
  const ratio = base.y / pos(root).y;
  const action = mixer.clipAction(clip);
  action.setLoop(LoopOnce, 1).play();
  action.clampWhenFinished = true;
  const count = Math.round(clip.duration * fps);
  const translations = [];
  const suspension = ['ladder', 'descend', 'shimmy', 'hang', 'fall'].includes(name);
  const grounded = ['down', 'recover', 'slip', 'roll'].includes(name);
  const sample = i => { mixer.setTime(i * clip.duration / count); return pos(root); };
  const begin = sample(0), end = sample(count);
  action.reset().play();
  for (let frame = 0; frame <= count; frame++) {
    const u = frame / count;
    const point = sample(frame);
    const offset = point.clone().sub(begin.clone().lerp(end, u)).multiplyScalar(ratio);
    hips.position.copy(base);
    hips.position.x += .17 * Math.tanh(offset.x / .17);
    hips.position.z += .09 * Math.tanh(offset.z / .09);
    hips.position.y = suspension ? base.y + offset.y : point.y * ratio;
    for (const { b, from, correction, frames } of rows) {
      const q = world(b.parent).invert().multiply(world(from)).multiply(correction).normalize();
      // Meshy upper arms slope down in the bind pose. Rotate them out to
      // match Mixamo's straight arms and allow room for the coat sleeves.
      if (/^(Left|Right)Arm$/.test(b.name)) {
        const side = b.name.startsWith('L') ? 1 : -1;
        const desired = pos(from.children[0]).sub(pos(from)).normalize();
        const local = b.children[0].position.clone().normalize().applyQuaternion(q);
        if (desired.y < -.55) desired.x += side * .105;
        desired.normalize().applyQuaternion(world(b.parent).invert());
        q.premultiply(new Quaternion().setFromUnitVectors(local, desired));
      }
      b.quaternion.copy(q);
      if (frames.length && frames.at(-1).dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      frames.push(q);
    }
    if (!suspension && !grounded) {
      const bottom = Math.min(...feet.map((foot, i) => pos(foot).y - heights[i]));
      hips.position.y -= Math.min(.145, bottom);
    } else if (grounded) {
      hips.position.y = Math.min(.94, Math.max(.115, hips.position.y));
    }
    translations.push(hips.position.clone());
  }
  for (const { b, local } of rows) b.quaternion.copy(local);
  hips.position.copy(base);
  console.log(name, path, count, 'frames, travel', end.sub(begin).multiplyScalar(ratio).toArray().map(v => v.toFixed(2)).join('/'));
  return [...rows.map(r => [r.b, 'rotation', r.frames]), [hips, 'translation', translations]];
}

// Split at the worst interpolation error. Normalize and quantize after thinning.
function thin(values, rotation) {
  const indices = [0], trial = values[0].clone();
  function segment(i, j) {
    let worst = rotation ? .010 : .0018, at = -1;
    for (let k = i + 1; k < j; k++) {
      const t = (k - i) / (j - i);
      const err = rotation ? trial.slerpQuaternions(values[i], values[j], t).angleTo(values[k])
        : trial.lerpVectors(values[i], values[j], t).distanceTo(values[k]);
      if (err > worst) { worst = err; at = k; }
    }
    if (at < 0) indices.push(j);
    else { segment(i, at); segment(at, j); }
  }
  segment(0, values.length - 1);
  return indices;
}
function chunk(bytes, type) {
  const buf = Buffer.alloc(8 + Math.ceil(bytes.length / 4) * 4, type === 'JSON' ? 32 : 0);
  buf.writeUInt32LE(buf.length - 8); buf.write(type, 4); bytes.copy(buf, 8);
  return buf;
}
for (const [pack, map] of Object.entries(clips)) {
  const doc = {
    asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: bones.map((_, i) => i) }],
    nodes: bones.map(({ b }) => ({ name: b.name })), animations: [], accessors: [], bufferViews: [], buffers: []
  };
  const pieces = [];
  let byteLength = 0;
  function accessor(data, type, extra = {}) {
    const buf = Buffer.from(data.buffer);
    const bufferView = doc.bufferViews.push({ buffer: 0, byteOffset: byteLength, byteLength: buf.length }) - 1;
    pieces.push(buf); byteLength += buf.length;
    return doc.accessors.push({ bufferView, componentType: 5126, count: data.length / ({ VEC3: 3, VEC4: 4, SCALAR: 1 })[type], type, ...extra }) - 1;
  }
  for (const [name, file] of Object.entries(map)) {
    const folder = ['dances', 'surprises'].includes(pack) ? 'dancing/' : 'special event/';
    const tracks = bake(name, file.includes('/') ? file : folder + file);
    const animation = { name, samplers: [], channels: [] };
    doc.animations.push(animation);
    for (const [bone, path, values] of tracks) {
      const rot = path === 'rotation', keep = thin(values, rot);
      const times = new Float32Array(keep.map(i => i / fps));
      const input = accessor(times, 'SCALAR', { min: [0], max: [times.at(-1)] });
      const arr = keep.flatMap(i => values[i].toArray());
      if (!arr.every(Number.isFinite)) throw new Error(name + ' non-finite');
      const data = rot ? new Int16Array(arr.map(x => Math.round(32767 * x))) : new Float32Array(arr);
      const output = accessor(data, rot ? 'VEC4' : 'VEC3', rot ? { componentType: 5122, normalized: true } : {});
      const sampler = animation.samplers.push({ input, output, interpolation: 'LINEAR' }) - 1;
      animation.channels.push({ sampler, target: { node: bones.findIndex(r => r.b === bone), path } });
    }
  }
  doc.buffers = [{ byteLength }];
  const chunks = Buffer.concat([chunk(Buffer.from(JSON.stringify(doc)), 'JSON'), chunk(Buffer.concat(pieces), 'BIN\0')]);
  const header = Buffer.alloc(12); header.write('glTF'); header.writeUInt32LE(2, 4); header.writeUInt32LE(chunks.length + 12, 8);
  fs.writeFileSync(output + 'anims-' + pack + '.glb', Buffer.concat([header, chunks]));
}
