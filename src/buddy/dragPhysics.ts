import { Vector3 } from 'three';
import { clamp, Pendulum2D } from './mathSprings';
import { getConsoleShellWorldRect, getProfilHomePlatform, scanSectionPlatforms, pxToWorldX, pxToWorldY, type ViewportProjection, type DomPlatform } from './domPlatforms';
import type { PoseTargets } from './rigSolver';

export class DragPhysics {
  private pointer = new Vector3();
  private grabOffset = new Vector3();
  private velocity = new Vector3();
  private target = new Vector3();
  private pendulum = new Pendulum2D();
  private hanging = 0;
  private caught = false;
  private ground = 0;
  private ledge?: DomPlatform;
  state: 'held' | 'falling' | null = null;

  move(x: number, y: number, p: ViewportProjection) {
    this.pointer.set(pxToWorldX(x, p), pxToWorldY(y, p), 0);
  }
  grab(root: Vector3, x: number, y: number, p: ViewportProjection) {
    this.state = 'held';
    this.move(x, y, p);
    this.grabOffset.copy(root).sub(this.pointer);
    this.velocity.set(0, 0, 0);
    this.ground = root.y;
    this.pendulum.reset();
    this.caught = false;
    this.hanging = 0;
  }
  release() { if (this.state === 'held') this.state = 'falling'; }
  step(pose: PoseTargets, p: ViewportProjection, dt: number) {
    const shell = getConsoleShellWorldRect(p);
    const pos = pose.rootPos, v = this.velocity;
    const lastY = pos.y;
    if (this.state === 'held') {
      this.target.copy(this.pointer).add(this.grabOffset);
      const ax = clamp((this.target.x - pos.x) * 108 - v.x * 15, -65, 65);
      const ay = clamp((this.target.y - pos.y) * 108 - v.y * 15, -65, 65);
      v.x = clamp(v.x + ax * dt, -7, 7);
      v.y = clamp(v.y + ay * dt, -6, 6);
      this.pendulum.step(ax, ay, dt);
    } else {
      v.y -= 16 * dt;
      this.pendulum.step(0, 0, dt);
    }
    pos.addScaledVector(v, dt);
    pos.x = clamp(pos.x, shell.left + .34, shell.right - .34);
    pos.y = clamp(pos.y, shell.bottom - .15, shell.top - 1.65);
    pos.z = 0;
    const tilt = this.pendulum.angle * .55;
    pose.hangRoll = tilt;
    pose.hangPitch = .13;
    for (const side of [-1, 1]) {
      const arm = side > 0 ? pose.leftHandPos : pose.rightHandPos;
      const foot = side > 0 ? pose.leftFootPos : pose.rightFootPos;
      const bracing = this.state === 'held' && Math.abs(pos.y - this.ground) < .2;
      foot.set(pos.x + side * .18 - tilt * .38, bracing ? this.ground : pos.y + .13 + side * tilt * .1, .06);
      arm.set(pos.x + side * .41 - tilt, .99 + pos.y + side * tilt * .2, .27);
    }
    if (this.state !== 'falling') return;
    const platforms = scanSectionPlatforms(p);
    const home = getProfilHomePlatform(p);
    if (home) platforms.push(home);
    const ledge = platforms.find(a => a.kind === 'card-corner' && Math.abs(a.surfaceY - pos.y - 1.53) < .17 &&
      Math.abs(a.centerX - pos.x) < .45 && v.y < 0);
    if (!this.caught && ledge) {
      this.caught = true;
      this.ledge = ledge;
      this.hanging = .42;
    }
    if (this.hanging > 0 && this.ledge) {
      v.set(0, 0, 0);
      pos.y = this.ledge.surfaceY - 1.53;
      pose.leftHandPos.set(this.ledge.centerX, this.ledge.surfaceY, .04);
      this.hanging -= dt;
      return;
    }
    const ground = platforms.filter(a => a.kind === 'console-floor' || (a.surfaceY <= lastY + .02 &&
      pos.x >= a.minX && pos.x <= a.maxX)).sort((a, b) => b.surfaceY - a.surfaceY)[0];
    if (ground && pos.y <= ground.surfaceY && v.y <= 0) {
      pos.y = ground.surfaceY;
      this.state = null;
      return { ground, hard: v.y < -4.2 };
    }
  }
}
