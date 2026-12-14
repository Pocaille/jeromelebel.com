import type { AudioBeatMetrics } from '../hooks/useBestOfAudio';
import { pickVaried } from './mathSprings';
import type { Motion } from './clipLibrary';

// Cycles and phase offsets estimated from the source hip minima and foot strikes.
// Derive native BPM from the actual loop duration, keeping fractional beat phase.
const loops = {
  Bass_Beats: [10, 0], shuffle: [16, .4], hiphop: [12, 0], pop: [8, .1],
  groove: [32, .2], swing: [32, 0], gangnam: [27, .5], macarena: [16, .2],
  silly: [12, .2], twerk: [26, .4],
} as const;
type Loop = keyof typeof loops;
export type Dance = Loop | 'march' | 'disco' | 'two-step' | 'chill-nod' | 'sway' | 'mixer' | 'build';
const peak: Loop[] = ['shuffle', 'pop', 'Bass_Beats', 'hiphop'];
const club: Loop[] = [...peak, 'groove', 'swing'];
const calm: Dance[] = ['two-step', 'chill-nod', 'sway', 'mixer'];
const rare: Dance[] = ['march', 'disco', 'macarena', 'gangnam', 'silly'];
const seconds: Record<Loop, number> = {
  Bass_Beats: 5, shuffle: 7.5, hiphop: 5.2, pop: 101 / 30, groove: 488 / 30, swing: 20.9,
  gangnam: 371 / 30, macarena: 247 / 30, silly: 163 / 30, twerk: 15.2,
};

export class MusicDirector {
  dance: Dance = 'chill-nod';
  private start = 0;
  private last = -10;
  private lastDrop = false;
  private pending = false;
  private coolDown = 0;
  private rate = 1;
  private breakStart = -1;
  breakBeats = 0;
  accent = 0;

  sample(a: AudioBeatMetrics, now: number, unlocked: boolean): Motion | undefined {
    const beat = a.barIndex * 4 + a.beatInBar - 1 + a.beatPhase;
    const barEdge = Math.floor(beat / 4) !== Math.floor(this.last / 4);
    const jump = beat < this.last - .1 || beat - this.last > 1.5;
    const hit = a.activeCue === 'drop' || a.activeCue === 'climax' || a.drop > .4;
    // An authored return (including Ambien Paradise on beat three) overrides
    // the ~150 ms release tail of the break envelope on that exact frame.
    const authored = a.cueImpulse > .55 && (hit || a.activeCue === 'groove');
    const build = a.activeCue === 'buildup' || (a.buildup ?? 0) > .02;
    const quiet = !authored && (a.activeCue === 'break' || a.activeCue === 'outro' || a.activeCue === 'intro' || a.breakAmt > .45);
    if (quiet && !build) {
      if (this.breakStart < 0 || jump) this.breakStart = beat;
      this.breakBeats = Math.max(0, beat - this.breakStart);
      this.dance = 'chill-nod';
      this.pending = false;
    } else if (build) {
      this.breakBeats = 0;
      this.dance = 'build';
      this.pending = false;
    } else {
      const leaving = this.breakStart >= 0 || this.dance === 'build';
      this.breakStart = -1;
      this.breakBeats = 0;
      if (hit && !this.lastDrop) this.pending = true;
      const drop = this.pending && (authored || barEdge || a.downbeat > .55);
      if (jump || drop || leaving || (barEdge && beat - this.start > 3 && (a.barIndex % 8 === 0 || beat - this.start >= 31.9))) {
        const roll = Math.random();
        if (drop) this.pending = false;
        if (a.cueMoveHint && Object.hasOwn(loops, a.cueMoveHint)) this.dance = a.cueMoveHint as Loop;
        else if (drop) this.dance = pickVaried<Dance>(peak, this.dance);
        else if (roll < .05 && now > this.coolDown) {
          this.dance = unlocked && roll < .002 ? 'twerk' : pickVaried(rare, this.dance);
          this.coolDown = now + 130;
        } else if (roll < .25 || a.groove < .22) this.dance = pickVaried(calm, this.dance);
        else this.dance = pickVaried<Dance>(club, this.dance);
        this.start = authored ? Math.round(beat) : Math.floor(beat);
        this.accent = Math.floor(Math.random() * 4);
        if (this.dance in loops) {
          const name = this.dance as Loop;
          const bpm = loops[name][0] * 60 / seconds[name];
          this.rate = a.bpm / bpm > 1.48 ? .5 : a.bpm / bpm < .72 ? 2 : 1;
        }
      }
    }
    this.last = beat;
    this.lastDrop = hit;
    if (!(this.dance in loops)) return;
    const name = this.dance as Loop;
    const [length, offset] = loops[name];
    return { name, phase: ((beat - this.start) * this.rate) / length + offset / seconds[name] };
  }
}
