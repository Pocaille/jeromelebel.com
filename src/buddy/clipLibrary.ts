import { AnimationClip } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const packs = {
  core: ['idle', 'relax', 'look', 'wave', 'walk', 'scan'],
  sneak: ['sneak', 'cover', 'swagger', 'crouch', 'press'],
  climb: ['ladder', 'descend', 'hang', 'shimmy', 'fall', 'roll', 'slip'],
  reactions: ['dodge', 'shoved', 'down', 'recover', 'duck'],
  dances: ['shuffle', 'hiphop', 'pop', 'groove', 'swing'],
  surprises: ['macarena', 'gangnam', 'silly', 'twerk'],
} as const;
type Pack = keyof typeof packs;
export type Move = typeof packs[Pack][number] | 'Bass_Beats';
export interface Motion {
  name: Move;
  /** Absolute normalized clip time. Undefined uses the local motion clock. */
  phase?: number;
  weight?: number;
  once?: boolean;
  contacts?: boolean;
}

export class ClipLibrary {
  private loader = new GLTFLoader();
  private abort = new AbortController();
  private requested = new Set<Pack>();
  private clips = new Map<string, AnimationClip>();

  preload(pack: Pack) {
    if (this.requested.has(pack) || this.abort.signal.aborted) return;
    this.requested.add(pack);
    const { signal } = this.abort;
    fetch('/assets/models/anims-' + pack + '.glb', { signal })
      .then(res => {
        if (!res.ok) throw new Error(String(res.status));
        return res.arrayBuffer();
      })
      .then(buffer => this.loader.parseAsync(buffer, ''))
      .then(({ animations }) => {
        if (!signal.aborted) for (const clip of animations) this.clips.set(clip.name, clip);
      })
      .catch(() => {
        // Keep the procedural pose on slow or offline connections.
        if (!signal.aborted) console.warn('Could not load avatar motion pack', pack);
      });
  }

  get(name: Move) {
    if (!this.clips.has(name)) {
      const pack = (Object.keys(packs) as Pack[]).find(k => (packs[k] as readonly string[]).includes(name));
      if (pack) this.preload(pack);
    }
    return this.clips.get(name);
  }

  dispose() {
    this.abort.abort();
    this.clips.clear();
  }
}
