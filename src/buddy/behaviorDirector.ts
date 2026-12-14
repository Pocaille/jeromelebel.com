import type { MainViewId } from '../data/content';
import { canStandHere, getConsoleShellWorldRect, scanSectionPlatforms, type ViewportProjection } from './domPlatforms';
import { pickVaried } from './mathSprings';

const key = 'jl_buddy_v2';
export const random = (low: number, high: number) => low + (high - low) * Math.random();
type Memory = { profile: boolean; visits: number; interactions: number; spots: string[] };
function load(): Memory {
  try {
    const r = JSON.parse(localStorage.getItem(key) || 'null');
    if (typeof r?.profile === 'boolean' && Number.isFinite(r.visits) &&
      Number.isFinite(r.interactions) && Array.isArray(r.spots)) return r;
  } catch { /* Private browsing. */ }
  return { profile: false, visits: 0, interactions: 0, spots: [] };
}
export type Peek = {
  id: string;
  ledge: string;
  x: number;
  y: number;
  direction: number;
  duration: number;
  wave: boolean;
  sideEdge?: boolean;
};
export class BehaviorDirector {
  readonly memory = load();
  wait = random(2.0, 3.6);
  private lastSpot = '';
  private lastClick = -100;
  private count = 0;
  private lastDanceClick = -100;
  private danceCount = 0;
  get unlocked() { return this.memory.interactions >= 5 || this.memory.visits >= 3; }

  private save() {
    try { localStorage.setItem(key, JSON.stringify(this.memory)); } catch { /* Session only. */ }
  }
  visit(route: MainViewId, first = false) {
    if (first) this.memory.visits++;
    if (route === 'profil') this.memory.profile = true;
    this.wait = this.memory.profile ? random(.65, 1.5) : random(1.8, 3.4);
    this.save();
  }
  tap(now: number, playing: boolean) {
    this.memory.interactions++;
    this.save();
    if (playing) {
      this.danceCount = now - this.lastDanceClick > 6 ? 1 : this.danceCount % 4 + 1;
      this.lastDanceClick = now;
      return this.danceCount;
    }
    // A knockdown waits for the fourth click even after the visitor pauses.
    this.count = now - this.lastClick > 15 && this.count !== 3 ? 1 : this.count % 4 + 1;
    this.lastClick = now;
    return this.count;
  }
  resetClicks() { this.count = 0; this.danceCount = 0; }
  peek(route: MainViewId, p: ViewportProjection): Peek | null {
    const shell = getConsoleShellWorldRect(p);
    const spots: Peek[] = [];
    for (const edge of scanSectionPlatforms(p)) {
      if (edge.kind === 'home-floor') continue;
      const width = edge.rightCornerX - edge.leftCornerX;
      for (const side of [-1, 1]) {
        const x = (side < 0 ? edge.leftCornerX : edge.rightCornerX) - side * Math.min(.48, width * .24);
        const id = route + '|' + edge.id + '|' + side;
        if (this.memory.spots.includes(id)) continue;
        if (edge.surfaceY + .72 > shell.top || edge.surfaceY < shell.bottom) continue;
        if (!canStandHere(p, x, edge.surfaceY, .72)) continue;
        spots.push({ id, ledge: edge.id, x, y: edge.surfaceY, direction: side, duration: random(3.2, 5.8), wave: Math.random() < .62 });
      }
    }
    if (!spots.length) {
      // Fallback to outer vertical frame borders (e.g. Home video or compact pages)
      const usableH = Math.max(0.8, shell.top - shell.bottom - 1.3);
      for (const side of [-1, 1] as const) {
        const edgeX = side < 0 ? shell.left : shell.right;
        for (const frac of [0.18, 0.48, 0.78]) {
          const y = shell.bottom + 0.08 + usableH * frac;
          const id = `${route}|edge|${side}|${Math.round(frac * 10)}`;
          if (this.memory.spots.includes(id)) continue;
          spots.push({
            id,
            ledge: 'shell-edge',
            x: edgeX,
            y,
            direction: side,
            duration: random(3.2, 5.5),
            wave: true,
            sideEdge: true,
          });
        }
      }
    }
    const candidate = pickVaried(spots.filter(s => s.id !== this.lastSpot), null);
    this.wait = candidate ? random(14, 24) : random(4, 7);
    if (!candidate) return null;
    this.lastSpot = candidate.id;
    this.memory.spots.push(candidate.id);
    this.save();
    return candidate;
  }
}
