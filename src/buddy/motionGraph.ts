import { AnimationAction, LoopOnce, Quaternion, Vector3 } from 'three';
import { ClipLibrary, type Motion } from './clipLibrary';
import type { JeromeRig } from './rigSolver';
import { clamp } from './mathSprings';

/** One mixer, with interruptible crossfades. The clock can follow distance,
 * an audio beat, or a one-shot gesture without warping other actions. */
export class MotionGraph {
  readonly library = new ClipLibrary();
  private active: AnimationAction | null = null;
  private outgoing: AnimationAction | null = null;
  private blend = 0;
  private weight = 0;
  private elapsed = 0;
  private readonly snapshot: { q: Quaternion; bone: Quaternion; seam: Quaternion }[];
  private hip = new Vector3();
  private held = false;
  private seamTime = 0;
  private seamHip = new Vector3();

  constructor(private rig: JeromeRig) {
    this.snapshot = Array.from(rig.bones.values(), c => ({ q: c.bindLocalQuat.clone(), bone: c.bone.quaternion, seam: new Quaternion() }));
    this.hip.copy(rig.hipsRef.position);
    this.library.preload('core');
  }

  step(motion: Motion | undefined, dt: number) {
    const mixer = this.rig.mixer;
    if (!mixer) return 0;
    const clip = motion && motion.name !== 'Bass_Beats' ? this.library.get(motion.name) : undefined;
    const next = motion?.name === 'Bass_Beats' ? this.rig.bassBeatsAction : clip ? mixer.clipAction(clip) : null;
    const target = next ? motion?.weight ?? 1 : 0;
    this.weight += clamp(target - this.weight, -dt / .22, dt / .22);
    if (this.held) {
      // The IK pass modifies bone transforms after the mixer. Restore them
      // even if a held pose has identical values on consecutive samples.
      for (const s of this.snapshot) s.bone.copy(s.q);
      this.rig.hipsRef.position.copy(this.hip);
    }
    if (next && next !== this.active) {
      this.outgoing?.stop();
      this.outgoing = this.active;
      this.active = next;
      this.elapsed = this.seamTime = 0;
      this.blend = this.outgoing ? 0 : 1;
      next.reset().setLoop(LoopOnce, 1).play();
      next.clampWhenFinished = true;
      next.paused = true;
    }
    if (this.active && this.weight > 0) {
      const a = this.active;
      const duration = a.getClip().duration;
      this.elapsed += dt;
      const phase = next && motion?.phase !== undefined ? motion.phase : this.elapsed / duration;
      // Hold the last sampled pose while fading to IK. Blend across non-cyclic
      // source boundaries without changing the beat clock or mutating the clips.
      const time = duration * (motion?.once ? clamp(phase, 0, .99999) : phase - Math.floor(phase));
      if (next && !motion?.once && a.time - time > duration * .5 && this.held) {
        this.seamTime = .13;
        for (const s of this.snapshot) s.seam.copy(s.q);
        this.seamHip.copy(this.hip);
      }
      if (next) a.time = time;
      this.blend = Math.min(1, this.blend + dt / .26);
      a.setEffectiveWeight(this.blend);
      if (this.outgoing) {
        this.outgoing.setEffectiveWeight(1 - this.blend);
        if (this.blend >= 1) {
          this.outgoing.stop();
          this.outgoing = null;
        }
      }
      mixer.update(0);
      if (this.seamTime > 0) {
        this.seamTime = Math.max(0, this.seamTime - dt);
        const hold = this.seamTime / .13;
        for (const s of this.snapshot) s.bone.slerp(s.seam, hold);
        this.rig.hipsRef.position.lerp(this.seamHip, hold);
      }
      this.held = true;
      for (const s of this.snapshot) s.q.copy(s.bone);
      this.hip.copy(this.rig.hipsRef.position);
    } else {
      this.active?.stop();
      this.outgoing?.stop();
      this.active = this.outgoing = null;
      this.held = false;
    }
    return this.weight;
  }

  dispose() {
    this.library.dispose();
    this.rig.mixer?.stopAllAction();
    this.rig.mixer?.uncacheRoot(this.rig.modelRoot);
  }
}
