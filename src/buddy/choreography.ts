import * as THREE from 'three';
import type { MainViewId } from '../data/content';
import type { AudioBeatMetrics } from '../hooks/useBestOfAudio';
import {
  clamp,
  clamp01,
  lerp,
  Pendulum2D,
  pickVaried,
  smoothstep,
  SpringScalar,
  SpringVec3,
} from './mathSprings';
import {
  applyFullBodyPose,
  resetSpringsToPose,
  type JeromeRig,
  type PoseTargets,
} from './rigSolver';
import type { BuddyPropsRig } from './propsBuilder';
import {
  CornerDepthOccluder,
  getConsoleShellWorldRect,
  getProfilHomePlatform,
  pxToWorldX,
  pxToWorldY,
  scanSectionPlatforms,
  worldToPxX,
  worldToPxY,
  type DomPlatform,
  type ViewportProjection,
} from './domPlatforms';

export type BuddyMode =
  | 'BORED_IDLE'
  | 'DANCE'
  | 'FOLLOW_WAIT'
  | 'TRAVERSE'
  | 'EXIT_CORNER'
  | 'GRABBED'
  | 'FREEFALL'
  | 'SLEEPING';

export type IdleAct =
  | 'pocket-search'
  | 'look-around'
  | 'toe-kick'
  | 'neck-scratch'
  | 'chair-sit';

export type DanceMove =
  | 'techno-viking'
  | 'napoleon-groove'
  | 'napoleon-climax'
  | 'bass-beats'
  | 'rave-step'
  | 'lasso-rave'
  | 'chair-step';

export type TraverseStyle = 'ladder' | 'lasso' | 'ledge-climb' | 'corner-peek';

export interface BuddySnapshot {
  visible: boolean;
  mode: BuddyMode;
  screenX: number;
  screenY: number;
  widthPx: number;
  heightPx: number;
  isDragging: boolean;
  isSleeping: boolean;
}

const IDLE_POOL: readonly IdleAct[] = [
  'pocket-search',
  'look-around',
  'toe-kick',
  'neck-scratch',
  'chair-sit',
];

const DANCE_POOL: readonly DanceMove[] = [
  'techno-viking',
  'napoleon-groove',
  'bass-beats',
  'rave-step',
  'napoleon-climax',
  'lasso-rave',
  'chair-step',
];

const TRAVERSE_POOL: readonly TraverseStyle[] = [
  'ladder',
  'lasso',
  'ledge-climb',
  'corner-peek',
];

const _tmpV1 = new THREE.Vector3();
const _tmpV2 = new THREE.Vector3();
const _tmpFootL = new THREE.Vector3();
const _tmpFootR = new THREE.Vector3();
const _tmpHandL = new THREE.Vector3();
const _tmpHandR = new THREE.Vector3();
const _tmpLook = new THREE.Vector3();

function localToWorld(
  origin: THREE.Vector3,
  yaw: number,
  lx: number,
  ly: number,
  lz: number,
  out: THREE.Vector3
): THREE.Vector3 {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return out.set(
    origin.x + lx * c + lz * s,
    origin.y + ly,
    origin.z - lx * s + lz * c
  );
}

export class JeromeChoreographer {
  mode: BuddyMode = 'BORED_IDLE';
  idleAct: IdleAct = 'pocket-search';
  danceMove: DanceMove = 'techno-viking';
  traverseStyle: TraverseStyle = 'ladder';

  private lastIdleAct: IdleAct | null = null;
  private lastDanceMove: DanceMove | null = null;
  private lastTraverse: TraverseStyle | null = null;

  private route: MainViewId = 'profil';
  private prevMusicPlaying = false;
  private timeInState = 0;
  private idleActTimer = 0;
  private idleActDuration = 4.8;
  private followDelay = 2.1;
  private lastBarSwitched = -1;
  private danceBarSpan = 4;
  private hiddenSleep = false;

  // World-space kinematics (m)
  readonly rootSpring = new SpringVec3(0, 0, 0);
  readonly rootPos = new THREE.Vector3(0, 0, 0);
  readonly velocity = new THREE.Vector3(0, 0, 0);
  readonly yawSpring = new SpringScalar(0);
  readonly dipSpring = new SpringScalar(0);
  readonly collarPendulum = new Pendulum2D();

  // Traverse anchor state
  private currentPlatform: DomPlatform | null = null;
  private targetPlatform: DomPlatform | null = null;
  private traverseStartPos = new THREE.Vector3();
  private traverseEndPos = new THREE.Vector3();
  private traverseDuration = 2.4;
  private cornerExitSide: -1 | 1 = 1;
  private cornerPivotPos = new THREE.Vector3();
  private cornerApproachDone = false;

  // Dragging state in px & smooth delta for pendulum velocity
  private isGrabbed = false;
  private dragOffsetXPx = 0;
  private dragOffsetYPx = 0;
  private prevDragVel = new THREE.Vector2();
  private dragSamples: Array<{ x: number; y: number; t: number }> = [];
  private hitReactionTimer = 0;
  private hitDirX = 1;

  // Optional mouse hover interest
  private pointerWorld = new THREE.Vector3(0, 1.4, 2.0);
  private hasPointerHover = false;

  private bassTimeAcc = 0;

  constructor(
    private readonly rig: JeromeRig,
    private readonly props: BuddyPropsRig,
    private readonly occluder: CornerDepthOccluder
  ) {}

  initializeAtRoute(
    initialRoute: MainViewId,
    proj: ViewportProjection,
    isPlaying: boolean
  ): void {
    this.route = initialRoute;
    this.prevMusicPlaying = isPlaying;
    if (initialRoute === 'profil') {
      this.snapToProfilHome(proj);
      if (isPlaying) {
        this.mode = 'DANCE';
      }
      return;
    }
    if (isPlaying) {
      const target = this.pickBestPlatform(proj);
      const shell = getConsoleShellWorldRect(proj);
      this.currentPlatform = target;
      this.rootPos.set(target.centerX, shell.bottom + 0.04, 0);
      this.rootSpring.reset(this.rootPos);
      resetSpringsToPose(this.rig, this.rootPos);
      this.beginTraverseTo(target, proj);
    } else {
      const shell = getConsoleShellWorldRect(proj);
      this.rootPos.set(shell.right - 0.5, shell.bottom + 0.06, 0);
      this.rootSpring.reset(this.rootPos);
      resetSpringsToPose(this.rig, this.rootPos);
      this.mode = 'BORED_IDLE';
    }
  }

  setRoute(nextRoute: MainViewId, proj: ViewportProjection, isPlaying: boolean): void {
    if (nextRoute === this.route) return;
    this.route = nextRoute;

    if (this.hiddenSleep) {
      this.mode = 'SLEEPING';
      return;
    }

    if (this.mode === 'GRABBED' || this.mode === 'FREEFALL') {
      return;
    }

    if (!isPlaying) {
      // Without music, Jérôme stays strictly on /profil
      if (nextRoute === 'profil') {
        this.snapToProfilHome(proj);
      } else {
        this.props.chair.setState(false, 0, this.rootPos, 0);
        this.props.ladder.setPlacement(false, this.rootPos, this.rootPos, 0);
        this.props.lasso.hide();
      }
      return;
    }

    // Music is playing and user changed tab -> wait 1.8–2.8s then climb onto new section!
    if (nextRoute === 'profil') {
      const home = getProfilHomePlatform(proj);
      if (home) {
        this.beginTraverseTo(home, proj);
        return;
      }
    }
    this.mode = 'FOLLOW_WAIT';
    this.timeInState = 0;
    this.followDelay = 1.6 + Math.random() * 0.8;
    this.props.chair.setState(false, 0, this.rootPos, 0);
    this.props.ladder.setPlacement(false, this.rootPos, this.rootPos, 0);
    this.props.lasso.hide();
  }

  setPointerLookPx(pxX: number, pxY: number, proj: ViewportProjection): void {
    this.hasPointerHover = true;
    this.pointerWorld.set(pxToWorldX(pxX, proj), pxToWorldY(pxY, proj), 1.4);
  }

  snapToProfilHome(proj: ViewportProjection): void {
    const home = getProfilHomePlatform(proj);
    if (home) {
      this.currentPlatform = home;
      this.rootPos.set(home.centerX, home.surfaceY, 0);
      this.rootSpring.reset(this.rootPos);
      this.yawSpring.reset(0.12);
    } else {
      const shell = getConsoleShellWorldRect(proj);
      this.rootPos.set(shell.left + 0.85, shell.bottom + 0.05, 0);
      this.rootSpring.reset(this.rootPos);
      this.yawSpring.reset(0.12);
    }
    this.mode = 'BORED_IDLE';
    this.timeInState = 0;
    this.idleActTimer = 0;
    this.idleAct = pickVaried(IDLE_POOL, this.lastIdleAct);
    this.lastIdleAct = this.idleAct;
    resetSpringsToPose(this.rig, this.rootPos);
    this.occluder.update(false, proj);
  }

  sendToSleepBehindCorner(proj: ViewportProjection): void {
    this.hiddenSleep = true;
    const shell = getConsoleShellWorldRect(proj);
    this.cornerExitSide = this.rootPos.x >= (shell.left + shell.right) * 0.5 ? 1 : -1;
    const cornerX = this.cornerExitSide > 0 ? shell.right - 0.1 : shell.left + 0.1;
    this.cornerPivotPos.set(cornerX, this.rootPos.y, 0);
    this.cornerApproachDone = false;
    this.mode = 'EXIT_CORNER';
    this.timeInState = 0;
  }

  wakeFromSleep(proj: ViewportProjection): void {
    this.hiddenSleep = false;
    if (this.route === 'profil') {
      this.snapToProfilHome(proj);
    } else {
      this.mode = 'FOLLOW_WAIT';
      this.followDelay = 0.6;
      this.timeInState = 0;
    }
  }

  onPointerGrabStart(pxX: number, pxY: number, proj: ViewportProjection): void {
    this.isGrabbed = true;
    const currPxX = worldToPxX(this.rootPos.x, proj);
    const currPxY = worldToPxY(this.rootPos.y, proj);
    this.dragOffsetXPx = pxX - currPxX;
    this.dragOffsetYPx = pxY - currPxY;
    this.dragSamples = [{ x: pxX, y: pxY, t: performance.now() }];
    this.prevDragVel.set(0, 0);
    this.collarPendulum.reset();
    this.velocity.set(0, 0, 0);
    this.props.chair.setState(false, 0, this.rootPos, 0);
    this.props.ladder.setPlacement(false, this.rootPos, this.rootPos, 0);
    this.props.lasso.hide();
    this.mode = 'GRABBED';
    this.timeInState = 0;
  }

  onPointerDragMove(pxX: number, pxY: number, proj: ViewportProjection): void {
    if (!this.isGrabbed) return;
    const now = performance.now();
    this.dragSamples.push({ x: pxX, y: pxY, t: now });
    while (this.dragSamples.length > 6) {
      this.dragSamples.shift();
    }
    const nextWorldX = clamp(
      pxToWorldX(pxX - this.dragOffsetXPx, proj),
      -proj.worldWidth * 0.46,
      proj.worldWidth * 0.46
    );
    const nextWorldY = clamp(
      pxToWorldY(pxY - this.dragOffsetYPx, proj),
      -proj.worldHeight * 0.48,
      proj.worldHeight * 0.42
    );
    this.rootPos.set(nextWorldX, nextWorldY, 0);
    this.rootSpring.reset(this.rootPos);
  }

  onPointerRelease(proj: ViewportProjection): void {
    if (!this.isGrabbed) return;
    this.isGrabbed = false;

    let vxPx = 0;
    let vyPx = 0;
    if (this.dragSamples.length >= 2) {
      const oldest = this.dragSamples[0];
      const newest = this.dragSamples[this.dragSamples.length - 1];
      const dtSec = Math.max(0.016, (newest.t - oldest.t) / 1000);
      vxPx = clamp((newest.x - oldest.x) / dtSec, -2200, 2200);
      vyPx = clamp((newest.y - oldest.y) / dtSec, -2200, 2200);
    }
    // Convert px/s to world m/s (+Y is up in world space, -Y in px)
    this.velocity.set(vxPx / proj.pxPerMeter, -vyPx / proj.pxPerMeter, 0);
    this.mode = 'FREEFALL';
    this.timeInState = 0;
  }

  nudgeByKeyboard(dxPx: number, dyPx: number, proj: ViewportProjection): void {
    this.rootPos.x = clamp(
      this.rootPos.x + dxPx / proj.pxPerMeter,
      -proj.worldWidth * 0.46,
      proj.worldWidth * 0.46
    );
    this.rootPos.y = clamp(
      this.rootPos.y - dyPx / proj.pxPerMeter,
      -proj.worldHeight * 0.46,
      proj.worldHeight * 0.42
    );
    this.rootSpring.reset(this.rootPos);
  }

  triggerQuickPoke(audioIsPlaying: boolean, onRequestPlayToggle: () => void): void {
    if (this.mode === 'SLEEPING') return;
    if (!audioIsPlaying && this.route === 'profil') {
      onRequestPlayToggle();
      return;
    }
    if (audioIsPlaying) {
      this.hitReactionTimer = 0.48;
      this.hitDirX = Math.random() > 0.5 ? 1 : -1;
      this.dipSpring.velocity -= 2.8;
      this.danceMove = pickVaried(DANCE_POOL, this.lastDanceMove);
      this.lastDanceMove = this.danceMove;
    }
  }

  private pickBestPlatform(proj: ViewportProjection): DomPlatform {
    if (this.route === 'profil') {
      const home = getProfilHomePlatform(proj);
      if (home) return home;
    }
    const list = scanSectionPlatforms(proj);
    if (this.route === 'musique') {
      const mini = list.find((p) => p.kind === 'mini-player');
      if (mini) return mini;
    }
    const cards = list.filter((p) => p.kind === 'card-corner');
    if (cards.length > 0) {
      const idx = Math.floor(Math.random() * Math.min(3, cards.length));
      return cards[idx];
    }
    return list[0];
  }

  private beginTraverseTo(target: DomPlatform, proj: ViewportProjection): void {
    this.targetPlatform = target;
    this.traverseStartPos.copy(this.rootPos);
    this.traverseEndPos.set(target.centerX, target.surfaceY, 0);

    const shell = getConsoleShellWorldRect(proj);
    const dy = Math.abs(this.traverseEndPos.y - this.traverseStartPos.y);
    const dx = Math.abs(this.traverseEndPos.x - this.traverseStartPos.x);

    // Pick varied, authentic physical traversal based on travel geometry
    if (dy < 0.25 && dx < 0.6) {
      this.traverseStyle = 'ledge-climb';
      this.traverseDuration = 1.05;
    } else {
      this.traverseStyle = pickVaried(TRAVERSE_POOL, this.lastTraverse);
      this.lastTraverse = this.traverseStyle;
      this.traverseDuration =
        this.traverseStyle === 'ladder'
          ? 2.35
          : this.traverseStyle === 'lasso'
            ? 2.15
            : this.traverseStyle === 'corner-peek'
              ? 2.2
              : 1.95;

      if (this.traverseStyle === 'corner-peek') {
        const rightSide = this.traverseEndPos.x >= (shell.left + shell.right) * 0.5;
        this.traverseStartPos.set(
          rightSide ? shell.right + 0.14 : shell.left - 0.14,
          target.surfaceY,
          -0.42
        );
      }
    }

    this.mode = 'TRAVERSE';
    this.timeInState = 0;
  }

  step(
    dtRaw: number,
    nowSec: number,
    audio: AudioBeatMetrics,
    proj: ViewportProjection,
    reducedMotion: boolean,
    modalOpen: boolean,
    snapshotOut: BuddySnapshot
  ): void {
    const dt = Math.min(0.05, Math.max(0.001, dtRaw));
    this.timeInState += dt;
    this.hitReactionTimer = Math.max(0, this.hitReactionTimer - dt);

    const musicPlaying = audio.playing || audio.awake > 0.08;

    // Handle music Play <-> Pause transitions BEFORE gating visibility
    if (musicPlaying !== this.prevMusicPlaying) {
      this.prevMusicPlaying = musicPlaying;
      if (musicPlaying) {
        this.props.chair.setState(false, 0, this.rootPos, 0);
        this.props.ladder.setPlacement(false, this.rootPos, this.rootPos, 0);
        this.props.lasso.hide();
        if (this.mode === 'BORED_IDLE') {
          this.mode = 'DANCE';
          this.timeInState = 0;
          this.danceMove = pickVaried(DANCE_POOL, this.lastDanceMove);
          this.lastDanceMove = this.danceMove;
          this.dipSpring.velocity -= 1.8;
        } else if (this.mode === 'EXIT_CORNER') {
          const target = this.pickBestPlatform(proj);
          this.beginTraverseTo(target, proj);
        }
      } else {
        // Music stopped!
        if (this.route === 'profil') {
          const home = getProfilHomePlatform(proj);
          if (home) {
            this.currentPlatform = home;
            this.beginTraverseTo(home, proj);
          } else {
            this.mode = 'BORED_IDLE';
          }
        } else if (
          this.mode === 'DANCE' ||
          this.mode === 'TRAVERSE' ||
          this.mode === 'FOLLOW_WAIT'
        ) {
          // Wait ~2.5s confused/bored on current perch, then exit around UI corner!
          const shell = getConsoleShellWorldRect(proj);
          this.cornerExitSide =
            this.rootPos.x >= (shell.left + shell.right) * 0.5 ? 1 : -1;
          const cornerX =
            this.cornerExitSide > 0 ? shell.right - 0.08 : shell.left + 0.08;
          this.cornerPivotPos.set(cornerX, this.rootPos.y, 0);
          this.cornerApproachDone = false;
          this.mode = 'EXIT_CORNER';
          this.timeInState = 0;
        }
      }
    }

    // Visibility gating: off /profil without music stay tucked unless currently exiting
    if (this.hiddenSleep) {
      if (this.mode !== 'EXIT_CORNER') {
        this.mode = 'SLEEPING';
        this.rig.root.visible = false;
        this.props.group.visible = false;
        this.occluder.update(false, proj);
        snapshotOut.visible = false;
        snapshotOut.mode = 'SLEEPING';
        snapshotOut.isSleeping = true;
        return;
      }
    } else if (!musicPlaying && this.route !== 'profil' && this.mode !== 'EXIT_CORNER' && this.mode !== 'GRABBED' && this.mode !== 'FREEFALL') {
      this.rig.root.visible = false;
      this.props.group.visible = false;
      this.occluder.update(false, proj);
      snapshotOut.visible = false;
      snapshotOut.mode = 'BORED_IDLE';
      snapshotOut.isSleeping = false;
      return;
    }

    this.rig.root.visible = !modalOpen && this.mode !== 'FOLLOW_WAIT';
    this.props.group.visible = !modalOpen && this.mode !== 'FOLLOW_WAIT';
    if (modalOpen) {
      snapshotOut.visible = false;
      snapshotOut.mode = this.mode;
      snapshotOut.isSleeping = false;
      return;
    }

    // Check cue hints from upcoming user TrackCuePoints or drops
    if (musicPlaying && audio.cueImpulse > 0.88 && this.mode === 'DANCE') {
      if (audio.cueMoveHint && DANCE_POOL.includes(audio.cueMoveHint as DanceMove)) {
        this.danceMove = audio.cueMoveHint as DanceMove;
      } else if (audio.activeCue === 'drop' || audio.drop > 0.45) {
        this.danceMove = Math.random() > 0.45 ? 'napoleon-climax' : 'techno-viking';
      }
    }

    // Track bar transitions to cycle dance moves cleanly every 4 or 8 bars
    if (musicPlaying && audio.barIndex !== this.lastBarSwitched) {
      this.lastBarSwitched = audio.barIndex;
      if (audio.barIndex > 0 && audio.barIndex % this.danceBarSpan === 0 && this.mode === 'DANCE') {
        this.danceMove = pickVaried(DANCE_POOL, this.lastDanceMove);
        this.lastDanceMove = this.danceMove;
        this.danceBarSpan = Math.random() > 0.4 ? 4 : 8;
      }
    }

    // Default pose structure evaluated each frame
    const pose: PoseTargets = {
      rootPos: this.rootPos.clone(),
      facingYaw: this.yawSpring.value,
      pelvisDip: 0,
      pelvisSwayX: 0,
      pelvisShiftZ: 0,
      pelvisPitch: 0,
      pelvisRoll: 0,
      torsoPitch: 0,
      torsoYaw: 0,
      torsoRoll: 0,
      lookTarget: null,
      headTiltRoll: 0,
      headNodOffset: 0,
      leftFootPos: new THREE.Vector3(),
      rightFootPos: new THREE.Vector3(),
      leftFootYaw: 0.14,
      rightFootYaw: -0.14,
      leftFootPitch: 0,
      rightFootPitch: 0,
      leftHandPos: new THREE.Vector3(),
      rightHandPos: new THREE.Vector3(),
      leftShoulderLift: 0,
      rightShoulderLift: 0,
    };

    let groundYLeft = this.rootPos.y;
    let groundYRight = this.rootPos.y;
    let mocapBlend = 0;
    let occluderActive = false;

    // =========================================================================
    // STATE EVALUATION
    // =========================================================================

    if (this.mode === 'GRABBED') {
      this.props.chair.setState(false, 0, this.rootPos, 0);
      this.props.ladder.setPlacement(false, this.rootPos, this.rootPos, 0);
      this.props.lasso.hide();

      // Compute acceleration from pointer velocity delta -> drive 2D pendulum
      const curSample = this.dragSamples[this.dragSamples.length - 1];
      const prevSample =
        this.dragSamples.length >= 2
          ? this.dragSamples[this.dragSamples.length - 2]
          : curSample;
      const sampleDt = Math.max(0.012, (curSample.t - prevSample.t) / 1000);
      const vx = ((curSample.x - prevSample.x) / sampleDt) / proj.pxPerMeter;
      const vy = -((curSample.y - prevSample.y) / sampleDt) / proj.pxPerMeter;
      const ax = (vx - this.prevDragVel.x) / dt;
      const ay = (vy - this.prevDragVel.y) / dt;
      this.prevDragVel.set(vx, vy);

      this.collarPendulum.step(ax, ay, dt, 0.95);

      // Pin collar (~1.42m above soles) visually under cursor
      pose.rootPos.copy(this.rootPos);
      pose.facingYaw = this.yawSpring.step(this.collarPendulum.roll * 0.9, dt, 6, 0.7);
      pose.hangPitch = clamp(-vy * 0.04, -0.35, 0.35);
      pose.hangRoll = this.collarPendulum.angle;
      pose.pelvisDip = -0.04;
      pose.torsoPitch = 0.08;
      pose.headNodOffset = 0.14;
      pose.leftShoulderLift = 0.38;
      pose.rightShoulderLift = 0.38;

      const kickCycle = Math.sin(nowSec * 9.5);
      localToWorld(pose.rootPos, pose.facingYaw, 0.13, 0.04 + kickCycle * 0.06, -0.06 - kickCycle * 0.08, _tmpFootL);
      localToWorld(pose.rootPos, pose.facingYaw, -0.13, 0.04 - kickCycle * 0.06, -0.06 + kickCycle * 0.08, _tmpFootR);
      pose.leftFootPos.copy(_tmpFootL);
      pose.rightFootPos.copy(_tmpFootR);
      pose.leftFootPitch = -0.35;
      pose.rightFootPitch = -0.35;

      localToWorld(pose.rootPos, pose.facingYaw, 0.34, 1.05 + Math.cos(nowSec * 8) * 0.08, 0.12, _tmpHandL);
      localToWorld(pose.rootPos, pose.facingYaw, -0.34, 1.05 - Math.cos(nowSec * 8) * 0.08, 0.12, _tmpHandR);
      pose.leftHandPos.copy(_tmpHandL);
      pose.rightHandPos.copy(_tmpHandR);

      groundYLeft = this.rootPos.y - 0.5;
      groundYRight = this.rootPos.y - 0.5;
    } else if (this.mode === 'FREEFALL') {
      // Real gravity in px/s^2 = 2400 -> m/s^2 = 2400 / pxPerMeter
      const gravityM = 2400 / proj.pxPerMeter;
      const prevY = this.rootPos.y;
      this.velocity.y -= gravityM * dt;
      this.rootPos.x += this.velocity.x * dt;
      this.rootPos.y += this.velocity.y * dt;

      // Soft horizontal wall bounce inside viewport
      const halfW = proj.worldWidth * 0.45;
      if (this.rootPos.x < -halfW) {
        this.rootPos.x = -halfW;
        this.velocity.x = Math.abs(this.velocity.x) * 0.45;
      } else if (this.rootPos.x > halfW) {
        this.rootPos.x = halfW;
        this.velocity.x = -Math.abs(this.velocity.x) * 0.45;
      }

      // Check landing intersection with active DOM platforms below trajectory
      const platforms: DomPlatform[] = [];
      if (this.route === 'profil') {
        const h = getProfilHomePlatform(proj);
        if (h) platforms.push(h);
      }
      platforms.push(...scanSectionPlatforms(proj));

      let landed: DomPlatform | null = null;
      let bestY = -Infinity;
      if (this.velocity.y <= 0) {
        for (const p of platforms) {
          if (this.rootPos.x >= p.minX - 0.2 && this.rootPos.x <= p.maxX + 0.2) {
            if (prevY >= p.surfaceY - 0.08 && this.rootPos.y <= p.surfaceY + 0.03) {
              if (p.surfaceY > bestY) {
                bestY = p.surfaceY;
                landed = p;
              }
            }
          }
        }
      }

      // Viewport floor failsafe
      const shell = getConsoleShellWorldRect(proj);
      const minFloorY = Math.max(-proj.worldHeight * 0.47, shell.bottom + 0.02);
      if (!landed && this.rootPos.y <= minFloorY) {
        this.rootPos.y = minFloorY;
        landed = platforms[0] ?? null;
      }

      if (landed) {
        const impactSpeed = Math.abs(this.velocity.y);
        this.rootPos.y = Math.max(minFloorY, landed.surfaceY);
        this.rootPos.x = clamp(this.rootPos.x, landed.minX, landed.maxX);
        this.velocity.set(0, 0, 0);
        this.currentPlatform = landed;
        // Impact-proportional knee compression rebound!
        this.dipSpring.velocity -= clamp(impactSpeed * 0.55, 1.4, 5.2);
        this.mode = musicPlaying ? 'DANCE' : 'BORED_IDLE';
        this.timeInState = 0;
      }

      pose.rootPos.copy(this.rootPos);
      pose.facingYaw = this.yawSpring.step(clamp(this.velocity.x * 0.15, -0.45, 0.45), dt, 7, 0.75);
      pose.pelvisDip = -0.05;
      pose.torsoPitch = clamp(-this.velocity.y * 0.035, -0.2, 0.28);
      localToWorld(pose.rootPos, pose.facingYaw, 0.14, 0.12, 0.12, _tmpFootL);
      localToWorld(pose.rootPos, pose.facingYaw, -0.14, 0.06, -0.08, _tmpFootR);
      pose.leftFootPos.copy(_tmpFootL);
      pose.rightFootPos.copy(_tmpFootR);
      localToWorld(pose.rootPos, pose.facingYaw, 0.42, 1.48, 0.16, _tmpHandL);
      localToWorld(pose.rootPos, pose.facingYaw, -0.42, 1.48, 0.16, _tmpHandR);
      pose.leftHandPos.copy(_tmpHandL);
      pose.rightHandPos.copy(_tmpHandR);
      groundYLeft = minFloorY;
      groundYRight = minFloorY;
    } else if (this.mode === 'FOLLOW_WAIT') {
      // Remain off-stage briefly after tab change, then climb up from console bottom / corner
      const t = this.timeInState;
      if (t >= this.followDelay) {
        const nextTarget = this.pickBestPlatform(proj);
        const shell = getConsoleShellWorldRect(proj);
        this.rootPos.set(nextTarget.centerX, shell.bottom + 0.04, 0);
        this.rootSpring.reset(this.rootPos);
        resetSpringsToPose(this.rig, this.rootPos);
        this.beginTraverseTo(nextTarget, proj);
      } else {
        this.occluder.update(false, proj);
        snapshotOut.visible = false;
        snapshotOut.mode = 'FOLLOW_WAIT';
        snapshotOut.isSleeping = false;
        return;
      }
    } else if (this.mode === 'TRAVERSE') {
      const pNorm = clamp01(this.timeInState / Math.max(0.5, this.traverseDuration));
      const eased = smoothstep(pNorm);

      if (this.traverseStyle === 'ladder') {
        const bottom = _tmpV1.copy(this.traverseStartPos);
        const top = _tmpV2.set(this.traverseEndPos.x - 0.12, this.traverseEndPos.y, 0);
        const extendPhase = clamp01(pNorm / 0.16);
        const retractPhase = pNorm > 0.86 ? 1 - clamp01((pNorm - 0.86) / 0.14) : 1;
        this.props.ladder.setPlacement(true, bottom, top, extendPhase * retractPhase);

        const climbT = clamp01((pNorm - 0.14) / 0.7);
        const rungIdx = climbT * (this.props.ladder.rungCount - 1.2);
        const stepOsc = Math.sin(climbT * Math.PI * 6);

        pose.rootPos.lerpVectors(bottom, top, smoothstep(climbT));
        pose.rootPos.z += 0.14 * (1 - clamp01((pNorm - 0.8) / 0.2));
        pose.facingYaw = this.yawSpring.step(Math.PI * 0.72 * Math.sin(Math.min(1, pNorm / 0.85) * Math.PI), dt, 6, 0.8);
        pose.torsoPitch = 0.16;

        this.props.ladder.getRungWorldPos(rungIdx + Math.max(0, stepOsc) * 0.5, 0.12, _tmpFootL);
        this.props.ladder.getRungWorldPos(rungIdx + Math.max(0, -stepOsc) * 0.5, -0.12, _tmpFootR);
        this.props.ladder.getRungWorldPos(rungIdx + 2.4 + Math.max(0, -stepOsc) * 0.6, 0.15, _tmpHandL);
        this.props.ladder.getRungWorldPos(rungIdx + 2.4 + Math.max(0, stepOsc) * 0.6, -0.15, _tmpHandR);

        pose.leftFootPos.copy(_tmpFootL);
        pose.rightFootPos.copy(_tmpFootR);
        pose.leftHandPos.copy(_tmpHandL);
        pose.rightHandPos.copy(_tmpHandR);
        groundYLeft = pose.leftFootPos.y;
        groundYRight = pose.rightFootPos.y;
      } else if (this.traverseStyle === 'lasso') {
        const anchor = _tmpV1.set(this.traverseEndPos.x + 0.1, this.traverseEndPos.y + 0.04, 0);
        if (pNorm < 0.35) {
          // Twirl overhead and throw lasso!
          const spinT = pNorm / 0.35;
          pose.rootPos.copy(this.traverseStartPos);
          pose.facingYaw = this.yawSpring.step(Math.sign(anchor.x - pose.rootPos.x) * 0.45, dt, 7, 0.75);
          this.composeStandingBase(pose, nowSec, -0.04 * spinT);
          localToWorld(pose.rootPos, pose.facingYaw, -0.28, 1.56, 0.15, _tmpHandR);
          pose.rightHandPos.copy(_tmpHandR);
          if (spinT < 0.72) {
            this.props.lasso.setSpinning(pose.rightHandPos, nowSec * 16, 0.28);
          } else {
            const throwLerp = (spinT - 0.72) / 0.28;
            _tmpV2.lerpVectors(pose.rightHandPos, anchor, throwLerp);
            this.props.lasso.setGrapple(pose.rightHandPos, _tmpV2, throwLerp, nowSec);
          }
        } else {
          // Haul & swing arc up to ledge!
          const swingT = smoothstep((pNorm - 0.35) / 0.65);
          const arcLift = Math.sin(swingT * Math.PI) * 0.38;
          pose.rootPos.lerpVectors(this.traverseStartPos, this.traverseEndPos, swingT);
          pose.rootPos.y += arcLift;
          pose.facingYaw = this.yawSpring.step(Math.sin(swingT * Math.PI) * 0.45, dt, 7, 0.8);
          pose.torsoPitch = 0.24 * Math.sin(swingT * Math.PI);
          pose.pelvisDip = -0.12 * Math.sin(swingT * Math.PI);

          localToWorld(pose.rootPos, pose.facingYaw, 0.14, 0.08 + arcLift * 0.3, -0.15, _tmpFootL);
          localToWorld(pose.rootPos, pose.facingYaw, -0.14, 0.04 + arcLift * 0.2, 0.12, _tmpFootR);
          pose.leftFootPos.copy(_tmpFootL);
          pose.rightFootPos.copy(_tmpFootR);

          localToWorld(pose.rootPos, pose.facingYaw, -0.06, 1.55, 0.18, _tmpHandR);
          localToWorld(pose.rootPos, pose.facingYaw, 0.06, 1.48, 0.2, _tmpHandL);
          pose.rightHandPos.copy(_tmpHandR);
          pose.leftHandPos.copy(_tmpHandL);
          this.props.lasso.setGrapple(pose.rightHandPos, anchor, 0.95, nowSec);
          if (pNorm > 0.94) this.props.lasso.hide();
        }
        groundYLeft = pose.rootPos.y;
        groundYRight = pose.rootPos.y;
      } else if (this.traverseStyle === 'corner-peek') {
        occluderActive = pNorm < 0.78;
        this.occluder.update(occluderActive, proj, -0.06);
        pose.rootPos.lerpVectors(this.traverseStartPos, this.traverseEndPos, eased);
        // Step forward from z=-0.42 behind occluder to z=0!
        pose.rootPos.z = lerp(-0.42, 0, smoothstep(clamp01((pNorm - 0.15) / 0.55)));
        const dir = Math.sign(this.traverseEndPos.x - this.traverseStartPos.x) || 1;
        pose.facingYaw = this.yawSpring.step(dir * 0.75 * (1 - eased), dt, 7, 0.8);
        this.composeWalkStride(pose, nowSec * 1.4, Math.sin(pNorm * Math.PI));
        groundYLeft = pose.rootPos.y;
        groundYRight = pose.rootPos.y;
      } else {
        // 4-limb IK ledge mantle
        const hopY = Math.sin(pNorm * Math.PI) * 0.28;
        pose.rootPos.lerpVectors(this.traverseStartPos, this.traverseEndPos, eased);
        pose.rootPos.y += hopY;
        const dir = Math.sign(this.traverseEndPos.x - this.traverseStartPos.x) || 1;
        pose.facingYaw = this.yawSpring.step(dir * 0.65 * Math.sin(pNorm * Math.PI), dt, 8, 0.8);
        pose.pelvisDip = -0.22 * Math.sin(pNorm * Math.PI);
        pose.torsoPitch = 0.28 * Math.sin(pNorm * Math.PI);
        this.composeWalkStride(pose, nowSec * 1.6, Math.sin(pNorm * Math.PI));
        localToWorld(pose.rootPos, pose.facingYaw, 0.22, 1.32, 0.28, _tmpHandL);
        localToWorld(pose.rootPos, pose.facingYaw, -0.22, 1.32, 0.28, _tmpHandR);
        pose.leftHandPos.copy(_tmpHandL);
        pose.rightHandPos.copy(_tmpHandR);
        groundYLeft = pose.rootPos.y;
        groundYRight = pose.rootPos.y;
      }

      this.rootPos.copy(pose.rootPos);
      if (pNorm >= 1) {
        this.props.ladder.setPlacement(false, this.rootPos, this.rootPos, 0);
        this.props.lasso.hide();
        this.occluder.update(false, proj);
        this.currentPlatform = this.targetPlatform;
        this.dipSpring.velocity -= 2.1; // subtle knee compress on landing
        this.mode = musicPlaying ? 'DANCE' : 'BORED_IDLE';
        this.timeInState = 0;
      }
    } else if (this.mode === 'EXIT_CORNER') {
      // Wait bored for 2.5s if paused mid-dance (unless user explicitly clicked sleep)
      const pauseDuration = this.hiddenSleep ? 0.2 : 2.5;
      if (!this.cornerApproachDone && this.timeInState < pauseDuration) {
        // Bored/confused pause on spot before walking to corner
        this.composeBoredAct(pose, 'look-around', this.timeInState, nowSec, reducedMotion);
      } else {
        const walkElapsed = this.timeInState - pauseDuration;
        if (!this.cornerApproachDone) {
          this.traverseStartPos.copy(this.rootPos);
          this.cornerApproachDone = true;
        }
        const dist = this.traverseStartPos.distanceTo(this.cornerPivotPos);
        const walkDuration = clamp(dist * 1.35, 0.75, 2.1);
        const pivotDuration = 1.25;
        const total = walkDuration + pivotDuration;

        if (walkElapsed < walkDuration) {
          // Walk over to the nearest UI corner
          const wt = smoothstep(walkElapsed / walkDuration);
          pose.rootPos.lerpVectors(this.traverseStartPos, this.cornerPivotPos, wt);
          this.rootPos.copy(pose.rootPos);
          pose.facingYaw = this.yawSpring.step(this.cornerExitSide * 1.15, dt, 7, 0.8);
          this.composeWalkStride(pose, nowSec * 1.15, 0.9);
          occluderActive = false;
        } else {
          // Phase 2: Grab corner border & pivot smoothly around behind Depth Occluder (z -> -0.45m)!
          const pt = clamp01((walkElapsed - walkDuration) / pivotDuration);
          occluderActive = true;
          this.occluder.update(true, proj, -0.06);

          const pivotAngle = smoothstep(pt) * (Math.PI * 0.72);
          const edgeX = this.cornerPivotPos.x + this.cornerExitSide * 0.14;
          pose.rootPos.set(
            edgeX - this.cornerExitSide * (0.28 * Math.sin(pivotAngle)),
            this.cornerPivotPos.y,
            -0.46 * smoothstep(pt)
          );
          this.rootPos.copy(pose.rootPos);
          pose.facingYaw = this.yawSpring.step(
            -this.cornerExitSide * lerp(0.8, 2.2, pt),
            dt,
            8,
            0.8
          );
          // Hand grabs vertical edge of panel while body swings behind
          localToWorld(pose.rootPos, 0, -this.cornerExitSide * 0.14, 1.18, -pose.rootPos.z * 0.5, _tmpHandR);
          pose.rightHandPos.copy(_tmpHandR);
          localToWorld(pose.rootPos, pose.facingYaw, 0.25, 1.38 - pt * 0.2, 0.15, _tmpHandL);
          pose.leftHandPos.copy(_tmpHandL);
          // Quick goodbye wave/glance back over shoulder
          pose.lookTarget = _tmpLook.set(this.cornerPivotPos.x - this.cornerExitSide * 0.5, pose.rootPos.y + 1.55, 1.5);
          this.composeWalkStride(pose, nowSec * 0.9, 0.7 * (1 - pt));
        }

        if (walkElapsed >= total) {
          this.occluder.update(false, proj);
          this.mode = this.hiddenSleep ? 'SLEEPING' : 'BORED_IDLE';
          this.timeInState = 0;
        }
      }
      groundYLeft = pose.rootPos.y;
      groundYRight = pose.rootPos.y;
    } else if (this.mode === 'BORED_IDLE') {
      // Track live scroll of `[data-buddy-home]` on /profil
      const home = getProfilHomePlatform(proj);
      if (home) {
        this.currentPlatform = home;
        this.rootPos.y = this.rootSpring.step(
          _tmpV1.set(clamp(this.rootPos.x, home.minX, home.maxX), home.surfaceY, 0),
          dt,
          12,
          0.9
        ).y;
        this.rootPos.x = this.rootSpring.value.x;
        this.rootPos.z = 0;
      }

      this.idleActTimer += dt;
      if (this.idleActTimer >= this.idleActDuration) {
        this.idleActTimer = 0;
        this.idleAct = pickVaried(IDLE_POOL, this.lastIdleAct);
        this.lastIdleAct = this.idleAct;
        this.idleActDuration = this.idleAct === 'chair-sit' ? 7.5 : 4.2 + Math.random() * 2.5;
      }

      pose.rootPos.copy(this.rootPos);
      this.composeBoredAct(pose, this.idleAct, this.idleActTimer, nowSec, reducedMotion);
      groundYLeft = pose.rootPos.y;
      groundYRight = pose.rootPos.y;
    } else if (this.mode === 'DANCE') {
      // Keep anchored to current DOM card/mini-player as user scrolls or resizes
      if (this.route === 'profil') {
        const home = getProfilHomePlatform(proj);
        if (home) {
          this.rootPos.y = this.rootSpring.step(
            _tmpV1.set(clamp(this.rootPos.x, home.minX, home.maxX), home.surfaceY, 0),
            dt,
            14,
            0.9
          ).y;
          this.rootPos.x = this.rootSpring.value.x;
        }
      } else if (this.currentPlatform) {
        const active = scanSectionPlatforms(proj);
        const match = active.find((p) => p.id === this.currentPlatform!.id);
        if (match) {
          this.currentPlatform = match;
          this.rootPos.y = this.rootSpring.step(
            _tmpV1.set(clamp(this.rootPos.x, match.minX, match.maxX), match.surfaceY, 0),
            dt,
            14,
            0.9
          ).y;
          this.rootPos.x = this.rootSpring.value.x;
        } else if (active.length > 0 && this.timeInState > 0.6) {
          // User scrolled the perched card off-screen -> climb/hop to visible card!
          this.beginTraverseTo(this.pickBestPlatform(proj), proj);
        }
      }

      pose.rootPos.copy(this.rootPos);
      mocapBlend = this.composeDanceMove(
        pose,
        dt,
        nowSec,
        audio,
        reducedMotion
      );
      groundYLeft = pose.rootPos.y;
      groundYRight = pose.rootPos.y;
    }

    // Apply knee-compression rebound spring & mouse-poke stumble impulse
    const dipVal = this.dipSpring.step(0, dt, 10.5, 0.58);
    pose.pelvisDip += clamp(dipVal * 0.08, -0.24, 0.14);
    if (this.hitReactionTimer > 0) {
      const k = Math.sin((this.hitReactionTimer / 0.48) * Math.PI);
      pose.torsoRoll += this.hitDirX * 0.24 * k;
      pose.pelvisSwayX += this.hitDirX * 0.06 * k;
    }

    // Smooth end-effectors only in normal standing/dancing states (direct for grab/ladder accuracy)
    if (this.mode === 'BORED_IDLE' || this.mode === 'DANCE') {
      pose.leftFootPos.copy(this.rig.springs.leftFoot.step(pose.leftFootPos, dt, 18, 0.85));
      pose.rightFootPos.copy(this.rig.springs.rightFoot.step(pose.rightFootPos, dt, 18, 0.85));
      pose.leftHandPos.copy(this.rig.springs.leftHand.step(pose.leftHandPos, dt, 16, 0.82));
      pose.rightHandPos.copy(this.rig.springs.rightHand.step(pose.rightHandPos, dt, 16, 0.82));
    } else {
      this.rig.springs.leftFoot.reset(pose.leftFootPos);
      this.rig.springs.rightFoot.reset(pose.rightFootPos);
      this.rig.springs.leftHand.reset(pose.leftHandPos);
      this.rig.springs.rightHand.reset(pose.rightHandPos);
    }

    // Gaze tracking: look toward pointer when cursor moves near him & not doing forced directional look
    if (!pose.lookTarget && this.hasPointerHover && (this.mode === 'BORED_IDLE' || this.mode === 'DANCE')) {
      const d = this.pointerWorld.distanceTo(pose.rootPos);
      if (d < 4.5) {
        pose.lookTarget = this.rig.springs.lookAt.step(this.pointerWorld, dt, 5, 0.85);
      }
    }

    // Subtle shader-theme rim pulse synced to kick beat
    this.rig.themeUniforms.uBeatGlow.value = musicPlaying ? clamp01(audio.beat * 0.85 + audio.drop * 0.6) : 0;

    if (!occluderActive && this.mode !== 'EXIT_CORNER') {
      this.occluder.update(false, proj);
    }

    applyFullBodyPose(this.rig, pose, groundYLeft, groundYRight, mocapBlend);

    // Output screen-space bounding box for accessible drag handle placement
    const minPxX = worldToPxX(this.rootPos.x, proj) - (proj.isMobile ? 34 : 44);
    const bottomPxY = worldToPxY(this.rootPos.y, proj);
    const charPxH = Math.round(this.rig.heightMeters * proj.pxPerMeter);
    const charPxW = proj.isMobile ? 72 : 92;

    snapshotOut.visible = true;
    snapshotOut.mode = this.mode;
    snapshotOut.screenX = clamp(minPxX, 4, proj.widthPx - charPxW - 4);
    snapshotOut.screenY = clamp(bottomPxY - charPxH + 6, 4, proj.heightPx - charPxH - 4);
    snapshotOut.widthPx = charPxW;
    snapshotOut.heightPx = charPxH;
    snapshotOut.isDragging = this.isGrabbed;
    snapshotOut.isSleeping = false;
  }

  private composeStandingBase(pose: PoseTargets, nowSec: number, dipOffset = 0): void {
    const breath = Math.sin(nowSec * 1.9) * 0.008;
    pose.pelvisDip = dipOffset + breath;
    pose.facingYaw = this.yawSpring.step(0.14, 0.016, 6, 0.85);
    localToWorld(pose.rootPos, pose.facingYaw, 0.13, 0.0, 0.03, _tmpFootL);
    localToWorld(pose.rootPos, pose.facingYaw, -0.13, 0.0, -0.02, _tmpFootR);
    pose.leftFootPos.copy(_tmpFootL);
    pose.rightFootPos.copy(_tmpFootR);
    localToWorld(pose.rootPos, pose.facingYaw, 0.25, 0.82 + breath, 0.05, _tmpHandL);
    localToWorld(pose.rootPos, pose.facingYaw, -0.25, 0.82 + breath, 0.05, _tmpHandR);
    pose.leftHandPos.copy(_tmpHandL);
    pose.rightHandPos.copy(_tmpHandR);
  }

  private composeWalkStride(pose: PoseTargets, cycleRad: number, strideAmp: number): void {
    const s = Math.sin(cycleRad);
    const c = Math.cos(cycleRad);
    pose.pelvisDip = -0.04 + Math.abs(c) * 0.028;
    pose.torsoRoll = s * 0.05 * strideAmp;
    pose.torsoYaw = -s * 0.12 * strideAmp;

    const lLift = Math.max(0, c) * 0.11 * strideAmp;
    const rLift = Math.max(0, -c) * 0.11 * strideAmp;
    localToWorld(pose.rootPos, pose.facingYaw, 0.12, lLift, s * 0.22 * strideAmp, _tmpFootL);
    localToWorld(pose.rootPos, pose.facingYaw, -0.12, rLift, -s * 0.22 * strideAmp, _tmpFootR);
    pose.leftFootPos.copy(_tmpFootL);
    pose.rightFootPos.copy(_tmpFootR);

    localToWorld(pose.rootPos, pose.facingYaw, 0.27, 0.84, -s * 0.22 * strideAmp, _tmpHandL);
    localToWorld(pose.rootPos, pose.facingYaw, -0.27, 0.84, s * 0.22 * strideAmp, _tmpHandR);
    pose.leftHandPos.copy(_tmpHandL);
    pose.rightHandPos.copy(_tmpHandR);
  }

  private composeBoredAct(
    pose: PoseTargets,
    act: IdleAct,
    actT: number,
    nowSec: number,
    reducedMotion: boolean
  ): void {
    const breath = Math.sin(nowSec * 1.8) * 0.01;
    pose.facingYaw = this.yawSpring.step(0.14, 0.016, 4.5, 0.85);
    localToWorld(pose.rootPos, pose.facingYaw, 0.14, 0, 0.04, _tmpFootL);
    localToWorld(pose.rootPos, pose.facingYaw, -0.14, 0, -0.02, _tmpFootR);
    pose.leftFootPos.copy(_tmpFootL);
    pose.rightFootPos.copy(_tmpFootR);

    if (act === 'chair-sit' && !reducedMotion) {
      // Unfold backstage chair, sit down casually resting elbows, then stand back up cleanly
      const openAmt =
        actT < 1.1
          ? smoothstep(actT / 1.1)
          : actT > 6.3
            ? 1 - smoothstep((actT - 6.3) / 1.1)
            : 1;
      const sitAmt =
        actT < 1.2
          ? 0
          : actT < 2.1
            ? smoothstep((actT - 1.2) / 0.9)
            : actT > 5.4
              ? 1 - smoothstep((actT - 5.4) / 0.9)
              : 1;

      _tmpV1.copy(pose.rootPos);
      localToWorld(pose.rootPos, pose.facingYaw, 0, 0, -0.14, _tmpV2);
      this.props.chair.setState(true, openAmt, _tmpV2, pose.facingYaw);

      pose.pelvisDip = lerp(0, -0.42, sitAmt) + breath;
      pose.pelvisShiftZ = lerp(0, -0.08, sitAmt);
      pose.torsoPitch = lerp(0.02, 0.14, sitAmt);
      pose.headTiltRoll = Math.sin(nowSec * 0.9) * 0.08 * sitAmt;

      // Forward planted feet when sitting
      localToWorld(pose.rootPos, pose.facingYaw, 0.15, 0, lerp(0.04, 0.28, sitAmt), _tmpFootL);
      localToWorld(pose.rootPos, pose.facingYaw, -0.15, 0, lerp(-0.02, 0.25, sitAmt), _tmpFootR);
      pose.leftFootPos.copy(_tmpFootL);
      pose.rightFootPos.copy(_tmpFootR);

      // Hands rest casually on knees
      localToWorld(
        pose.rootPos,
        pose.facingYaw,
        lerp(0.24, 0.19, sitAmt),
        lerp(0.84, 0.56, sitAmt),
        lerp(0.05, 0.25, sitAmt),
        _tmpHandL
      );
      localToWorld(
        pose.rootPos,
        pose.facingYaw,
        lerp(-0.24, -0.19, sitAmt),
        lerp(0.84, 0.56, sitAmt),
        lerp(0.05, 0.25, sitAmt),
        _tmpHandR
      );
      pose.leftHandPos.copy(_tmpHandL);
      pose.rightHandPos.copy(_tmpHandR);
      return;
    }

    this.props.chair.setState(false, 0, this.rootPos, 0);
    const amp = reducedMotion ? 0.35 : 1.0;

    if (act === 'pocket-search') {
      // Digging both hands into trouser pockets, weight shifted onto right hip, mild shrug
      const rummage = Math.sin(nowSec * 4.2) * 0.025 * amp;
      pose.pelvisSwayX = -0.045 * amp;
      pose.pelvisRoll = -0.06 * amp;
      pose.pelvisDip = -0.025 + breath;
      pose.torsoRoll = 0.05 * amp;
      pose.torsoPitch = 0.06;
      pose.headTiltRoll = Math.sin(nowSec * 1.1) * 0.08 * amp;
      pose.leftShoulderLift = 0.12;
      pose.rightShoulderLift = 0.12;

      localToWorld(pose.rootPos, pose.facingYaw, 0.17, 0.85 + rummage, 0.06, _tmpHandL);
      localToWorld(pose.rootPos, pose.facingYaw, -0.17, 0.84 - rummage, 0.05, _tmpHandR);
      pose.leftHandPos.copy(_tmpHandL);
      pose.rightHandPos.copy(_tmpHandR);
      pose.leftElbowPoleLocal = new THREE.Vector3(0.45, 0.08, -0.55);
      pose.rightElbowPoleLocal = new THREE.Vector3(-0.45, 0.08, -0.55);
    } else if (act === 'toe-kick') {
      // Kicking imaginary dust pebble on the floor
      const kick = Math.max(0, Math.sin(actT * 2.4)) * amp;
      pose.pelvisSwayX = 0.05 * amp;
      pose.torsoPitch = 0.08;
      localToWorld(pose.rootPos, pose.facingYaw, -0.13, kick * 0.09, kick * 0.22 - 0.04, _tmpFootR);
      pose.rightFootPos.copy(_tmpFootR);
      pose.rightFootPitch = -0.25 * kick;
      localToWorld(pose.rootPos, pose.facingYaw, 0.18, 0.85, 0.06, _tmpHandL);
      localToWorld(pose.rootPos, pose.facingYaw, -0.27, 0.84 + kick * 0.06, -0.03, _tmpHandR);
      pose.leftHandPos.copy(_tmpHandL);
      pose.rightHandPos.copy(_tmpHandR);
      pose.headNodOffset = -0.25 * kick;
    } else if (act === 'neck-scratch') {
      // Hand raised scratching back of neck / yawning stretch
      const w = Math.sin(nowSec * 5.5) * 0.02 * amp;
      pose.pelvisSwayX = 0.035;
      pose.torsoPitch = -0.05;
      pose.headTiltRoll = 0.16 * amp;
      localToWorld(pose.rootPos, pose.facingYaw, 0.17, 0.84, 0.06, _tmpHandL);
      localToWorld(pose.rootPos, pose.facingYaw, -0.08, 1.44 + w, -0.04, _tmpHandR);
      pose.leftHandPos.copy(_tmpHandL);
      pose.rightHandPos.copy(_tmpHandR);
    } else {
      // look-around + wrist watch check
      const scan = Math.sin(nowSec * 1.4) * amp;
      const checkWrist = smoothstep(Math.sin(actT * 0.9) * 0.5 + 0.5) * amp;
      pose.pelvisDip = -0.02 + breath;
      pose.torsoYaw = scan * 0.2;
      _tmpLook.copy(pose.rootPos).add(new THREE.Vector3(scan * 1.8, 1.55, 2.0));
      pose.lookTarget = _tmpLook;
      localToWorld(pose.rootPos, pose.facingYaw, 0.15 * checkWrist + 0.12, lerp(0.84, 1.18, checkWrist), lerp(0.06, 0.28, checkWrist), _tmpHandL);
      localToWorld(pose.rootPos, pose.facingYaw, -0.24, 0.82, 0.04, _tmpHandR);
      pose.leftHandPos.copy(_tmpHandL);
      pose.rightHandPos.copy(_tmpHandR);
    }
  }

  private composeDanceMove(
    pose: PoseTargets,
    dt: number,
    nowSec: number,
    audio: AudioBeatMetrics,
    reducedMotion: boolean
  ): number {
    const p = audio.beatPhase; // 0..1 inside each beat
    const barP = audio.barPhase; // 0..1 inside 4-beat bar
    const kickBounce = Math.sin(p * Math.PI); // 0->1->0 knee pump on every beat
    const stepSign = audio.beatInBar % 2 === 1 ? 1 : -1;
    const motionScale = reducedMotion ? 0.28 : 1.0;

    // 1. Auto Breakdown Sway when track hits a breakdown!
    if (audio.breakAmt > 0.45 && this.danceMove !== 'bass-beats') {
      this.props.chair.setState(false, 0, this.rootPos, 0);
      this.props.lasso.hide();
      const sway = Math.sin(barP * Math.PI * 2) * motionScale;
      pose.facingYaw = this.yawSpring.step(sway * 0.22, dt, 5, 0.85);
      pose.pelvisSwayX = sway * 0.08;
      pose.pelvisDip = -0.05 + Math.cos(p * Math.PI * 2) * 0.025 * motionScale;
      pose.torsoRoll = -sway * 0.1;
      pose.torsoPitch = -0.06;
      pose.headNodOffset = 0.2;
      pose.headTiltRoll = sway * 0.16;

      localToWorld(pose.rootPos, pose.facingYaw, 0.19, 0, 0.03, _tmpFootL);
      localToWorld(pose.rootPos, pose.facingYaw, -0.19, 0, -0.03, _tmpFootR);
      pose.leftFootPos.copy(_tmpFootL);
      pose.rightFootPos.copy(_tmpFootR);

      localToWorld(pose.rootPos, pose.facingYaw, 0.42, 1.38 + Math.sin(nowSec * 2.2) * 0.14, 0.26, _tmpHandL);
      localToWorld(pose.rootPos, pose.facingYaw, -0.42, 1.38 + Math.cos(nowSec * 2.2) * 0.14, 0.26, _tmpHandR);
      pose.leftHandPos.copy(_tmpHandL);
      pose.rightHandPos.copy(_tmpHandR);
      return 0;
    }

    // 2. Embedded Meshy Bass_Beats mocap clip synced tightly to BPM!
    if (this.danceMove === 'bass-beats' && this.rig.mixer && this.rig.bassBeatsAction && !reducedMotion) {
      this.props.chair.setState(false, 0, this.rootPos, 0);
      this.props.lasso.hide();
      this.rig.bassBeatsAction.enabled = true;
      this.rig.bassBeatsAction.play();
      // 150 frames @ 30fps = 5.0s ~ roughly 10 beats at 120 BPM
      const clipDuration = this.rig.bassBeatsAction.getClip().duration || 5.0;
      const rate = (audio.bpm / 120) * (clipDuration / 5.0);
      this.bassTimeAcc = (this.bassTimeAcc + dt * rate) % clipDuration;
      this.rig.mixer.setTime(this.bassTimeAcc);
      pose.facingYaw = this.yawSpring.step(Math.sin(barP * Math.PI * 2) * 0.18, dt, 6, 0.85);
      pose.pelvisDip = -0.05 * kickBounce;
      return 1;
    }

    if (this.rig.bassBeatsAction) {
      this.rig.bassBeatsAction.enabled = false;
    }

    // Drop boost impulse
    const dropBoost = 1 + audio.drop * 0.45;

    if (this.danceMove === 'techno-viking') {
      this.props.chair.setState(false, 0, this.rootPos, 0);
      this.props.lasso.hide();
      // Phrase 0..0.25: Iconic stern finger point; otherwise heavy Viking forearm roll + march stomp!
      const isPointing = audio.barIndex % 4 === 0 && audio.beatInBar <= 2;

      pose.facingYaw = this.yawSpring.step((isPointing ? -0.25 : stepSign * 0.16) * motionScale, dt, 7, 0.78);
      pose.pelvisDip = -0.07 - kickBounce * 0.075 * motionScale * dropBoost;
      pose.pelvisSwayX = stepSign * 0.045 * kickBounce * motionScale;
      pose.torsoPitch = 0.11;
      pose.torsoYaw = stepSign * 0.14 * motionScale;
      pose.headNodOffset = -0.08 + kickBounce * 0.08 * motionScale;

      // Alternate stomp
      const lLift = audio.beatInBar % 2 === 1 ? Math.sin(p * Math.PI) * 0.12 * motionScale : 0;
      const rLift = audio.beatInBar % 2 === 0 ? Math.sin(p * Math.PI) * 0.12 * motionScale : 0;
      localToWorld(pose.rootPos, pose.facingYaw, 0.18, lLift, 0.08, _tmpFootL);
      localToWorld(pose.rootPos, pose.facingYaw, -0.18, rLift, -0.06, _tmpFootR);
      pose.leftFootPos.copy(_tmpFootL);
      pose.rightFootPos.copy(_tmpFootR);

      if (isPointing) {
        // Stern Techno Viking point forward + off-hand clenched at chest
        localToWorld(pose.rootPos, pose.facingYaw, 0.24, 1.38, 0.56, _tmpHandL);
        localToWorld(pose.rootPos, pose.facingYaw, -0.24, 1.12, 0.24, _tmpHandR);
        pose.leftHandDir = new THREE.Vector3(0.05, 0.08, 1);
      } else {
        // Classic heavy alternating forearm pump & Viking chest pump
        const rollPhase = nowSec * (audio.bpm / 60) * Math.PI * 2;
        localToWorld(
          pose.rootPos,
          pose.facingYaw,
          0.26,
          1.22 + Math.sin(rollPhase) * 0.14 * motionScale,
          0.32 + Math.cos(rollPhase) * 0.12 * motionScale,
          _tmpHandL
        );
        localToWorld(
          pose.rootPos,
          pose.facingYaw,
          -0.26,
          1.22 - Math.sin(rollPhase) * 0.14 * motionScale,
          0.32 - Math.cos(rollPhase) * 0.12 * motionScale,
          _tmpHandR
        );
      }
      pose.leftHandPos.copy(_tmpHandL);
      pose.rightHandPos.copy(_tmpHandR);
      return 0;
    }

    if (this.danceMove === 'napoleon-groove' || this.danceMove === 'napoleon-climax') {
      this.props.chair.setState(false, 0, this.rootPos, 0);
      this.props.lasso.hide();

      const isClimax = this.danceMove === 'napoleon-climax' || audio.drop > 0.35;
      const beatSub = audio.beatInBar;

      // Deadpan focused stare while body snaps crisply to sharp disco angles
      pose.facingYaw = this.yawSpring.step((beatSub <= 2 ? -0.32 : 0.32) * motionScale, dt, 10, 0.72);
      const sharpSnap = Math.pow(Math.sin(p * Math.PI), 0.55);

      pose.pelvisDip = -0.055 - sharpSnap * 0.065 * motionScale;
      pose.pelvisRoll = stepSign * 0.14 * sharpSnap * motionScale;
      pose.pelvisSwayX = stepSign * 0.085 * sharpSnap * motionScale;
      pose.torsoRoll = -stepSign * 0.11 * sharpSnap * motionScale;
      pose.headTiltRoll = 0.06 * stepSign;

      // Outward foot pop
      const popFoot = isClimax ? Math.sin(p * Math.PI) * 0.16 * motionScale : 0;
      localToWorld(pose.rootPos, pose.facingYaw, 0.17 + stepSign * 0.04, beatSub === 1 ? popFoot : 0, 0.06, _tmpFootL);
      localToWorld(pose.rootPos, pose.facingYaw, -0.17 + stepSign * 0.04, beatSub === 3 ? popFoot : 0, -0.04, _tmpFootR);
      pose.leftFootPos.copy(_tmpFootL);
      pose.rightFootPos.copy(_tmpFootR);

      if (beatSub === 1 || beatSub === 2) {
        // High disco sky point + low pocket hip hand!
        localToWorld(pose.rootPos, pose.facingYaw, 0.44, 1.72 + sharpSnap * 0.14 * motionScale, 0.22, _tmpHandL);
        localToWorld(pose.rootPos, pose.facingYaw, -0.26, 0.88 - sharpSnap * 0.06, 0.14, _tmpHandR);
        pose.leftHandDir = new THREE.Vector3(0.45, 0.85, 0.2);
      } else if (isClimax && beatSub === 4) {
        // Classic Napoleon side arm-sweep hop freeze!
        localToWorld(pose.rootPos, pose.facingYaw, 0.56, 1.48, 0.12, _tmpHandL);
        localToWorld(pose.rootPos, pose.facingYaw, -0.56, 1.18, 0.18, _tmpHandR);
      } else {
        // Alternating chest wrist rolls + diagonal low point!
        const roll = Math.sin(p * Math.PI * 2) * 0.09 * motionScale;
        localToWorld(pose.rootPos, pose.facingYaw, 0.12 + roll, 1.24, 0.34, _tmpHandL);
        localToWorld(pose.rootPos, pose.facingYaw, -0.44, 1.66 + sharpSnap * 0.12 * motionScale, 0.24, _tmpHandR);
        pose.rightHandDir = new THREE.Vector3(-0.4, 0.88, 0.22);
      }
      pose.leftHandPos.copy(_tmpHandL);
      pose.rightHandPos.copy(_tmpHandR);
      return 0;
    }

    if (this.danceMove === 'lasso-rave' && !reducedMotion) {
      // Cowboy-rave overhead lasso spin + hip bounce!
      this.props.chair.setState(false, 0, this.rootPos, 0);
      pose.facingYaw = this.yawSpring.step(Math.sin(barP * Math.PI * 2) * 0.26, dt, 6, 0.8);
      pose.pelvisDip = -0.05 - kickBounce * 0.065;
      pose.pelvisSwayX = Math.sin(barP * Math.PI * 2) * 0.065;
      localToWorld(pose.rootPos, pose.facingYaw, 0.17, 0, 0.05, _tmpFootL);
      localToWorld(pose.rootPos, pose.facingYaw, -0.17, 0, -0.05, _tmpFootR);
      pose.leftFootPos.copy(_tmpFootL);
      pose.rightFootPos.copy(_tmpFootR);

      localToWorld(pose.rootPos, pose.facingYaw, 0.26, 0.94, 0.12, _tmpHandL);
      localToWorld(pose.rootPos, pose.facingYaw, -0.26, 1.66 + Math.sin(p * Math.PI * 2) * 0.08, 0.16, _tmpHandR);
      pose.leftHandPos.copy(_tmpHandL);
      pose.rightHandPos.copy(_tmpHandR);
      this.props.lasso.setSpinning(pose.rightHandPos, nowSec * (audio.bpm / 60) * Math.PI * 2, 0.3);
      return 0;
    }

    if (this.danceMove === 'chair-step' && !reducedMotion) {
      // Unfold chair slightly forward, plant one foot on the seat & groove!
      this.props.lasso.hide();
      _tmpV2.copy(pose.rootPos);
      localToWorld(pose.rootPos, pose.facingYaw, 0.14, 0, 0.28, _tmpV2);
      this.props.chair.setState(true, 1.0, _tmpV2, pose.facingYaw - 0.35);

      pose.facingYaw = this.yawSpring.step(-0.22, dt, 6, 0.85);
      pose.pelvisDip = -0.07 - kickBounce * 0.055;
      pose.torsoPitch = 0.16 + kickBounce * 0.06;
      localToWorld(pose.rootPos, pose.facingYaw, 0.14, this.props.chair.seatY, 0.26, _tmpFootL);
      localToWorld(pose.rootPos, pose.facingYaw, -0.16, 0, -0.06, _tmpFootR);
      pose.leftFootPos.copy(_tmpFootL);
      pose.rightFootPos.copy(_tmpFootR);
      localToWorld(pose.rootPos, pose.facingYaw, 0.22, 1.02, 0.26, _tmpHandL);
      localToWorld(pose.rootPos, pose.facingYaw, -0.32, 1.38 + kickBounce * 0.14, 0.22, _tmpHandR);
      pose.leftHandPos.copy(_tmpHandL);
      pose.rightHandPos.copy(_tmpHandR);
      return 0;
    }

    // Default / 'rave-step': classic energetic alternating rave bounce
    this.props.chair.setState(false, 0, this.rootPos, 0);
    this.props.lasso.hide();
    const grooveBounce = kickBounce * (0.06 + audio.bass * 0.05) * motionScale * dropBoost;
    pose.facingYaw = this.yawSpring.step(Math.sin(barP * Math.PI * 2) * 0.28 * motionScale, dt, 6.5, 0.8);
    pose.pelvisDip = -0.05 - grooveBounce;
    pose.pelvisSwayX = stepSign * 0.07 * kickBounce * motionScale;
    pose.torsoYaw = -stepSign * 0.16 * motionScale;
    pose.torsoRoll = stepSign * 0.06 * motionScale;
    pose.headNodOffset = -0.12 * kickBounce * motionScale;

    const hop = audio.high > 0.45 ? Math.sin(p * Math.PI) * 0.07 * motionScale : 0;
    localToWorld(pose.rootPos, pose.facingYaw, 0.17, audio.beatInBar % 2 === 1 ? hop : 0, 0.06, _tmpFootL);
    localToWorld(pose.rootPos, pose.facingYaw, -0.17, audio.beatInBar % 2 === 0 ? hop : 0, -0.05, _tmpFootR);
    pose.leftFootPos.copy(_tmpFootL);
    pose.rightFootPos.copy(_tmpFootR);

    localToWorld(
      pose.rootPos,
      pose.facingYaw,
      0.34,
      1.18 + Math.sin(barP * Math.PI * 2) * 0.22 * motionScale,
      0.28,
      _tmpHandL
    );
    localToWorld(
      pose.rootPos,
      pose.facingYaw,
      -0.34,
      1.18 - Math.sin(barP * Math.PI * 2) * 0.22 * motionScale,
      0.28,
      _tmpHandR
    );
    pose.leftHandPos.copy(_tmpHandL);
    pose.rightHandPos.copy(_tmpHandR);
    return 0;
  }
}
