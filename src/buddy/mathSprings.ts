import * as THREE from 'three';

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

/**
 * Second-order critically-damped / under-damped spring solver for organic weight,
 * knee compression rebounds, head tracking, and inertia.
 */
export class SpringScalar {
  value: number;
  velocity = 0;

  constructor(initial = 0) {
    this.value = initial;
  }

  reset(value: number, velocity = 0): void {
    this.value = value;
    this.velocity = velocity;
  }

  step(target: number, dt: number, freqHz = 7.5, dampingRatio = 0.82): number {
    const totalDt = Math.min(0.05, Math.max(0.0005, dt));
    const safeHz = clamp(freqHz, 0.5, 14);
    const omega = 2 * Math.PI * safeHz;
    const w2 = omega * omega;
    const c = 2 * clamp(dampingRatio, 0.2, 1.5) * omega;
    const steps = Math.max(1, Math.ceil(totalDt / 0.004));
    const h = totalDt / steps;
    for (let i = 0; i < steps; i++) {
      const force = (target - this.value) * w2 - c * this.velocity;
      this.velocity += force * h;
      this.value += this.velocity * h;
    }
    if (!Number.isFinite(this.value) || !Number.isFinite(this.velocity)) {
      this.value = target;
      this.velocity = 0;
    }
    return this.value;
  }
}

export class SpringVec3 {
  readonly value: THREE.Vector3;
  readonly velocity = new THREE.Vector3();

  constructor(x = 0, y = 0, z = 0) {
    this.value = new THREE.Vector3(x, y, z);
  }

  reset(v: THREE.Vector3, vx = 0, vy = 0, vz = 0): void {
    this.value.copy(v);
    this.velocity.set(vx, vy, vz);
  }

  step(target: THREE.Vector3, dt: number, freqHz = 8.0, dampingRatio = 0.85): THREE.Vector3 {
    const totalDt = Math.min(0.05, Math.max(0.0005, dt));
    const safeHz = clamp(freqHz, 0.5, 14);
    const omega = 2 * Math.PI * safeHz;
    const w2 = omega * omega;
    const c = 2 * clamp(dampingRatio, 0.2, 1.5) * omega;
    const steps = Math.max(1, Math.ceil(totalDt / 0.004));
    const h = totalDt / steps;

    for (let i = 0; i < steps; i++) {
      const ax = (target.x - this.value.x) * w2 - c * this.velocity.x;
      const ay = (target.y - this.value.y) * w2 - c * this.velocity.y;
      const az = (target.z - this.value.z) * w2 - c * this.velocity.z;

      this.velocity.x += ax * h;
      this.velocity.y += ay * h;
      this.velocity.z += az * h;

      this.value.x += this.velocity.x * h;
      this.value.y += this.velocity.y * h;
      this.value.z += this.velocity.z * h;
    }

    if (!Number.isFinite(this.value.x) || !Number.isFinite(this.value.y) || !Number.isFinite(this.value.z)) {
      this.value.copy(target);
      this.velocity.set(0, 0, 0);
    }

    return this.value;
  }
}

/**
 * Driven 2D pendulum for realistic collar-drag dangling and lasso/rope swings.
 */
export class Pendulum2D {
  angle = 0;
  angularVel = 0;
  roll = 0;
  rollVel = 0;

  reset(): void {
    this.angle = 0;
    this.angularVel = 0;
    this.roll = 0;
    this.rollVel = 0;
  }

  step(accelX: number, accelY: number, dt: number, lengthMeters = 0.95): void {
    const clampedDt = Math.min(0.04, Math.max(0.0005, dt));
    const g = 9.81;
    // Cap inertial drive so throws swing dynamically without exploding
    const driveX = clamp(accelX, -28, 28);
    const driveY = clamp(accelY, -24, 24);
    const effectiveG = Math.max(2.5, g + driveY * 0.45);
    const alpha = -(effectiveG / lengthMeters) * Math.sin(this.angle) - (driveX / lengthMeters) * 0.55 - 2.6 * this.angularVel;
    this.angularVel = clamp(this.angularVel + alpha * clampedDt, -14, 14);
    this.angle = clamp(this.angle + this.angularVel * clampedDt, -1.15, 1.15);

    const rollTarget = clamp(-this.angularVel * 0.14, -0.5, 0.5);
    this.rollVel += ((rollTarget - this.roll) * 45 - 6.5 * this.rollVel) * clampedDt;
    this.roll += this.rollVel * clampedDt;
  }
}

/** Pick an option avoiding recent repeats so idle and dance behaviors stay fresh. */
export function pickVaried<T>(items: readonly T[], lastPicked: T | null): T {
  if (items.length <= 1) return items[0];
  const candidates = lastPicked === null ? items : items.filter((item) => item !== lastPicked);
  const pool = candidates.length > 0 ? candidates : items;
  return pool[Math.floor(Math.random() * pool.length)];
}
