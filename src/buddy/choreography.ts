import { BehaviorDirector, random, type Peek } from './behaviorDirector';
import { MotionGraph } from './motionGraph';
import { MusicDirector, type Dance } from './musicDirector';
import { DragPhysics } from './dragPhysics';
import { wardrobe, type Accessory } from './wardrobe';
import { BUDDY_REMOTE_MOVES, type BuddyRemoteMove } from './remoteMoves';
import type { Motion, Move } from './clipLibrary';
import * as THREE from 'three';
import type { MainViewId } from '../data/content';
import type { AudioBeatMetrics } from '../hooks/useBestOfAudio';
import {
  clamp,
  clamp01,
  lerp,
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
import type { AirPodsState, BuddyPropsRig } from './propsBuilder';
import {
  CornerDepthOccluder,
  canStandHere,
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
  | 'WAIT_ENTRANCE'
  | 'STAND_WAIT'
  | 'FETCH_CHAIR'
  | 'SEATED_IDLE'
  | 'PUT_ON_AIRPODS'
  | 'HOME_CLICK_SOUND'
  | 'HOME_CORNER_PEEK'
  | 'DANCE'
  | 'REMOVE_AIRPODS'
  | 'FOLLOW_WAIT'
  | 'TRAVERSE'
  | 'EXIT_CORNER'
  | 'EXPLORE'
  | 'AUTO_GOTO_MUSIQUE'
  | 'REMOTE_PLAY';

export interface BuddySnapshot {
  visible: boolean;
  clickable: boolean;
  mode: BuddyMode;
  screenX: number;
  screenY: number;
  widthPx: number;
  heightPx: number;
}

const _tmpV1 = new THREE.Vector3();
const _tmpFootL = new THREE.Vector3();
const _tmpFootR = new THREE.Vector3();
const _tmpHandL = new THREE.Vector3();
const _tmpHandR = new THREE.Vector3();
const _tmpHandDirL = new THREE.Vector3();
const _tmpHandDirR = new THREE.Vector3();
const _tmpLook = new THREE.Vector3();
const _tmpCasePos = new THREE.Vector3();
const _tmpChairPos = new THREE.Vector3();
const _tmpRungL = new THREE.Vector3();
const _tmpRungR = new THREE.Vector3();

/**
 * Evaluates a physically coherent 3-phase side-wrap entrance around the vertical frame border:
 *   1. Slide strictly sideways out from behind the occluded console frame (`z = -0.26`).
 *   2. Wrap forward around the outer edge completely clear of the frame border (`z: -0.26 -> 0`).
 *   3. Walk cleanly inside the frame at `z = 0` to `destX` and turn to `finalYaw`.
 */
function evalSideWrapEntrance(
  pNorm: number,
  side: -1 | 1,
  edgeX: number,
  destX: number,
  floorY: number,
  finalYaw: number,
  outPos: THREE.Vector3
): { occluderActive: boolean; targetYaw: number; strideAmp: number } {
  const xHidden = edgeX - side * 0.24;
  const xClear = edgeX + side * 0.22;
  const inwardDir = -side;

  if (pNorm < 0.26) {
    const u = smoothstep(pNorm / 0.26);
    outPos.set(lerp(xHidden, xClear, u), floorY, -0.26);
    return {
      occluderActive: true,
      targetYaw: inwardDir * 0.45,
      strideAmp: 0.72 * Math.sin(clamp01(u) * Math.PI * 0.85),
    };
  }

  if (pNorm < 0.46) {
    const u = clamp01((pNorm - 0.26) / 0.20);
    const arcZ = smoothstep(u);
    outPos.set(xClear + side * Math.sin(u * Math.PI) * 0.04, floorY, lerp(-0.26, 0, arcZ));
    return {
      occluderActive: false,
      targetYaw: lerp(inwardDir * 0.45, inwardDir * 1.16, arcZ),
      strideAmp: 0.82,
    };
  }

  const u = smoothstep(clamp01((pNorm - 0.46) / 0.54));
  const arrivalTurn = smoothstep(clamp01((pNorm - 0.80) / 0.20));
  outPos.set(lerp(xClear, destX, u), floorY, 0);
  return {
    occluderActive: false,
    targetYaw: lerp(inwardDir * 1.16, finalYaw, arrivalTurn),
    strideAmp: clamp01(Math.sin(clamp01((pNorm - 0.44) / 0.56) * Math.PI * 0.92) * 1.12),
  };
}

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

function localDirToWorld(
  yaw: number,
  dx: number,
  dy: number,
  dz: number,
  out: THREE.Vector3
): THREE.Vector3 {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return out.set(dx * c + dz * s, dy, -dx * s + dz * c).normalize();
}

export class JeromeChoreographer {
  mode: BuddyMode = 'WAIT_ENTRANCE';
  readonly drag = new DragPhysics();
  private behavior = new BehaviorDirector();
  private music = new MusicDirector();
  private graph: MotionGraph;
  private dress: ReturnType<typeof wardrobe>;
  private accessory: Accessory = null;
  private danceMove: Dance = 'chill-nod';
  private peek: Peek | null = null;
  private reaction: Move | null = null;
  private reactionTime = 0;
  private waitForFourth = false;
  private cooldown = 0;
  private explorationTime = 0;
  private nextMove = 0;
  private walkDistance = 0;
  private jumpDown = false;
  private climbKind: 'ladder' | 'descend' | 'hang' | 'shimmy' = 'ladder';
  private idleMove: Move = 'idle';
  private idleIndex = -1;
  private idleProp: Accessory = null;
  private scrollPause = 0;
  private lastScroll = 0;
  private lastScrollTime = 0;
  private invited = false;
  private minimal = false;
  private wasReduced = false;
  private returning = false;
  private arrival = 0;
  private recovering = false;
  private level: DomPlatform | null = null;

  private route: MainViewId = 'profil';
  private prevMusicPlaying = false;
  private timeInState = 0;
  private followDelay = 1.9;
  private airPodsInEars = false;
  private airPodsOutOfCoat = false;
  private airPodsStartSeated = false;
  private chairDeployed = false;
  private chairPos = new THREE.Vector3();
  private fetchChairStartX = 0;
  private fetchChairSide: -1 | 1 = -1;

  // World-space kinematics (m)
  readonly rootSpring = new SpringVec3(0, 0, 0);
  readonly rootPos = new THREE.Vector3(0, 0, 0);
  readonly yawSpring = new SpringScalar(0);
  readonly dipSpring = new SpringScalar(0);

  // Distance-integrated walk gait state (eliminates foot sliding & cadence mismatch)
  private walkPhase = 0;
  private prevWalkX = 0;
  private prevWalkZ = 0;
  private prevWalkYaw = 0;
  private walkTrackingActive = false;

  // Traverse / entrance anchor state
  private currentPlatform: DomPlatform | null = null;
  private targetPlatform: DomPlatform | null = null;
  private traverseStartPos = new THREE.Vector3();
  private traverseEndPos = new THREE.Vector3();
  private traverseDuration = 2.2;
  private cornerExitSide: -1 | 1 = 1;
  private cornerPivotPos = new THREE.Vector3();
  private cornerApproachDone = false;

  // Optional mouse hover interest
  private pointerWorld = new THREE.Vector3(0, 1.4, 2.6);
  private hasPointerHover = false;

  // Home page loop-2 sound click & dance state
  private homeVideoDancing = false;
  private homeClickSoundCallback: (() => void) | null = null;
  private homeClickFired = false;
  private homeSoundTargetPos = new THREE.Vector3();

  private mocapWeight = 0;

  // Route memory & seamless play/pause continuity across tabs
  private putOnAirPodsRoute: MainViewId = 'profil';
  private pendingPutOnAirPodsAfterTraverse = false;

  // Silent invitation: navigation belongs to the visitor.
  private profilIdleTotalSec = 0;
  private autoMusiqueTriggered = false;
  private autoMusiqueStage: 'climb_nav' | 'point_at_play' = 'climb_nav';

  private autoMusiqueTabPos = new THREE.Vector3();
  private autoMusiqueLadderBottom = new THREE.Vector3();
  private autoMusiqueLadderTop = new THREE.Vector3();
  private autoMusiquePlayBtnPos = new THREE.Vector3();
  private autoMusiqueSide: -1 | 1 = -1;
  private manualMove: BuddyRemoteMove | null = null;
  private manualTime = 0;

  constructor(
    private readonly rig: JeromeRig,
    private readonly props: BuddyPropsRig,
    private readonly occluder: CornerDepthOccluder
  ) {
    this.graph = new MotionGraph(rig);
    this.dress = wardrobe(rig);
    this.dress(null, 0);
  }

  dispose() { this.graph.dispose(); }

  initializeAtRoute(route: MainViewId, proj: ViewportProjection, playing: boolean) {
    this.behavior.visit(route, true);
    this.route = route;
    this.prevMusicPlaying = false;
    this.graph.library.preload('reactions');
    if (playing) this.graph.library.preload('dances');
    this.returning = this.behavior.memory.visits > 1;
    this.rootPos.set(0, getConsoleShellWorldRect(proj).bottom, 0);
    this.rootSpring.reset(this.rootPos);
    resetSpringsToPose(this.rig, this.rootPos);
  }

  onScroll(proj: ViewportProjection) {
    const main = document.querySelector('.console-main');
    const top = (main?.scrollTop ?? 0) + window.scrollY;
    const now = performance.now();
    const speed = Math.abs(top - this.lastScroll) / Math.max(1, now - this.lastScrollTime);
    this.lastScrollTime = now;
    this.lastScroll = top;
    const firstScroll = this.scrollPause === 0;
    this.scrollPause = .42;
    if (firstScroll && !this.reaction && proj.isMobile && speed > 2.2 && this.mode === 'STAND_WAIT' && Math.random() < .05) {
      this.react('slip');
    }
  }

  private react(move: Move) {
    this.reaction = move;
    this.reactionTime = 0;
  }

  startDrag(x: number, y: number, proj: ViewportProjection) {
    if (proj.isMobile || this.minimal || this.mode === 'HOME_CORNER_PEEK') return;
    this.graph.library.preload('climb');
    this.reaction = null;
    this.waitForFourth = false;
    this.behavior.resetClicks();
    this.chairDeployed = false;
    this.props.chair.root.visible = this.props.ladder.root.visible = false;
    this.drag.grab(this.rootPos, x, y, proj);
    this.manualMove = null;
    this.mode = this.prevMusicPlaying ? 'DANCE' : 'STAND_WAIT';
    this.currentPlatform = null;
    this.timeInState = 0;
  }

  tap(now: number, playing: boolean): 'profile' | 'music' | 'reaction' {
    if (this.mode === 'HOME_CORNER_PEEK') return 'profile';
    const stage = this.behavior.tap(now, playing);
    if (this.minimal) return stage === 4 && !playing ? 'music' : 'reaction';
    this.manualMove = null;
    this.manualTime = 0;
    this.chairDeployed = false;
    this.props.chair.setState(false, 0, this.rootPos, 0);
    this.props.ladder.setPlacement(false, this.rootPos, this.rootPos, 0);
    this.props.chair.root.visible = this.props.ladder.root.visible = false;
    this.mode = playing ? 'DANCE' : 'STAND_WAIT';
    this.timeInState = 0;
    this.waitForFourth = !playing && stage === 3;
    if (stage === 4 && !playing) {
      this.recovering = true;
      this.react('recover');
      return 'music';
    }
    this.react(stage === 1 ? 'shoved' : stage === 2 ? 'dodge' : stage === 3 ? 'down' : 'duck');
    if (stage === 4) this.cooldown = 3.5;
    return 'reaction';
  }

  setRoute(nextRoute: MainViewId, proj: ViewportProjection, isPlaying: boolean): void {
    if (nextRoute === this.route) return;
    if (this.route === 'profil' && this.mode === 'AUTO_GOTO_MUSIQUE') this.invited = true;
    this.route = nextRoute;
    this.behavior.visit(nextRoute);
    this.behavior.resetClicks();
    this.drag.state = null;
    if (!this.recovering) this.reaction = null;
    this.waitForFourth = false;
    this.idleIndex = -1;
    this.explorationTime = this.profilIdleTotalSec = 0;
    this.autoMusiqueTriggered = false;
    this.scrollPause = 0;
    this.currentPlatform = this.targetPlatform = null;
    this.peek = null;
    this.homeVideoDancing = false;
    this.homeClickSoundCallback = null;
    this.walkTrackingActive = false;
    this.props.ladder.root.visible = this.props.chair.root.visible = false;
    this.chairDeployed = false;
    this.manualMove = null;
    this.occluder.update(false, proj);
    if (this.recovering || this.mode === 'PUT_ON_AIRPODS' || this.mode === 'REMOVE_AIRPODS') {
      this.putOnAirPodsRoute = nextRoute;
      return;
    }
    if (this.invited && nextRoute === 'musique' && !isPlaying) {
      this.props.ladder.setPlacement(false, this.rootPos, this.rootPos, 0);
      this.props.chair.setState(false, 0, this.rootPos, 0);
      this.chairDeployed = false;
      this.autoMusiqueStage = 'point_at_play';
      this.mode = 'AUTO_GOTO_MUSIQUE';
      this.timeInState = 0;
      const shell = getConsoleShellWorldRect(proj);
      const playTarget = this.locateMusiquePlayButton(proj);
      this.autoMusiquePlayBtnPos.copy(playTarget);
      const standY = clamp(playTarget.y - 1.24, shell.bottom + .04, shell.top - 1.71);
      const standX = clamp(playTarget.x - 0.30, shell.left + 0.35, shell.right - 0.35);
      const side: -1 | 1 =
        Math.abs(standX - shell.left) <= Math.abs(shell.right - standX) ? -1 : 1;
      this.autoMusiqueSide = side;
      this.traverseStartPos.set(
        (side < 0 ? shell.left : shell.right) - side * 0.24,
        standY,
        -0.26
      );
      this.traverseEndPos.set(standX, standY, 0);
      this.rootPos.copy(this.traverseStartPos);
      this.rootSpring.reset(this.rootPos);
      this.yawSpring.reset(-side * 0.45);
      resetSpringsToPose(this.rig, this.rootPos, -side * 0.45);
      return;
    }

    this.mode = isPlaying && this.airPodsInEars ? 'FOLLOW_WAIT' : 'WAIT_ENTRANCE';
    this.timeInState = 0;
    this.followDelay = random(.35, .8);
    if (!isPlaying) {
      this.pendingPutOnAirPodsAfterTraverse = false;
      this.airPodsInEars = this.airPodsOutOfCoat = false;
      this.props.airpods.hide();
    } else if (!this.airPodsInEars) {
      this.pendingPutOnAirPodsAfterTraverse = true;
      this.beginTraverseTo(this.pickBestPlatform(proj), proj);
    }
  }

  setPointerLookPx(pxX: number, pxY: number, proj: ViewportProjection): void {
    this.hasPointerHover = true;
    this.pointerWorld.set(pxToWorldX(pxX, proj), pxToWorldY(pxY, proj), 2.6);
  }

  /** Trigger a specific move from the secret Contact remote control, or null to resume autonomous mode. */
  triggerRemoteMove(moveId: string | null, proj: ViewportProjection): void {
    if (!moveId) {
      this.manualMove = null;
      this.manualTime = 0;
      this.props.ladder.setPlacement(false, this.rootPos, this.rootPos, 0);
      if (this.chairDeployed) {
        this.chairDeployed = false;
        this.props.chair.setState(false, 0, this.rootPos, 0);
      }
      if (this.mode === 'REMOTE_PLAY') {
        this.mode = this.prevMusicPlaying ? 'DANCE' : 'STAND_WAIT';
        this.timeInState = 0;
      }
      return;
    }

    const found = BUDDY_REMOTE_MOVES.find((m) => m.id === moveId);
    if (!found) return;

    this.manualMove = found;
    this.manualTime = 0;
    this.reaction = null;
    this.waitForFourth = false;
    this.recovering = false;
    this.drag.state = null;
    this.peek = null;
    this.walkTrackingActive = false;
    this.occluder.update(false, proj);
    this.props.ladder.setPlacement(false, this.rootPos, this.rootPos, 0);
    if (found.kind !== 'chair') {
      this.chairDeployed = false;
      this.props.chair.setState(false, 0, this.rootPos, 0);
    }

    const home = getProfilHomePlatform(proj);
    if (home) {
      this.currentPlatform = home;
      if (this.mode === 'WAIT_ENTRANCE' || this.rootPos.z < -0.05) {
        this.rootPos.set(home.centerX, home.surfaceY, 0);
        this.rootSpring.reset(this.rootPos);
        this.yawSpring.reset(0.08);
        resetSpringsToPose(this.rig, this.rootPos, 0.08);
      }
    }

    if (found.clip && found.clip !== 'Bass_Beats') {
      this.graph.library.get(found.clip);
    }
    this.mode = 'REMOTE_PLAY';
    this.timeInState = 0;
  }

  /**
   * Home page 2nd-loop entrance: walks in from the right console edge,
   * reaches out to click the video sound button, and starts dancing.
   */
  triggerHomeSoundClick(proj: ViewportProjection, onClickSound: () => void): void {
    if (this.route !== 'home') return;
    if (this.mode === 'HOME_CLICK_SOUND' || this.homeVideoDancing) return;

    const shell = getConsoleShellWorldRect(proj);
    const btnEl = document.querySelector<HTMLElement>('[data-home-sound-btn]');
    const stageEl = document.querySelector<HTMLElement>('.home-video-stage');

    let btnWorldX = shell.right - 0.72;
    let btnWorldY = shell.bottom + 0.95;

    if (btnEl) {
      const r = btnEl.getBoundingClientRect();
      btnWorldX = pxToWorldX(r.left + r.width * 0.5, proj);
      btnWorldY = pxToWorldY(r.top + r.height * 0.5, proj);
    } else if (stageEl) {
      const r = stageEl.getBoundingClientRect();
      btnWorldX = pxToWorldX(r.right - 72, proj);
      btnWorldY = pxToWorldY(r.bottom - 26, proj);
    }

    this.homeSoundTargetPos.set(btnWorldX, btnWorldY, 0.24);

    const standY = Math.max(shell.bottom + 0.04, btnWorldY - 1.04);
    const standX = clamp(btnWorldX - 0.30, shell.left + 0.35, shell.right - 0.35);

    this.currentPlatform = null;
    this.traverseStartPos.set(shell.right - 0.24, standY, -0.26);
    this.traverseEndPos.set(standX, standY, 0);
    this.rootPos.copy(this.traverseStartPos);
    this.rootSpring.reset(this.rootPos);
    this.yawSpring.reset(-0.45);
    this.walkTrackingActive = false;
    resetSpringsToPose(this.rig, this.rootPos, -0.45);

    this.chairDeployed = false;
    this.props.chair.setState(false, 0, this.rootPos, 0);
    this.props.ladder.setPlacement(false, this.rootPos, this.rootPos, 0);

    this.props.airpods.hide();

    this.homeClickSoundCallback = onClickSound;
    this.homeClickFired = false;
    this.mode = 'HOME_CLICK_SOUND';
    this.timeInState = 0;
  }

  private locateMusiqueTab(proj: ViewportProjection): THREE.Vector3 {
    const shell = getConsoleShellWorldRect(proj);
    const el = document.querySelector<HTMLElement>(
      proj.isMobile ? '.mobile-tabs-nav a[href*="/musique"]' : '.desktop-tabs-nav a[href*="/musique"]'
    );
    if (el) {
      const r = el.getBoundingClientRect();
      return new THREE.Vector3(
        clamp(pxToWorldX(r.left + r.width * 0.5, proj), shell.left + 0.45, shell.right - 0.45),
        pxToWorldY(r.top + r.height * 0.5, proj),
        0.04
      );
    }
    return new THREE.Vector3((shell.left + shell.right) * 0.52, shell.top - 0.14, 0.04);
  }

  private locateMusiquePlayButton(proj: ViewportProjection): THREE.Vector3 {
    const shell = getConsoleShellWorldRect(proj);
    const el = Array.from(document.querySelectorAll<HTMLElement>('.music-mini-player .music-ctrl-btn.is-play, .topbar-audio-mini button[aria-label*="Play"], .topbar-audio-mini button[aria-label*="Lecture"]')).find(e => e.getBoundingClientRect().width > 0);
    if (el) {
      const r = el.getBoundingClientRect();
      return new THREE.Vector3(
        pxToWorldX(r.left + r.width * 0.5, proj),
        pxToWorldY(r.top + r.height * 0.5, proj),
        0.22
      );
    }
    return new THREE.Vector3(shell.right - 0.72, shell.bottom + 0.85, 0.22);
  }

  private pickBestPlatform(proj: ViewportProjection): DomPlatform {
    if (this.route === 'profil') {
      const home = getProfilHomePlatform(proj);
      if (home) return home;
    }
    const list = scanSectionPlatforms(proj);
    if (this.route === 'musique') {
      const mini = list.find((p) => p.kind === 'mini-player');
      if (mini && canStandHere(proj, mini.centerX, mini.surfaceY)) return mini;
    }
    const cards = list.filter((p) => p.kind === 'card-corner' && canStandHere(proj, p.centerX, p.surfaceY));
    if (cards.length > 0) {
      const idx = Math.floor(Math.random() * Math.min(3, cards.length));
      return cards[idx];
    }
    const floor = list[0];
    if (!canStandHere(proj, floor.centerX, floor.surfaceY)) {
      const left = floor.leftCornerX + .53;
      if (canStandHere(proj, left, floor.surfaceY)) floor.centerX = left;
    }
    return floor;
  }

  private beginTraverseTo(target: DomPlatform, proj: ViewportProjection): void {
    this.targetPlatform = target;
    const shell = getConsoleShellWorldRect(proj);
    this.traverseEndPos.set(target.centerX, target.surfaceY, 0);
    const rightSide = this.traverseEndPos.x >= (shell.left + shell.right) * 0.5;
    const side: -1 | 1 = rightSide ? 1 : -1;
    const edgeX = rightSide ? shell.right : shell.left;
    this.traverseStartPos.set(edgeX - side * 0.24, target.surfaceY, -0.26);
    this.rootPos.copy(this.traverseStartPos);
    this.rootSpring.reset(this.rootPos);
    const inwardYaw = -side * 0.45;
    this.yawSpring.reset(inwardYaw);
    this.walkTrackingActive = false;

    resetSpringsToPose(this.rig, this.rootPos, inwardYaw);
    const dist = Math.abs(this.traverseEndPos.x - this.traverseStartPos.x);
    this.traverseDuration = clamp(1.45 + dist * 0.34, 1.85, 3.05);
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
    const dt = clamp(dtRaw, .001, .05);
    const musicPlaying = audio.playing;
    this.minimal = reducedMotion;
    this.accessory = null;
    this.scrollPause = Math.max(0, this.scrollPause - dt);
    this.cooldown = Math.max(0, this.cooldown - dt);
    const hide = () => {
      this.rig.root.visible = this.props.group.visible = false;
      this.occluder.update(false, proj);
      snapshotOut.visible = snapshotOut.clickable = false;
      snapshotOut.mode = this.mode;
    };
    if (musicPlaying && this.waitForFourth) {
      // Starting the player manually also releases a held knockdown.
      this.waitForFourth = false;
      this.recovering = true;
      this.react('recover');
    }
    if (reducedMotion !== this.wasReduced) {
      this.wasReduced = reducedMotion;
      this.waitForFourth = this.recovering = false;
      this.behavior.resetClicks();
      this.drag.state = null;
      this.reaction = null;
      this.mode = 'WAIT_ENTRANCE';
      this.timeInState = 0;
      this.airPodsInEars = false;
      this.prevMusicPlaying = false;
      this.props.ladder.root.visible = this.props.chair.root.visible = false;
      this.occluder.update(false, proj);
    }
    if (reducedMotion) {
      if (this.route !== 'profil') return hide();
      const home = getProfilHomePlatform(proj);
      if (!home) return hide();
      this.rootPos.set(home.centerX, home.surfaceY, 0);
      this.airPodsInEars = musicPlaying;
      this.mode = 'STAND_WAIT';
      this.timeInState = 0;
      nowSec = 0;
    } else if (!this.drag.state && !this.reaction) {
      // Avoid finishing an exit or a wave behind the dialog.
      if (!modalOpen || (this.mode !== 'EXIT_CORNER' && this.mode !== 'HOME_CORNER_PEEK' && this.mode !== 'AUTO_GOTO_MUSIQUE')) {
        this.timeInState += dt;
      }
      if (!musicPlaying && this.route === 'profil' && !modalOpen && !this.autoMusiqueTriggered) {
        this.profilIdleTotalSec += dt;
      }
      if (this.prevMusicPlaying !== musicPlaying) {
        this.prevMusicPlaying = musicPlaying;
        this.manualMove = null;
        this.manualTime = 0;
        this.behavior.resetClicks();
        this.homeVideoDancing = false;
        this.profilIdleTotalSec = 0;
        this.props.ladder.setPlacement(false, this.rootPos, this.rootPos, 0);
        this.props.ladder.root.visible = false;
        if (musicPlaying) {
          this.invited = false;
          this.graph.library.preload('dances');
          if (this.mode === 'WAIT_ENTRANCE' || this.mode === 'FOLLOW_WAIT' || this.mode === 'HOME_CORNER_PEEK' || this.rootPos.z < -.05) {
            this.pendingPutOnAirPodsAfterTraverse = !this.airPodsInEars;
            this.beginTraverseTo(this.pickBestPlatform(proj), proj);
          } else {
            this.airPodsStartSeated = this.chairDeployed;
            this.putOnAirPodsRoute = this.route;
            this.mode = this.airPodsInEars ? 'DANCE' : 'PUT_ON_AIRPODS';
            this.timeInState = this.airPodsOutOfCoat && !this.airPodsInEars ? .55 : 0;
          }
        } else {
          this.pendingPutOnAirPodsAfterTraverse = false;
          if (this.airPodsInEars || this.airPodsOutOfCoat) {
            this.timeInState = this.airPodsInEars ? 0 : .92;
            this.mode = 'REMOVE_AIRPODS';
            this.rootPos.z = 0;
          } else {
            this.mode =
              this.route === 'profil' &&
              this.mode !== 'WAIT_ENTRANCE' &&
              this.mode !== 'FOLLOW_WAIT' &&
              this.rootPos.z >= -0.05
                ? 'STAND_WAIT'
                : 'WAIT_ENTRANCE';
            this.timeInState = 0;
          }
        }
      }
      if (this.mode === 'WAIT_ENTRANCE' && !this.scrollPause && !modalOpen) {
        if (musicPlaying || (this.behavior.memory.profile && this.timeInState >= this.behavior.wait)) {
          const dest = this.pickBestPlatform(proj);
          this.pendingPutOnAirPodsAfterTraverse = musicPlaying && !this.airPodsInEars;
          this.beginTraverseTo(dest, proj);
          this.nextMove = random(7, 13);
          this.explorationTime = 0;
          this.arrival = random(28, 55);
          this.graph.library.preload('sneak');
        } else if (!this.behavior.memory.profile && this.timeInState >= this.behavior.wait) {
          this.peek = this.behavior.peek(this.route, proj);
          this.timeInState = 0;
          if (this.peek) this.mode = 'HOME_CORNER_PEEK';
        }
      }
      if (this.mode === 'WAIT_ENTRANCE') return hide();
      if (this.mode === 'STAND_WAIT' && !musicPlaying && this.route !== 'profil' && !modalOpen) {
        this.explorationTime += dt;
        if (this.explorationTime >= this.arrival && !this.scrollPause) {
          this.behavior.wait = random(10, 30);
          this.enterExitCorner(proj);
        } else if (this.timeInState > this.nextMove && !this.scrollPause) {
          this.beginExplore(proj);
        }
      }
    }
    if (!reducedMotion && !modalOpen && proj.isMobile && this.scrollPause > 0 && !this.drag.state &&
      !this.reaction && (this.mode === 'STAND_WAIT' || this.mode === 'DANCE' || this.mode === 'SEATED_IDLE') &&
      this.currentPlatform?.element) {
      const ledge = this.currentPlatform.kind === 'home-floor' ? getProfilHomePlatform(proj)
        : scanSectionPlatforms(proj).find(p => p.id === this.currentPlatform?.id);
      if (!ledge) {
        this.props.chair.root.visible = this.chairDeployed = false;
        this.currentPlatform = null;
        this.mode = 'WAIT_ENTRANCE';
        this.timeInState = this.behavior.wait;
        return hide();
      }
      this.rootPos.y = ledge.surfaceY;
      this.rootSpring.reset(this.rootPos);
      this.currentPlatform = ledge;
    }
    this.rig.root.visible = this.props.group.visible = true;
    let motion: Motion | undefined;
    const pose: PoseTargets = {
      rootPos: this.rootPos.clone(),
      facingYaw: this.yawSpring.value,
      pelvisDip: 0,
      pelvisSwayX: 0,
      pelvisShiftZ: 0,
      pelvisPitch: 0,
      pelvisYaw: 0,
      pelvisRoll: 0,
      torsoPitch: 0,
      torsoYaw: 0,
      torsoRoll: 0,
      lookTarget: null,
      headTiltRoll: 0,
      headNodOffset: 0,
      leftFootPos: new THREE.Vector3(),
      rightFootPos: new THREE.Vector3(),
      leftFootYaw: 0.06,
      rightFootYaw: -0.06,
      leftFootPitch: 0,
      rightFootPitch: 0,
      leftHandPos: new THREE.Vector3(),
      rightHandPos: new THREE.Vector3(),
      leftShoulderLift: 0,
      rightShoulderLift: 0,
      coatPocketOpenL: 0,
    };

    const airpodsState: AirPodsState = {
      caseVisible: false,
      caseOpen: 0,
      casePocketBlend: 0,
      casePos: _tmpCasePos,
      caseYaw: 0,
      leftMode: this.airPodsInEars ? 'ear' : 'hidden',
      rightMode: this.airPodsInEars ? 'ear' : 'hidden',
      leftHandPos: pose.leftHandPos,
      rightHandPos: pose.rightHandPos,
      leftPinchAnchor: this.rig.leftPinchAnchor,
      rightPinchAnchor: this.rig.rightPinchAnchor,
      coatPocketAnchor: this.rig.coatPocketAnchor,
      leftEarAnchor: this.rig.leftEarAnchor,
      rightEarAnchor: this.rig.rightEarAnchor,
      headBone: this.rig.headRef,
    };

    let groundYLeft = this.rootPos.y;
    let groundYRight = this.rootPos.y;

    let occluderActive = false;
    let isWalkingFrame = false;

    // =========================================================================
    // STATE EVALUATION
    // =========================================================================

    if (reducedMotion) {
      this.composeStandingBase(pose, 0, 0, dt);
      pose.lookTarget = null;
    } else if (this.drag.state) {
      this.composeStandingBase(pose, nowSec, 0, dt);
      const landing = this.drag.step(pose, proj, dt);
      this.rootPos.copy(pose.rootPos);
      this.rootSpring.reset(this.rootPos);
      groundYLeft = groundYRight = pose.rootPos.y;
      if (this.drag.state === 'falling') motion = { name: 'fall', weight: .34 };
      if (landing) {
        this.currentPlatform = landing.ground;
        this.dipSpring.velocity = -6;
        this.react(landing.hard ? 'roll' : 'shoved');
      }
    } else if (this.reaction) {
      this.reactionTime += dt;
      const name = this.reaction;
      const durations: Partial<Record<Move, number>> = { shoved: 1.65, dodge: 1.43, down: 2.8, duck: 1.5, roll: 1.8, recover: 2.7, slip: 2.93 };
      const duration = durations[name] ?? 1.5;
      this.composeStandingBase(pose, nowSec, 0, dt);
      const u = clamp01(this.reactionTime / duration);
      motion = { name, phase: name === 'roll' ? .25 + .75 * u : u, once: true };
      if (name === 'dodge' && this.hasPointerHover) pose.lookTarget = this.pointerWorld;
      if (u >= 1 && !this.waitForFourth) {
        if (name === 'down' || name === 'slip') this.react('recover');
        else {
          this.reaction = null;
          this.recovering = false;
          this.timeInState = 0;
          this.mode = this.airPodsInEars ? 'DANCE' : 'STAND_WAIT';
          this.prevMusicPlaying = this.airPodsInEars;
          this.rootSpring.reset(this.rootPos);
        }
      }
    } else if (this.mode === 'EXPLORE') {
      motion = this.explore(pose, proj, dt, nowSec);
      groundYLeft = pose.leftFootPos.y;
      groundYRight = pose.rightFootPos.y;
    } else if (this.mode === 'STAND_WAIT') {
      this.props.chair.setState(false, 0, this.rootPos, 0);
      const home = getProfilHomePlatform(proj);
      const shell = getConsoleShellWorldRect(proj);
      if (home) {
        this.currentPlatform = home;
        this.rootSpring.step(
          _tmpV1.set(clamp(this.rootPos.x, home.minX, home.maxX), home.surfaceY, 0),
          dt,
          12,
          0.9
        );
        this.rootPos.copy(this.rootSpring.value);
        this.rootPos.z = 0;
      }

      pose.rootPos.copy(this.rootPos);
      this.composeStandingBase(pose, nowSec, 0, dt);

      const tIdle = this.timeInState % 12;
      motion = this.idle(pose, nowSec, dt, proj);

      const swayAmt = Math.sin(nowSec * 0.72);
      pose.pelvisSwayX = swayAmt * 0.024;
      pose.torsoYaw = Math.sin(nowSec * 0.55) * 0.07;

      // Natural varied bored micro-actions during standing wait (well clear of coat)
      if (this.accessory || this.route !== 'profil') {
        // Keep context-specific gesture targets intact.
      } else if (tIdle >= 2.2 && tIdle < 4.5) {
        // Watch glance & restless heel tap
        const w = Math.sin(((tIdle - 2.2) / 2.3) * Math.PI);
        const wEase = smoothstep(clamp01(w * 1.4));
        localToWorld(pose.rootPos, pose.facingYaw, 0.24, 1.17, 0.28, _tmpHandL);
        pose.leftHandPos.lerp(_tmpHandL, wEase);
        pose.headNodOffset = -0.13 * wEase;
        _tmpLook.set(pose.leftHandPos.x, pose.leftHandPos.y + 0.04, pose.leftHandPos.z);
        pose.lookTarget = this.rig.springs.lookAt.step(_tmpLook, dt, 6, 0.85);
        pose.rightFootPitch = Math.max(0, Math.sin(nowSec * 8.2)) * 0.09 * wEase;
      } else if (tIdle >= 4.5 && tIdle < 6.8) {
        // Casual sigh & shoulder shrug with hands resting lightly forward
        const s = Math.sin(((tIdle - 4.5) / 2.3) * Math.PI);
        const sEase = smoothstep(clamp01(s * 1.35));
        pose.leftShoulderLift = 0.024 * sEase;
        pose.rightShoulderLift = 0.024 * sEase;
        pose.torsoPitch = 0.045 * sEase;
        localToWorld(pose.rootPos, pose.facingYaw, 0.275, 0.88, 0.14, _tmpHandL);
        localToWorld(pose.rootPos, pose.facingYaw, -0.275, 0.88, 0.14, _tmpHandR);
        pose.leftHandPos.lerp(_tmpHandL, sEase);
        pose.rightHandPos.lerp(_tmpHandR, sEase);
      } else if (tIdle >= 6.8) {
        // Glance left toward where folding chair waits off-frame
        _tmpLook.set(shell.left - 0.15, pose.rootPos.y + 1.25, 0.1);
        pose.lookTarget = this.rig.springs.lookAt.step(_tmpLook, dt, 4.5, 0.86);
      } else {
        // Scan page gently left/right
        _tmpLook.set(
          pose.rootPos.x + Math.sin(nowSec * 0.85) * 0.9,
          pose.rootPos.y + 1.45 + Math.sin(nowSec * 0.6) * 0.12,
          2.2
        );
        pose.lookTarget = this.rig.springs.lookAt.step(_tmpLook, dt, 4, 0.85);
      }

      groundYLeft = pose.rootPos.y;
      groundYRight = pose.rootPos.y;

      if (!musicPlaying && !modalOpen && this.profilIdleTotalSec >= 40.0 && !this.autoMusiqueTriggered) {
        this.beginAutoGotoMusique(proj);
      } else if (this.route === 'profil' && !musicPlaying && this.timeInState >= 12.0) {
        this.fetchChairStartX = this.rootPos.x;
        this.fetchChairSide =
          home && home.minX > home.leftCornerX + 0.6 ? 1 : -1;
        this.mode = 'FETCH_CHAIR';
        this.timeInState = 0;
      }
    } else if (this.mode === 'FETCH_CHAIR') {
      const home = getProfilHomePlatform(proj);
      const shell = getConsoleShellWorldRect(proj);
      const homeX = home ? home.centerX : this.rootPos.x;
      const floorY = home ? home.surfaceY : this.rootPos.y;
      const side = this.fetchChairSide;
      const edgeX = side < 0 ? shell.left + 0.06 : shell.right - 0.06;
      const t = this.timeInState;

      if (t < 1.75) {
        // Phase 1: Walk cleanly to outer frame edge facing outward
        const pNorm = clamp01(t / 1.75);
        const u = smoothstep(pNorm);
        this.props.chair.setState(false, 0, this.rootPos, 0);
        pose.rootPos.set(lerp(this.fetchChairStartX, edgeX, u), floorY, 0);
        this.rootPos.copy(pose.rootPos);
        this.rootSpring.reset(this.rootPos);
        pose.facingYaw = this.yawSpring.step(side * 1.16, dt, 6.5, 0.84);
        this.advanceWalkAndComposeGait(pose, dt, Math.sin(pNorm * Math.PI));
        isWalkingFrame = true;
      } else if (t < 2.45) {
        // Phase 2: Reach behind frame edge and pull out folded chair
        const u = smoothstep((t - 1.75) / 0.7);
        occluderActive = true;
        this.occluder.update(true, proj, -0.06);

        pose.rootPos.set(edgeX, floorY, 0);
        this.rootPos.copy(pose.rootPos);
        this.rootSpring.reset(this.rootPos);
        pose.facingYaw = this.yawSpring.step(side * 1.15, dt, 6, 0.85);
        this.composeStandingBase(pose, nowSec, -0.02, dt, side * 1.15);

        localToWorld(pose.rootPos, pose.facingYaw, 0.22, 0.86, 0.26, _tmpHandL);
        localToWorld(pose.rootPos, pose.facingYaw, -0.20, 0.84, 0.25, _tmpHandR);
        pose.leftHandPos.copy(_tmpHandL);
        pose.rightHandPos.copy(_tmpHandR);

        _tmpChairPos.set(
          side < 0
            ? lerp(shell.left - 0.18, edgeX - 0.14, u)
            : lerp(shell.right + 0.18, edgeX + 0.14, u),
          floorY + lerp(0.24, 0.20, u),
          lerp(-0.18, 0.02, u)
        );
        this.props.chair.setState(true, 0, _tmpChairPos, pose.facingYaw, 0.18);
      } else if (t < 4.2) {
        // Phase 3: Carry folded chair cleanly beside left hip back to middle
        const pNorm = clamp01((t - 2.45) / 1.75);
        const u = smoothstep(pNorm);
        this.occluder.update(false, proj);

        pose.rootPos.set(lerp(edgeX, homeX, u), floorY, 0);
        this.rootPos.copy(pose.rootPos);
        this.rootSpring.reset(this.rootPos);
        const turnAround = smoothstep(clamp01(pNorm / 0.28));
        const turnFront = smoothstep(clamp01((pNorm - 0.76) / 0.24));
        const desiredYaw =
          pNorm < 0.28
            ? lerp(side * 1.15, -side * 1.16, turnAround)
            : lerp(-side * 1.16, 0.08, turnFront);
        pose.facingYaw = this.yawSpring.step(desiredYaw, dt, 5.2, 0.88);
        this.advanceWalkAndComposeGait(pose, dt, Math.sin(pNorm * Math.PI));
        isWalkingFrame = true;

        // Left hand grips top bar of folded chair held 36cm to his left (completely outside coat!)
        localToWorld(pose.rootPos, pose.facingYaw, 0.33, 0.84, 0.06, _tmpHandL);
        pose.leftHandPos.copy(_tmpHandL);

        localToWorld(pose.rootPos, pose.facingYaw, 0.36, 0.16, 0.04, _tmpChairPos);
        this.props.chair.setState(true, 0, _tmpChairPos, pose.facingYaw, -0.15);
      } else if (t < 5.3) {
        // Phase 4: Unfold chair BEHIND Jérôme, then sit smoothly onto it
        const u = clamp01((t - 4.2) / 1.1);
        pose.rootPos.set(homeX, floorY, 0);
        this.rootPos.copy(pose.rootPos);
        this.rootSpring.reset(this.rootPos);
        pose.facingYaw = this.yawSpring.step(0.08, dt, 6, 0.85);

        if (u < 0.5) {
          const p1 = smoothstep(u * 2);
          this.composeStandingBase(pose, nowSec, 0, dt);
          localToWorld(
            pose.rootPos,
            0.08,
            lerp(0.36, 0.0, p1) + Math.sin(p1 * Math.PI) * 0.12,
            lerp(0.16, 0.0, p1),
            lerp(0.04, -0.22, smoothstep(clamp01(p1 * 1.4))),
            this.chairPos
          );
          this.props.chair.setState(true, p1, this.chairPos, 0.08, lerp(-0.15, 0, p1));
        } else {
          const sitT = smoothstep((u - 0.5) * 2);
          localToWorld(pose.rootPos, 0.08, 0, 0, -0.22, this.chairPos);
          this.props.chair.setState(true, 1.0, this.chairPos, 0.08, 0);
          this.composeSeatedPose(pose, sitT, nowSec);
        }
      } else {
        this.chairDeployed = true;
        this.rootSpring.reset(this.rootPos);
        this.mode = 'SEATED_IDLE';
        this.timeInState = 0;
        localToWorld(this.rootPos, 0.08, 0, 0, -0.22, this.chairPos);
        this.props.chair.setState(true, 1.0, this.chairPos, 0.08, 0);
        this.composeSeatedPose(pose, 1, nowSec);
      }

      groundYLeft = pose.rootPos.y;
      groundYRight = pose.rootPos.y;
    } else if (this.mode === 'SEATED_IDLE') {
      const home = getProfilHomePlatform(proj);
      if (home) {
        this.currentPlatform = home;
        this.rootSpring.step(
          _tmpV1.set(home.centerX, home.surfaceY, 0),
          dt,
          12,
          0.9
        );
        this.rootPos.copy(this.rootSpring.value);
        this.rootPos.z = 0;
      }
      pose.rootPos.copy(this.rootPos);
      pose.facingYaw = this.yawSpring.step(0.08, dt, 6, 0.85);
      localToWorld(pose.rootPos, 0.08, 0, 0, -0.22, this.chairPos);
      this.props.chair.setState(true, 1.0, this.chairPos, 0.08, 0);
      this.composeSeatedPose(pose, 1, nowSec);

      // Cycle varied bored seated behaviors cleanly before the 40s autonomous walk
      const cycleSec = 26.0;
      const seatedPhase = this.timeInState % cycleSec;
      if (this.behavior.unlocked && this.timeInState > 26 && seatedPhase < 6) {
        pose.torsoPitch = .3; pose.headNodOffset = -.26 + .03 * Math.sin(nowSec);
      } else if (seatedPhase < 6.5) {
        // Routine A: Impatient toe tap + finger drum on outer knee
        const tap = Math.max(0, Math.sin(nowSec * 7.8));
        pose.rightFootPitch = tap * 0.11;
        pose.headNodOffset = Math.sin(nowSec * 3.9) * 0.025;
        localToWorld(
          pose.rootPos,
          pose.facingYaw,
          -0.185,
          0.635 + Math.abs(Math.sin(nowSec * 7.8)) * 0.022,
          0.26,
          _tmpHandR
        );
        pose.rightHandPos.copy(_tmpHandR);
      } else if (seatedPhase < 13.0) {
        // Routine B: Big open shoulder stretch, chest lift & sigh
        const u = clamp01((seatedPhase - 6.5) / 6.5);
        const arc = Math.sin(u * Math.PI);
        const stretch = smoothstep(clamp01(arc * 1.4));
        pose.torsoPitch = lerp(0.11, -0.10, stretch);
        pose.headNodOffset = 0.09 * stretch;
        localToWorld(pose.rootPos, pose.facingYaw, 0.34, 1.54, 0.16, _tmpHandL);
        localToWorld(pose.rootPos, pose.facingYaw, -0.34, 1.54, 0.16, _tmpHandR);
        pose.leftHandPos.lerp(_tmpHandL, stretch);
        pose.rightHandPos.lerp(_tmpHandR, stretch);
      } else if (seatedPhase < 19.5) {
        // Routine C: Lean elbows-on-knees & scan page left-right wondering what to click
        const u = clamp01((seatedPhase - 13.0) / 6.5);
        const lean = smoothstep(clamp01(Math.sin(u * Math.PI) * 1.45));
        pose.torsoPitch = lerp(0.11, 0.25, lean);
        pose.pelvisShiftZ = lerp(-0.10, -0.13, lean);
        localToWorld(pose.rootPos, pose.facingYaw, 0.17, 0.65, 0.29, _tmpHandL);
        localToWorld(pose.rootPos, pose.facingYaw, -0.17, 0.65, 0.29, _tmpHandR);
        pose.leftHandPos.lerp(_tmpHandL, lean);
        pose.rightHandPos.lerp(_tmpHandR, lean);
        _tmpLook.set(
          pose.rootPos.x + Math.sin(u * Math.PI * 2) * 1.35,
          pose.rootPos.y + 1.25,
          2.2
        );
        pose.lookTarget = this.rig.springs.lookAt.step(_tmpLook, dt, 4.5, 0.85);
      } else {
        // Routine D: Restless rock + look up toward Musique nav tab
        const u = clamp01((seatedPhase - 19.5) / 6.5);
        const rock = Math.sin(u * Math.PI * 3);
        pose.pelvisSwayX = rock * 0.025;
        pose.torsoRoll = -rock * 0.045;
        pose.leftFootPos.x += 0.03;
        pose.rightFootPos.z -= 0.05;
        const tabPeek = this.locateMusiqueTab(proj);
        pose.lookTarget = this.rig.springs.lookAt.step(tabPeek, dt, 4, 0.85);
      }

      groundYLeft = pose.rootPos.y;
      groundYRight = pose.rootPos.y;

      if (!musicPlaying && !modalOpen && this.profilIdleTotalSec >= 40.0 && !this.autoMusiqueTriggered) {
        this.beginAutoGotoMusique(proj);
      }
    } else if (this.mode === 'PUT_ON_AIRPODS') {
      const standOffset = this.airPodsStartSeated ? 0.75 : 0.0;
      const t = this.timeInState;
      pose.rootPos.copy(this.rootPos);
      pose.facingYaw = this.yawSpring.step(0.08, dt, 7, 0.85);

      if (t < standOffset) {
        // Stand up cleanly from chair & tuck chair behind out of sight
        const standProgress = smoothstep(t / 0.65);
        const sitT = 1 - standProgress;
        this.composeSeatedPose(pose, sitT, nowSec);
        const foldAmt = t < 0.48 ? 1.0 : 1.0 - smoothstep((t - 0.48) / 0.27);
        const chairVisible = t < 0.74;
        localToWorld(
          pose.rootPos,
          0.08,
          0,
          0,
          lerp(-0.22, -0.34, smoothstep(clamp01((t - 0.45) / 0.3))),
          this.chairPos
        );
        this.props.chair.setState(chairVisible, foldAmt, this.chairPos, 0.08, 0);
      } else {
        if (this.chairDeployed) {
          this.chairDeployed = false;
          this.props.chair.setState(false, 0, this.rootPos, 0);
        }

        const apT = t - standOffset;
        this.composeStandingBase(pose, nowSec, 0, dt);
        this.composePutOnAirPods(pose, airpodsState, apT, proj);
      }

      groundYLeft = pose.rootPos.y;
      groundYRight = pose.rootPos.y;
    } else if (this.mode === 'REMOVE_AIRPODS') {
      const t = this.timeInState;
      pose.rootPos.copy(this.rootPos);
      pose.facingYaw = this.yawSpring.step(0.08, dt, 7, 0.85);
      this.composeStandingBase(pose, nowSec, 0, dt);
      const finished = this.composeRemoveAirPods(pose, airpodsState, t);

      if (finished) {
        this.airPodsInEars = false;
        this.airPodsOutOfCoat = false;
        this.props.airpods.hide();
        if (this.route === 'profil') {
          this.rootSpring.reset(this.rootPos);
          this.mode = 'STAND_WAIT';
          this.timeInState = 0;
        } else {
          this.enterExitCorner(proj);
        }
      }

      groundYLeft = pose.rootPos.y;
      groundYRight = pose.rootPos.y;
    }

    if (!this.reaction && !this.drag.state && !reducedMotion && this.mode === 'FOLLOW_WAIT') {
      if (this.timeInState >= this.followDelay) {
        const nextTarget = this.pickBestPlatform(proj);
        this.beginTraverseTo(nextTarget, proj);
        // Sync pose rootPos & facingYaw immediately so TRAVERSE evaluates cleanly on this very frame
        pose.rootPos.copy(this.rootPos);
        pose.facingYaw = this.yawSpring.value;
        groundYLeft = this.rootPos.y;
        groundYRight = this.rootPos.y;
      } else {
        this.occluder.update(false, proj);
        snapshotOut.visible = false;
        snapshotOut.clickable = false;
        snapshotOut.mode = 'FOLLOW_WAIT';
        return;
      }
    }

    if (reducedMotion || this.drag.state || this.reaction) {
      this.occluder.update(false, proj);
    } else if (this.mode === 'TRAVERSE') {
      const shell = getConsoleShellWorldRect(proj);
      const pNorm = clamp01(this.timeInState / Math.max(0.5, this.traverseDuration));
      const rightSide = this.traverseEndPos.x >= (shell.left + shell.right) * 0.5;
      const side: -1 | 1 = rightSide ? 1 : -1;
      const edgeX = rightSide ? shell.right : shell.left;

      const wrap = evalSideWrapEntrance(
        pNorm,
        side,
        edgeX,
        this.traverseEndPos.x,
        this.traverseEndPos.y,
        0.08,
        pose.rootPos
      );
      occluderActive = wrap.occluderActive;
      this.occluder.update(occluderActive, proj, -0.06);
      this.rootPos.copy(pose.rootPos);
      this.rootSpring.reset(this.rootPos);
      pose.facingYaw = this.yawSpring.step(wrap.targetYaw, dt, 7, 0.84);
      this.advanceWalkAndComposeGait(pose, dt, wrap.strideAmp);
      isWalkingFrame = true;

      groundYLeft = pose.rootPos.y;
      groundYRight = pose.rootPos.y;

      if (pNorm >= 1) {
        this.occluder.update(false, proj);
        this.currentPlatform = this.targetPlatform;
        if (musicPlaying && this.pendingPutOnAirPodsAfterTraverse && !this.airPodsInEars) {
          this.pendingPutOnAirPodsAfterTraverse = false;
          this.airPodsStartSeated = false;
          this.airPodsOutOfCoat = false;
          this.putOnAirPodsRoute = this.route;
          this.mode = 'PUT_ON_AIRPODS';
        } else {
          this.pendingPutOnAirPodsAfterTraverse = false;
          this.mode = musicPlaying ? 'DANCE' : 'STAND_WAIT';
        }
        this.timeInState = 0;
      }
    } else if (this.mode === 'EXIT_CORNER') {
      const shell = getConsoleShellWorldRect(proj);
      const pauseDuration = 0.65;
      if (!this.cornerApproachDone && this.timeInState < pauseDuration) {
        pose.rootPos.copy(this.rootPos);
        this.composeStandingBase(pose, nowSec, 0, dt);
      } else {
        const walkElapsed = this.timeInState - pauseDuration;
        if (!this.cornerApproachDone) {
          this.traverseStartPos.copy(this.rootPos);
          this.cornerApproachDone = true;
          this.walkTrackingActive = false;
        }
        const edgeX = this.cornerExitSide > 0 ? shell.right : shell.left;
        const xClear = edgeX + this.cornerExitSide * 0.22;
        const xHidden = edgeX - this.cornerExitSide * 0.24;
        const clearTarget = _tmpV1.set(xClear, this.cornerPivotPos.y, 0);
        const dist = this.traverseStartPos.distanceTo(clearTarget);
        const walkDuration = clamp(0.65 + dist * 0.42, 0.8, 2.0);
        const wrapDuration = 0.55;
        const slideHideDuration = 0.55;
        const total = walkDuration + wrapDuration + slideHideDuration;

        if (walkElapsed < walkDuration) {
          // Reverse Phase 3: Walk across console floor out clear past frame edge (z = 0)
          const pNorm = clamp01(walkElapsed / walkDuration);
          const wt = smoothstep(pNorm);
          pose.rootPos.set(
            lerp(this.traverseStartPos.x, xClear, wt),
            this.cornerPivotPos.y,
            0
          );
          this.rootPos.copy(pose.rootPos);
          this.rootSpring.reset(this.rootPos);
          pose.facingYaw = this.yawSpring.step(this.cornerExitSide * 1.16, dt, 7, 0.84);
          this.advanceWalkAndComposeGait(pose, dt, 0.92);
          isWalkingFrame = true;
          occluderActive = false;
        } else if (walkElapsed < walkDuration + wrapDuration) {
          // Reverse Phase 2: Wrap around outside of border to z = -0.26 while clear of shell
          const pt = clamp01((walkElapsed - walkDuration) / wrapDuration);
          const arcZ = smoothstep(pt);
          pose.rootPos.set(
            xClear + this.cornerExitSide * Math.sin(pt * Math.PI) * 0.04,
            this.cornerPivotPos.y,
            lerp(0, -0.26, arcZ)
          );
          this.rootPos.copy(pose.rootPos);
          this.rootSpring.reset(this.rootPos);
          pose.facingYaw = this.yawSpring.step(
            this.cornerExitSide * lerp(1.16, 2.15, arcZ),
            dt,
            7.5,
            0.84
          );
          this.advanceWalkAndComposeGait(pose, dt, 0.78);
          isWalkingFrame = true;
          occluderActive = false;
        } else {
          // Reverse Phase 1: Slide strictly sideways behind vertical console border until occluded
          const st = clamp01((walkElapsed - walkDuration - wrapDuration) / slideHideDuration);
          const su = smoothstep(st);
          occluderActive = true;
          this.occluder.update(true, proj, -0.06);
          pose.rootPos.set(lerp(xClear, xHidden, su), this.cornerPivotPos.y, -0.26);
          this.rootPos.copy(pose.rootPos);
          this.rootSpring.reset(this.rootPos);
          pose.facingYaw = this.yawSpring.step(this.cornerExitSide * 2.15, dt, 7.5, 0.84);
          this.advanceWalkAndComposeGait(pose, dt, 0.62 * (1 - su));
          isWalkingFrame = true;
        }

        if (walkElapsed >= total) {
          this.occluder.update(false, proj);
          this.mode = 'WAIT_ENTRANCE';
          this.timeInState = 0;
        }
      }
      groundYLeft = pose.rootPos.y;
      groundYRight = pose.rootPos.y;
    } else if (this.mode === 'HOME_CORNER_PEEK' && this.peek) {
      if (this.scrollPause && !modalOpen && !this.peek.sideEdge) {
        const edge = scanSectionPlatforms(proj).find(p => p.id === this.peek?.ledge);
        if (!edge) {
          this.mode = 'WAIT_ENTRANCE';
          this.timeInState = 0;
          this.peek = null;
          return hide();
        }
        this.peek.y = edge.surfaceY;
      }
      const { duration, x, y, direction, wave, sideEdge } = this.peek;
      const t = this.timeInState;
      const amount = smoothstep(Math.min(t, duration - t) / .78);
      if (sideEdge) {
        pose.rootPos.set(x + direction * (lerp(-0.28, 0.12, amount)), y, -0.18);
        this.rootPos.copy(pose.rootPos);
        this.composeStandingBase(pose, nowSec, 0, dt, -direction * .52);
        pose.headTiltRoll = direction * .16 * amount;
        pose.torsoRoll = -direction * .14 * amount;
        pose.lookTarget = _tmpLook.set(0, y + .65, 2);
        this.occluder.update(true, proj, -0.06);
      } else {
        pose.rootPos.set(x + direction * .08 * (1 - amount), y - 1.86 + amount * .79, 0);
        this.rootPos.copy(pose.rootPos);
        this.composeStandingBase(pose, nowSec, 0, dt, -direction * .35);
        pose.headTiltRoll = direction * .18 * amount;
        pose.torsoRoll = -direction * .08 * amount;
        this.occluder.maskBelow(y, proj);
      }
      const close = this.hasPointerHover && Math.abs(this.pointerWorld.x - x) < .9;
      pose.lookTarget = close ? this.pointerWorld : _tmpLook.set(0, y + .5, 2);
      motion = { name: wave || close ? 'wave' : 'look', weight: .84 };
      occluderActive = true;
      if (t >= duration) {
        this.mode = 'WAIT_ENTRANCE';
        this.timeInState = 0;
        this.peek = null;
        return hide();
      }
    } else if (this.mode === 'HOME_CLICK_SOUND') {
      const shell = getConsoleShellWorldRect(proj);
      const t = this.timeInState;
      const walkEnd = 1.85;
      const reachEnd = 2.75;
      const totalEnd = 3.25;

      const btnEl = document.querySelector<HTMLElement>('[data-home-sound-btn]');
      if (btnEl) {
        const r = btnEl.getBoundingClientRect();
        this.homeSoundTargetPos.set(
          pxToWorldX(r.left + r.width * 0.5, proj),
          pxToWorldY(r.top + r.height * 0.5, proj),
          0.24
        );
      }

      if (t < walkEnd) {
        const pNorm = clamp01(t / walkEnd);
        const wrap = evalSideWrapEntrance(
          pNorm,
          1,
          shell.right,
          this.traverseEndPos.x,
          this.traverseEndPos.y,
          0.42,
          pose.rootPos
        );
        occluderActive = wrap.occluderActive;
        this.occluder.update(occluderActive, proj, -0.06);
        this.rootPos.copy(pose.rootPos);
        this.rootSpring.reset(this.rootPos);

        pose.facingYaw = this.yawSpring.step(wrap.targetYaw, dt, 7, 0.85);
        this.advanceWalkAndComposeGait(pose, dt, wrap.strideAmp);
        isWalkingFrame = true;
      } else {
        this.occluder.update(false, proj);
        pose.rootPos.copy(this.traverseEndPos);
        this.rootPos.copy(pose.rootPos);
        this.rootSpring.reset(this.rootPos);

        pose.facingYaw = this.yawSpring.step(0.42, dt, 7, 0.85);
        this.composeStandingBase(pose, nowSec, 0, dt, 0.42);
        pose.lookTarget = this.rig.springs.lookAt.step(this.homeSoundTargetPos, dt, 8, 0.85);

        // Reach cleanly with the near hand (+X = leftHand when button is to viewer's right of rootPos)
        const useLeftHand = this.homeSoundTargetPos.x >= pose.rootPos.x - 0.02;
        const sideX = useLeftHand ? 0.292 : -0.292;
        const targetHand = useLeftHand ? pose.leftHandPos : pose.rightHandPos;

        if (t < reachEnd) {
          const rNorm = clamp01((t - walkEnd) / (reachEnd - walkEnd));
          const reachAmt =
            rNorm < 0.55
              ? smoothstep(rNorm / 0.55)
              : rNorm < 0.72
                ? 1 - 0.12 * Math.sin(((rNorm - 0.55) / 0.17) * Math.PI)
                : 1 - smoothstep((rNorm - 0.72) / 0.28) * 0.25;

          localToWorld(pose.rootPos, pose.facingYaw, sideX, 0.80, 0.06, _tmpV1);
          _tmpHandR.copy(_tmpV1).lerp(this.homeSoundTargetPos, reachAmt);
          targetHand.copy(_tmpHandR);
          pose.torsoPitch = reachAmt * 0.10;

          if (!this.homeClickFired && rNorm >= 0.62) {
            this.homeClickFired = true;
            this.dipSpring.velocity -= 0.45;
            this.homeClickSoundCallback?.();
            this.homeClickSoundCallback = null;
          }
        } else {
          const backNorm = clamp01((t - reachEnd) / (totalEnd - reachEnd));
          const easeBack = smoothstep(backNorm);
          localToWorld(pose.rootPos, pose.facingYaw, sideX, 0.82, 0.08, _tmpV1);
          _tmpHandR.copy(this.homeSoundTargetPos).lerp(_tmpV1, easeBack);
          targetHand.copy(_tmpHandR);
          pose.facingYaw = this.yawSpring.step(lerp(0.42, 0.12, easeBack), dt, 7, 0.85);

          if (t >= totalEnd) {
            this.homeVideoDancing = true;
            this.danceMove = 'two-step';

            this.mode = 'DANCE';
            this.timeInState = 0;
          }
        }
      }

      groundYLeft = pose.rootPos.y;
      groundYRight = pose.rootPos.y;
    } else if (this.mode === 'AUTO_GOTO_MUSIQUE') {
      const shell = getConsoleShellWorldRect(proj);
      const t = this.timeInState;

      if (this.autoMusiqueStage === 'climb_nav') {
        const standUpDur = this.airPodsStartSeated ? 0.68 : 0.0;
        if (t < standUpDur) {
          const standProgress = smoothstep(t / 0.62);
          const sitT = 1 - standProgress;
          pose.rootPos.copy(this.rootPos);
          pose.facingYaw = this.yawSpring.step(0.08, dt, 7, 0.85);
          this.composeSeatedPose(pose, sitT, nowSec);
          const foldAmt = t < 0.44 ? 1.0 : 1.0 - smoothstep((t - 0.44) / 0.24);
          const chairVisible = t < 0.66;
          localToWorld(
            pose.rootPos,
            0.08,
            0,
            0,
            lerp(-0.22, -0.34, smoothstep(clamp01((t - 0.40) / 0.26))),
            this.chairPos
          );
          this.props.chair.setState(chairVisible, foldAmt, this.chairPos, 0.08, 0);
          groundYLeft = pose.rootPos.y;
          groundYRight = pose.rootPos.y;
        } else {
          if (this.chairDeployed) {
            this.chairDeployed = false;
            this.props.chair.setState(false, 0, this.rootPos, 0);
          }

          const elapsed = t - standUpDur;
          const walkDur = 0.75;
          const climbDur = clamp((this.autoMusiqueLadderTop.y - this.autoMusiqueLadderBottom.y) * .36, 1.85, 5.5);
          const tapDur = 0.55;
          const descent = elapsed - (walkDur + climbDur + 4);
          const ct = descent > 0 ? Math.max(walkDur, walkDur + climbDur - descent) : elapsed;
          const ladderBase = this.autoMusiqueLadderBottom;
          const ladderTop = this.autoMusiqueLadderTop;

          if (ct < walkDur) {
            const u = smoothstep(ct / walkDur);
            this.props.ladder.setPlacement(
              true,
              ladderBase,
              ladderTop,
              smoothstep(clamp01((u - 0.15) / 0.75))
            );
            pose.rootPos.set(
              lerp(this.traverseStartPos.x, ladderBase.x, u),
              ladderBase.y,
              lerp(0, ladderBase.z + 0.16, u)
            );
            this.rootPos.copy(pose.rootPos);
            this.rootSpring.reset(this.rootPos);
            const walkDir = Math.sign(ladderBase.x - this.traverseStartPos.x) || 1;
            const targetYaw =
              u < 0.75
                ? walkDir * 0.9
                : lerp(walkDir * 0.9, Math.PI - 0.14, (u - 0.75) / 0.25);
            pose.facingYaw = this.yawSpring.step(targetYaw, dt, 7, 0.85);
            this.advanceWalkAndComposeGait(pose, dt, Math.sin(u * Math.PI) * 0.85);
            isWalkingFrame = true;
            groundYLeft = pose.rootPos.y;
            groundYRight = pose.rootPos.y;
          } else if (ct < walkDur + climbDur) {
            const pNorm = clamp01((ct - walkDur) / climbDur);
            this.props.ladder.setPlacement(true, ladderBase, ladderTop, 1);
            const highest = this.props.ladder.rungCount - 1;
            const climbRung = Math.max(0, highest - 4) * smoothstep(pNorm);
            motion = { name: 'ladder', phase: climbRung / 2, weight: .42, contacts: true };
            if (descent >= climbDur) {
              this.props.ladder.root.visible = false;
              this.mode = 'STAND_WAIT';
              this.timeInState = 0;
              this.rootSpring.reset(this.rootPos);
            }
            // Alternate planted feet. Both land on the same rung to point.
            const step = (offset: number) => {
              const start = Math.floor((climbRung + offset) / 2) * 2 - offset;
              return clamp(start + 2 * smoothstep(climbRung - start), 0, Math.max(0, highest - 4));
            };
            const rungL = step(0);
            const rungR = step(1);
            this.props.ladder.getRungWorldPos(rungL, -.10, _tmpFootL);
            this.props.ladder.getRungWorldPos(rungR, .10, _tmpFootR);
            this.props.ladder.getRungWorldPos(Math.min(highest, rungR + 5), -.17, _tmpHandL);
            this.props.ladder.getRungWorldPos(Math.min(highest, rungL + 5), .17, _tmpHandR);
            this.props.ladder.getRungWorldPos(climbRung, 0, _tmpRungL);

            pose.rootPos.set(_tmpRungL.x, _tmpRungL.y - 0.04, _tmpRungL.z + 0.14);
            this.rootPos.copy(pose.rootPos);
            this.rootSpring.reset(this.rootPos);
            pose.facingYaw = this.yawSpring.step(Math.PI - 0.14, dt, 7, 0.85);
            pose.pelvisDip = -0.04;
            pose.torsoPitch = 0.08;
            pose.leftFootPos.copy(_tmpFootL);
            pose.rightFootPos.copy(_tmpFootR);
            pose.leftHandPos.copy(_tmpHandL);
            pose.rightHandPos.copy(_tmpHandR);
            _tmpLook.copy(this.autoMusiqueTabPos);
            pose.lookTarget = this.rig.springs.lookAt.step(_tmpLook, dt, 6, 0.85);

            groundYLeft = pose.leftFootPos.y;
            groundYRight = pose.rightFootPos.y;
          } else {
            const pt = clamp01((ct - walkDur - climbDur) / tapDur);
            this.props.ladder.setPlacement(true, ladderBase, ladderTop, 1);
            const highest = this.props.ladder.rungCount - 1;
            const stance = Math.max(0, highest - 4);
            this.props.ladder.getRungWorldPos(stance, 0, _tmpRungR);
            pose.rootPos.set(_tmpRungR.x, _tmpRungR.y - 0.04, _tmpRungR.z + 0.14);
            this.rootPos.copy(pose.rootPos);
            this.rootSpring.reset(this.rootPos);
            pose.facingYaw = this.yawSpring.step(Math.PI - 0.18, dt, 7, 0.85);

            this.props.ladder.getRungWorldPos(stance, -0.10, pose.leftFootPos);
            this.props.ladder.getRungWorldPos(stance, 0.10, pose.rightFootPos);
            this.props.ladder.getRungWorldPos(highest, -0.17, pose.leftHandPos);
            this.props.ladder.getRungWorldPos(highest, 0.17, _tmpHandR);

            const tapReach =
              pt < 0.55
                ? smoothstep(pt / 0.55)
                : 1 - smoothstep((pt - 0.55) / 0.45) * 0.35;
            pose.rightHandPos.copy(_tmpHandR).lerp(this.autoMusiqueTabPos, tapReach);
            pose.lookTarget = this.rig.springs.lookAt.step(this.autoMusiqueTabPos, dt, 7, 0.85);
            groundYLeft = pose.leftFootPos.y;
            groundYRight = pose.rightFootPos.y;

            this.invited = true;
          }
        }
      } else {
        // Stage 2: point at Play without starting playback.
        this.autoMusiquePlayBtnPos.copy(this.locateMusiquePlayButton(proj));
        const standY = clamp(this.autoMusiquePlayBtnPos.y - 1.24, shell.bottom + .04, shell.top - 1.71);
        const standX = clamp(
          this.autoMusiquePlayBtnPos.x - 0.30,
          shell.left + 0.35,
          shell.right - 0.35
        );
        this.traverseEndPos.set(standX, standY, 0);

        const walkEnd = 1.85;
        const reachEnd = 4.55;
        const totalEnd = 5;

        if (t < walkEnd) {
          const pNorm = clamp01(t / walkEnd);
          const edgeX = this.autoMusiqueSide < 0 ? shell.left : shell.right;
          const wrap = evalSideWrapEntrance(
            pNorm,
            this.autoMusiqueSide,
            edgeX,
            this.traverseEndPos.x,
            this.traverseEndPos.y,
            0.36,
            pose.rootPos
          );
          occluderActive = wrap.occluderActive;
          this.occluder.update(occluderActive, proj, -0.06);
          this.rootPos.copy(pose.rootPos);
          this.rootSpring.reset(this.rootPos);
          pose.facingYaw = this.yawSpring.step(wrap.targetYaw, dt, 7, 0.85);
          this.advanceWalkAndComposeGait(pose, dt, wrap.strideAmp);
          isWalkingFrame = true;
        } else {
          this.occluder.update(false, proj);
          pose.rootPos.copy(this.traverseEndPos);
          this.rootPos.copy(pose.rootPos);
          this.rootSpring.reset(this.rootPos);
          pose.facingYaw = this.yawSpring.step(0.36, dt, 7, 0.85);
          this.composeStandingBase(pose, nowSec, 0, dt, 0.36);
          pose.lookTarget = this.rig.springs.lookAt.step(this.autoMusiquePlayBtnPos, dt, 8, 0.85);

          const useLeftHand = this.autoMusiquePlayBtnPos.x >= pose.rootPos.x - 0.02;
          const sideX = useLeftHand ? 0.292 : -0.292;
          const targetHand = useLeftHand ? pose.leftHandPos : pose.rightHandPos;

          if (t < reachEnd) {
            const rNorm = clamp01((t - walkEnd) / (reachEnd - walkEnd));
            const reachAmt =
              rNorm < 0.55
                ? smoothstep(rNorm / 0.55)
                : rNorm < 0.75
                  ? 1 - 0.12 * Math.sin(((rNorm - 0.55) / 0.20) * Math.PI)
                  : 1 - smoothstep((rNorm - 0.75) / 0.25) * 0.25;

            localToWorld(pose.rootPos, pose.facingYaw, sideX, 0.82, 0.06, _tmpV1);
            _tmpHandR.copy(_tmpV1).lerp(this.autoMusiquePlayBtnPos, reachAmt);
            targetHand.copy(_tmpHandR);
            pose.torsoPitch = reachAmt * 0.09;

          } else {
            const backNorm = clamp01((t - reachEnd) / (totalEnd - reachEnd));
            const easeBack = smoothstep(backNorm);
            localToWorld(pose.rootPos, pose.facingYaw, sideX, 0.84, 0.08, _tmpV1);
            _tmpHandR.copy(this.autoMusiquePlayBtnPos).lerp(_tmpV1, easeBack);
            targetHand.copy(_tmpHandR);
            pose.facingYaw = this.yawSpring.step(lerp(0.36, 0.08, easeBack), dt, 7, 0.85);

            if (t >= totalEnd) {
              this.invited = false;
              this.enterExitCorner(proj);
            }
          }
        }

        groundYLeft = pose.rootPos.y;
        groundYRight = pose.rootPos.y;
      }
    } else if (this.mode === 'REMOTE_PLAY' && this.manualMove) {
      const home = getProfilHomePlatform(proj);
      if (home) {
        this.currentPlatform = home;
        this.rootSpring.step(
          _tmpV1.set(clamp(home.centerX, home.minX, home.maxX), home.surfaceY, 0),
          dt,
          10,
          0.9
        );
        this.rootPos.copy(this.rootSpring.value);
        this.rootPos.z = 0;
      }

      this.manualTime += dt;
      pose.rootPos.copy(this.rootPos);
      const mv = this.manualMove;

      if (mv.kind === 'chair') {
        const sitT = smoothstep(clamp01(this.manualTime / 0.45));
        this.chairDeployed = true;
        pose.facingYaw = this.yawSpring.step(0.08, dt, 6, 0.85);
        localToWorld(pose.rootPos, 0.08, 0, 0, -0.22, this.chairPos);
        this.props.chair.setState(true, sitT, this.chairPos, 0.08, 0);
        this.composeSeatedPose(pose, sitT, nowSec);
      } else if (mv.kind === 'ladder') {
        const base = _tmpV1.set(this.rootPos.x, this.rootPos.y, -0.14);
        const top = _tmpRungL.set(this.rootPos.x, this.rootPos.y + 1.95, -0.18);
        this.props.ladder.setPlacement(true, base, top, smoothstep(clamp01(this.manualTime / 0.35)));
        pose.facingYaw = this.yawSpring.step(Math.PI - 0.14, dt, 7, 0.85);
        this.composeStandingBase(pose, nowSec, 0, dt, Math.PI - 0.14);
        motion = { name: 'ladder', weight: 0.92 };
      } else if (mv.kind === 'dance' && mv.dance) {
        this.danceMove = mv.dance;
        let danceAudio = audio;
        if (!musicPlaying) {
          const bpm = 124;
          const beatsTotal = nowSec * (bpm / 60);
          const beatPhase = beatsTotal - Math.floor(beatsTotal);
          const beatIdx = Math.floor(beatsTotal);
          const beatInBar = ((beatIdx % 4) + 1) as 1 | 2 | 3 | 4;
          const barIndex = Math.floor(beatIdx / 4);
          const barPhase = (beatsTotal % 4) / 4;
          const phrase = (beatsTotal % 32) / 32;
          const kick = Math.pow(Math.max(0, 1 - beatPhase * 2.4), 2);
          danceAudio = {
            playing: true,
            awake: 1,
            groove: 0.78,
            breakAmt: mv.dance === 'chill-nod' || mv.dance === 'sway' ? 0.65 : 0,
            buildup: mv.dance === 'build' ? (barPhase + (barIndex % 2)) * 0.5 : 0,
            drop: 0,
            bass: 0.72 * kick,
            mid: 0.55,
            high: 0.48,
            beat: kick,
            downbeat: beatInBar === 1 ? kick : 0,
            beatPhase,
            barPhase,
            phrase,
            bpm,
            beatInBar,
            barIndex,
            activeCue: mv.dance === 'build' ? 'buildup' : null,
            cueImpulse: 0,
            cueMoveHint: null,
          };
        }
        this.composeDanceMove(pose, dt, danceAudio, reducedMotion);
      } else if (mv.kind === 'clip' && mv.clip) {
        pose.facingYaw = this.yawSpring.step(0.08, dt, 6.5, 0.85);
        this.composeStandingBase(pose, nowSec, 0, dt, 0.08);
        if (mv.once) {
          const clip = mv.clip !== 'Bass_Beats' ? this.graph.library.get(mv.clip) : undefined;
          const dur = Math.max(0.5, clip?.duration ?? 1.4);
          motion = { name: mv.clip, weight: 1, once: true, phase: clamp01(this.manualTime / dur) };
        } else {
          motion = { name: mv.clip, weight: 1 };
        }
      }

      groundYLeft = pose.rootPos.y;
      groundYRight = pose.rootPos.y;
    } else if (this.mode === 'DANCE') {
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
          this.beginTraverseTo(this.pickBestPlatform(proj), proj);
        }
      }

      pose.rootPos.copy(this.rootPos);
      let danceAudio = audio;
      if (this.homeVideoDancing && !musicPlaying) {
        const bpm = 122;
        const beatsTotal = nowSec * (bpm / 60);
        const beatPhase = beatsTotal - Math.floor(beatsTotal);
        const beatIdx = Math.floor(beatsTotal);
        const beatInBar = ((beatIdx % 4) + 1) as 1 | 2 | 3 | 4;
        const barIndex = Math.floor(beatIdx / 4);
        const barPhase = (beatsTotal % 4) / 4;
        const phrase = (beatsTotal % 32) / 32;
        const kick = Math.pow(Math.max(0, 1 - beatPhase * 2.4), 2);
        danceAudio = {
          playing: true,
          awake: 1,
          groove: 0.72,
          breakAmt: 0,
          drop: 0,
          bass: 0.65 * kick + 0.25,
          mid: 0.52,
          high: 0.45,
          beat: kick,
          downbeat: beatInBar === 1 ? kick : 0,
          beatPhase,
          barPhase,
          phrase,
          bpm,
          beatInBar,
          barIndex,
          activeCue: null,
          cueImpulse: 0,
          cueMoveHint: null,
        };
      }
      motion = this.music.sample(danceAudio, nowSec, this.behavior.unlocked);
      this.danceMove = this.music.dance;
      this.composeDanceMove(pose, dt, danceAudio, reducedMotion);
      if (this.cooldown > 0) {
        motion = undefined;
        this.composeStandingBase(pose, nowSec, 0, dt, -.7);
        pose.headNodOffset = -.2;
      }
      groundYLeft = pose.rootPos.y;
      groundYRight = pose.rootPos.y;
    }

    if (!isWalkingFrame) {
      this.walkTrackingActive = false;
    }

    if (isWalkingFrame && !motion) {
      const stealth = this.mode === 'TRAVERSE' && this.route !== 'profil';
      const name = stealth ? (this.traverseEndPos.x < 0 || this.returning ? 'cover' : 'sneak') : this.mode === 'EXIT_CORNER' ? 'swagger' : 'walk';
      motion = { name, phase: this.walkDistance / (stealth ? 3.34 : name === 'walk' ? 1.66 : 2.34), weight: .55, contacts: true };
    }
    if (this.scrollPause && this.currentPlatform && proj.isMobile && !musicPlaying && this.mode === 'STAND_WAIT') {
      motion = { name: 'crouch', phase: .65, weight: .42, contacts: true };
      pose.pelvisDip = -.14;
      pose.leftHandPos.set(this.rootPos.x + .25, this.rootPos.y + .65, .16);
    }
    this.mocapWeight = this.graph.step(motion, dt);
    pose.lockContacts = motion?.contacts;
    const dipVal = this.dipSpring.step(0, dt, 10.5, 0.58);
    pose.pelvisDip += clamp(dipVal * 0.055, -0.13, 0.07);

    // Filter foot offsets in character-local space so rapid yaw turns NEVER cross/tangle legs!
    if (this.mocapWeight < 0.999) {
      const footHz = isWalkingFrame ? 14 : 13.5;
      const handHz =
        this.mode === 'PUT_ON_AIRPODS' ||
          this.mode === 'REMOVE_AIRPODS' ||
          this.mode === 'HOME_CLICK_SOUND'
          ? 13.5
          : 12.5;

      const cY = Math.cos(pose.facingYaw);
      const sY = Math.sin(pose.facingYaw);
      const toLocalFoot = (worldF: THREE.Vector3, out: THREE.Vector3) => {
        const rx = worldF.x - pose.rootPos.x;
        const ry = worldF.y - pose.rootPos.y;
        const rz = worldF.z - pose.rootPos.z;
        return out.set(rx * cY - rz * sY, ry, rx * sY + rz * cY);
      };

      toLocalFoot(pose.leftFootPos, _tmpFootL);
      this.rig.springs.leftFoot.step(_tmpFootL, dt, footHz, 0.88);
      localToWorld(
        pose.rootPos,
        pose.facingYaw,
        this.rig.springs.leftFoot.value.x,
        this.rig.springs.leftFoot.value.y,
        this.rig.springs.leftFoot.value.z,
        pose.leftFootPos
      );

      toLocalFoot(pose.rightFootPos, _tmpFootR);
      this.rig.springs.rightFoot.step(_tmpFootR, dt, footHz, 0.88);
      localToWorld(
        pose.rootPos,
        pose.facingYaw,
        this.rig.springs.rightFoot.value.x,
        this.rig.springs.rightFoot.value.y,
        this.rig.springs.rightFoot.value.z,
        pose.rightFootPos
      );

      pose.leftHandPos.copy(this.rig.springs.leftHand.step(pose.leftHandPos, dt, handHz, 0.86));
      pose.rightHandPos.copy(this.rig.springs.rightHand.step(pose.rightHandPos, dt, handHz, 0.86));
    }

    // Subtle gaze tracking toward pointer when idle/dancing
    if (
      !pose.lookTarget &&
      this.hasPointerHover &&
      (this.mode === 'STAND_WAIT' || this.mode === 'SEATED_IDLE' || this.mode === 'DANCE')
    ) {
      const d = this.pointerWorld.distanceTo(pose.rootPos);
      if (d < 4.5) {
        _tmpLook.set(
          this.pointerWorld.x,
          clamp(this.pointerWorld.y, pose.rootPos.y + 0.95, pose.rootPos.y + 2.10),
          this.pointerWorld.z
        );
        pose.lookTarget = this.rig.springs.lookAt.step(_tmpLook, dt, 5, 0.85);
      }
    }

    this.rig.themeUniforms.uBeatGlow.value =
      musicPlaying || (this.route === 'home' && this.homeVideoDancing)
        ? clamp01(
          musicPlaying
            ? audio.beat * 0.85 + audio.drop * 0.6
            : 0.45 + 0.35 * Math.sin(nowSec * 12.7)
        )
        : 0;

    if (
      !occluderActive &&
      this.mode !== 'EXIT_CORNER' &&
      this.mode !== 'FETCH_CHAIR' &&
      this.mode !== 'HOME_CLICK_SOUND' &&
      this.mode !== 'HOME_CORNER_PEEK' &&
      this.mode !== 'AUTO_GOTO_MUSIQUE'
    ) {
      this.occluder.update(false, proj);
    }

    applyFullBodyPose(this.rig, pose, groundYLeft, groundYRight, this.mocapWeight, dt);

    // Keep end-effector springs seeded to actual mocap positions when purely in Bass_Beats
    if (this.mocapWeight >= 0.999) {
      this.rig.leftHandRef.getWorldPosition(_tmpV1);
      this.rig.springs.leftHand.reset(_tmpV1);
      this.rig.rightHandRef.getWorldPosition(_tmpV1);
      this.rig.springs.rightHand.reset(_tmpV1);
      const cY = Math.cos(pose.facingYaw);
      const sY = Math.sin(pose.facingYaw);
      this.rig.leftFootRef.getWorldPosition(_tmpV1);
      const lxL = (_tmpV1.x - pose.rootPos.x) * cY - (_tmpV1.z - pose.rootPos.z) * sY;
      const lyL = Math.max(0, _tmpV1.y - this.rig.ankleHeightOffset - groundYLeft);
      const lzL = (_tmpV1.x - pose.rootPos.x) * sY + (_tmpV1.z - pose.rootPos.z) * cY;
      this.rig.springs.leftFoot.reset(_tmpFootL.set(lxL, lyL, lzL));

      this.rig.rightFootRef.getWorldPosition(_tmpV1);
      const lxR = (_tmpV1.x - pose.rootPos.x) * cY - (_tmpV1.z - pose.rootPos.z) * sY;
      const lyR = Math.max(0, _tmpV1.y - this.rig.ankleHeightOffset - groundYRight);
      const lzR = (_tmpV1.x - pose.rootPos.x) * sY + (_tmpV1.z - pose.rootPos.z) * cY;
      this.rig.springs.rightFoot.reset(_tmpFootR.set(lxR, lyR, lzR));
    }

    // Update AirPods AFTER applyFullBodyPose so ear, pinch, and inner-coat anchors reflect solved bone transforms
    this.props.airpods.setState(airpodsState);

    this.dress(this.accessory, pose.facingYaw);
    const head = this.rig.headRef.getWorldPosition(_tmpLook);
    const floorY = this.mode === 'HOME_CORNER_PEEK' && this.peek ? this.peek.y : pose.rootPos.y;
    const fallen = this.reaction === 'down' || this.reaction === 'recover' || this.reaction === 'roll';
    const top = Math.max(head.y + .21, floorY + (fallen ? .35 : .12));
    const width = Math.round(clamp((fallen ? 1.48 : .62) * proj.pxPerMeter, 44, 180));
    snapshotOut.visible = true;
    snapshotOut.clickable = !modalOpen && !(proj.isMobile && this.scrollPause) && !this.recovering && (this.drag.state === 'held' ||
      (!this.drag.state && (this.mode === 'STAND_WAIT' || this.mode === 'SEATED_IDLE' ||
        this.mode === 'DANCE' || this.mode === 'HOME_CORNER_PEEK')));
    snapshotOut.mode = this.mode;
    snapshotOut.screenX = worldToPxX(lerp(pose.rootPos.x, head.x, .4), proj) - width / 2;
    snapshotOut.screenY = worldToPxY(top, proj);
    snapshotOut.widthPx = width;
    snapshotOut.heightPx = Math.max(40, (top - floorY) * proj.pxPerMeter);
    // Preserve the real transport controls underneath the transparent hit area.
    if (snapshotOut.clickable && !this.drag.state && (this.route === 'home' || this.route === 'musique')) {
      const player = document.querySelector(this.route === 'home' ? '.home-player-bar' : '.music-mini-player');
      const box = player?.getBoundingClientRect();
      if (box && snapshotOut.screenX < box.right && snapshotOut.screenX + width > box.left &&
        snapshotOut.screenY < box.bottom && snapshotOut.screenY + snapshotOut.heightPx > box.top) {
        const above = box.top - snapshotOut.screenY;
        const below = snapshotOut.screenY + snapshotOut.heightPx - box.bottom;
        snapshotOut.heightPx = Math.max(0, above, below);
        if (below > above) snapshotOut.screenY = box.bottom;
        if (snapshotOut.heightPx < 36) snapshotOut.clickable = false;
      }
    }
  }

  private idle(pose: PoseTargets, now: number, dt: number, proj: ViewportProjection): Motion | undefined {
    const t = this.timeInState;
    const idx = Math.floor(t / 4);
    if (idx !== this.idleIndex) {
      this.idleIndex = idx;
      this.idleMove = pickVaried<Move>(['idle', 'relax', 'look'], this.idleMove);
      const choices: Accessory[] = ['phone', 'cup'];
      this.idleProp = this.behavior.unlocked && Math.random() < .22 ? pickVaried(choices, this.idleProp) : null;
    }
    if (this.returning && t < 2.8) return { name: 'wave', weight: .82 };
    this.returning = false;
    if (this.route !== 'profil' && this.currentPlatform) {
      const matched = scanSectionPlatforms(proj).find(a => a.id === this.currentPlatform?.id);
      if (matched) {
        this.currentPlatform = matched;
        const step = matched.surfaceY - this.rootPos.y;
        this.rootPos.y += step;
        pose.rootPos.y += step;
        for (const v of [pose.leftFootPos, pose.rightFootPos, pose.leftHandPos, pose.rightHandPos]) v.y += step;
      } else if (!this.scrollPause) {
        this.beginTraverseTo(this.pickBestPlatform(proj), proj);
      }
    }
    const f = (t % 4) / 4;
    const amp = smoothstep(Math.min(f, 1 - f) * 6);
    if (this.idleProp && amp > .04) {
      this.accessory = this.idleProp;
      const phone = this.accessory === 'phone';
      const wrist = phone ? pose.rightHandPos : pose.leftHandPos;
      localToWorld(pose.rootPos, pose.facingYaw, phone ? -.21 : .19, 1.23, .33, _tmpHandL);
      wrist.lerp(_tmpHandL, amp);
      pose.lookTarget = this.rig.springs.lookAt.step(wrist, dt, 4, .82);
      return;
    }
    if (idx % 2 === 1 && this.route !== 'profil') {
      const platform = this.currentPlatform;
      _tmpLook.set(platform?.centerX ?? 0, pose.rootPos.y + 1.25, 1.5);
      if (this.route === 'motion') {
        for (const side of [-1, 1]) {
          const wrist = side > 0 ? pose.leftHandPos : pose.rightHandPos;
          localToWorld(pose.rootPos, pose.facingYaw, side * .21, 1.48, .31, _tmpHandL);
          wrist.lerp(_tmpHandL, amp);
        }
      } else if (this.route === 'design') {
        pose.headTiltRoll = .17 * amp;
        pose.torsoPitch = -.1 * amp;
        pose.leftFootPos.z -= .14 * amp;
      } else if (this.route === 'musique') {
        pose.headNodOffset = .13 * Math.sin(now * 8);
        localToWorld(pose.rootPos, 0, -.25 + .1 * Math.sin(now * 4), 1.1, .35, pose.rightHandPos);
      } else if (this.route === 'outils') {
        pose.torsoPitch = .21 * amp;
        return { name: 'press', weight: .6, phase: f, once: true };
      } else {
        _tmpLook.set(0, 0, 1);
        pose.torsoYaw = -.28 * Math.sign(pose.rootPos.x);
      }
      pose.lookTarget = this.rig.springs.lookAt.step(_tmpLook, dt, 5, .84);
      return;
    }
    if (this.hasPointerHover && this.behavior.unlocked &&
      this.pointerWorld.distanceTo(pose.rootPos) < 3.3 && idx % 3 === 2) {
      const wrist = this.pointerWorld.x > pose.rootPos.x ? pose.leftHandPos : pose.rightHandPos;
      wrist.lerp(_tmpV1.set(this.pointerWorld.x, this.pointerWorld.y, .39), amp);
      pose.lookTarget = this.pointerWorld;
      return;
    }
    if (this.route === 'profil' && t % 12 > 2.2 && t % 12 < 4.5) return;
    return { name: this.idleMove, weight: .78 };
  }

  private beginExplore(proj: ViewportProjection) {
    this.nextMove += random(6, 12);
    const platforms = scanSectionPlatforms(proj).filter(a => a.id !== this.currentPlatform?.id);
    const nearby = platforms.filter(a => Math.abs(a.surfaceY - this.rootPos.y) > .24 &&
      canStandHere(proj, a.centerX, a.surfaceY));
    if (!nearby.length) return;
    this.graph.library.preload('climb');
    this.level = nearby[Math.floor(Math.random() * nearby.length)];
    const height = this.rootPos.y - this.level.surfaceY;
    this.jumpDown = height > .26 && height < 1.55 && Math.abs(this.rootPos.x - this.level.centerX) < 1.3 && Math.random() < .4;
    this.climbKind = this.level.surfaceY < this.rootPos.y ? 'descend' : pickVaried(['hang', 'shimmy', 'ladder'] as const, null);
    this.traverseStartPos.copy(this.rootPos);
    this.traverseEndPos.set(this.level.centerX, this.level.surfaceY, 0);
    this.timeInState = 0;
    this.mode = 'EXPLORE';
  }

  private explore(pose: PoseTargets, proj: ViewportProjection, dt: number, now: number): Motion | undefined {
    const a = this.traverseStartPos, b = this.traverseEndPos, t = this.timeInState;
    const end = this.level;
    const dest = scanSectionPlatforms(proj).find(p => p.id === end?.id);
    if (!dest || !end) {
      this.props.ladder.root.visible = false;
      this.beginTraverseTo(this.pickBestPlatform(proj), proj);
      this.composeStandingBase(pose, now, 0, dt);
      return;
    }
    b.set(dest.centerX, dest.surfaceY, 0);
    const up = b.y > a.y;
    const startX = up ? b.x : a.x;
    const dx = b.x - a.x;
    if (this.jumpDown && !up) {
      // 0.24 s crouch, ballistic arc, then absorb the landing through the knees.
      const launch = 1.55, gravity = 11.5;
      const flight = (launch + Math.sqrt(launch ** 2 + 2 * gravity * (a.y - b.y))) / gravity;
      const elapsed = clamp(t - .24, 0, flight);
      const landing = t - .24 - flight;
      pose.rootPos.lerpVectors(a, b, elapsed / flight);
      pose.rootPos.y = a.y + launch * elapsed - .5 * gravity * elapsed ** 2;
      this.rootPos.copy(pose.rootPos);
      this.rootSpring.reset(this.rootPos);
      const dip = t < .24 ? Math.sin(t * Math.PI / .24) : landing > 0 ? Math.sin(clamp01(landing / .34) * Math.PI) : 0;
      this.composeStandingBase(pose, now, -.19 * dip, dt, .35 * Math.sign(dx));
      const air = Math.sin(Math.PI * elapsed / flight);
      pose.leftHandPos.x += .29 * air;
      pose.rightHandPos.x -= .29 * air;
      pose.leftHandPos.y += .35 * air;
      pose.rightHandPos.y += .35 * air;
      pose.torsoPitch = .14 * dip;
      if (landing >= .34) {
        this.currentPlatform = dest;
        this.mode = 'STAND_WAIT';
        this.timeInState = 0;
        this.nextMove = random(6, 11);
        if (Math.random() < .05) this.react('roll');
      }
      return;
    }
    const walk = Math.max(.65, Math.abs(dx) * .52);
    const climb = Math.max(1.25, Math.abs(b.y - a.y) * .72);
    const u = clamp01((t - (up ? walk : 0)) / climb);
    const x = lerp(a.x, b.x, smoothstep((t - (up ? 0 : climb)) / walk));
    const y = lerp(a.y, b.y, smoothstep(u));
    pose.rootPos.set(x, y, .08 * Math.sin(Math.PI * u));
    this.rootPos.copy(pose.rootPos);
    this.rootSpring.reset(this.rootPos);
    const active = u > 0 && u < 1;
    const ladder = this.climbKind === 'ladder' || Math.abs(a.y - b.y) > 1.65;
    this.props.ladder.setPlacement(ladder && active,
      _tmpV1.set(startX, Math.min(a.y, b.y), -.12), _tmpRungL.set(startX, Math.max(a.y, b.y) + .6, -.12),
      smoothstep(Math.min(u, 1 - u) * 10));
    if (t >= walk + climb) {
      this.currentPlatform = dest;
      this.timeInState = 0;
      this.mode = 'STAND_WAIT';
      this.nextMove = random(6, 11);
      if (Math.random() < .05) this.react('slip');
    }
    if (!active) {
      pose.facingYaw = this.yawSpring.step(Math.sign(dx) * 1.28, dt, 5, .85);
      this.advanceWalkAndComposeGait(pose, dt, .9);
      return { name: 'walk', phase: this.walkDistance / 1.66, weight: .52, contacts: true };
    }
    this.composeStandingBase(pose, now, -.07, dt, Math.PI);
    const phase = Math.abs(y - a.y) / .45;
    for (const side of [-1, 1]) {
      const hand = side > 0 ? pose.rightHandPos : pose.leftHandPos;
      const foot = side > 0 ? pose.rightFootPos : pose.leftFootPos;
      const lift = Math.max(0, Math.sin(phase * Math.PI * 2) * side);
      foot.set(startX + side * .105, y + lift * .13, .03);
      if (ladder) {
        const rung = clamp(Math.round((y - Math.min(a.y, b.y) + 1.21) / this.props.ladder.rungSpacing - .5 + lift), 0, this.props.ladder.rungCount - 1);
        this.props.ladder.getRungWorldPos(rung, side * .16, hand);
      } else {
        hand.set(startX + side * .18, Math.max(a.y, b.y), -.08);
      }
    }
    return { name: this.climbKind, phase, weight: .48, contacts: true };
  }

  private enterExitCorner(proj: ViewportProjection): void {
    const shell = getConsoleShellWorldRect(proj);
    this.cornerExitSide = this.rootPos.x >= (shell.left + shell.right) * 0.5 ? 1 : -1;
    const cornerX = this.cornerExitSide > 0 ? shell.right - 0.08 : shell.left + 0.08;
    this.cornerPivotPos.set(cornerX, this.rootPos.y, 0);
    this.cornerApproachDone = false;
    this.walkTrackingActive = false;
    this.mode = 'EXIT_CORNER';
    this.timeInState = 0;
  }

  /**
   * Natural relaxed standing base with feet aligned to true ankle bind Z (-0.05m)
   * and arms resting comfortably outside the 0.242m coat + 0.048m sleeve clearance.
   */
  private composeStandingBase(
    pose: PoseTargets,
    nowSec: number,
    dipOffset = 0,
    dt = 0.016,
    targetYaw = 0.08
  ): void {
    const breath = Math.sin(nowSec * 1.9) * 0.006;
    const az = this.rig.ankleBindZ;
    pose.pelvisDip = -0.008 + dipOffset + breath;
    pose.facingYaw = this.yawSpring.step(targetYaw, dt, 6, 0.85);

    localToWorld(pose.rootPos, pose.facingYaw, 0.106, 0.0, az + 0.015, _tmpFootL);
    localToWorld(pose.rootPos, pose.facingYaw, -0.106, 0.0, az - 0.015, _tmpFootR);
    pose.leftFootPos.copy(_tmpFootL);
    pose.rightFootPos.copy(_tmpFootR);
    pose.leftFootYaw = 0.07;
    pose.rightFootYaw = -0.07;
    pose.leftFootPitch = 0;
    pose.rightFootPitch = 0;

    localToWorld(pose.rootPos, pose.facingYaw, 0.264, 0.86 + breath, 0.04, _tmpHandL);
    localToWorld(pose.rootPos, pose.facingYaw, -0.264, 0.86 + breath, 0.04, _tmpHandR);
    pose.leftHandPos.copy(_tmpHandL);
    pose.rightHandPos.copy(_tmpHandR);
  }

  /**
   * Distance-integrated biomechanical walk cycle:
   * - Advances phase proportionally to real world root travel (0.54m per two-step cycle) -> zero ice-skating slip.
   * - Asymmetric 56% grounded stance / 44% swing with heel-strike dorsiflexion, flat mid-stance,
   *   and ball-of-foot heel-off push-off (`ToeBase` stays flat on ground).
   * - Sufficient pelvic crouch slack so knees flex organically and never snap/hyperextend.
   */
  private advanceWalkAndComposeGait(
    pose: PoseTargets,
    dt: number,
    envelopeAmp: number
  ): void {
    if (!this.walkTrackingActive) {
      this.prevWalkX = pose.rootPos.x;
      this.prevWalkZ = pose.rootPos.z;
      this.prevWalkYaw = pose.facingYaw;
      this.walkTrackingActive = true;
    }

    const dx = pose.rootPos.x - this.prevWalkX;
    const dz = pose.rootPos.z - this.prevWalkZ;
    this.walkDistance += Math.hypot(dx, dz);
    let dYaw = pose.facingYaw - this.prevWalkYaw;
    if (dYaw > Math.PI) dYaw -= Math.PI * 2;
    if (dYaw < -Math.PI) dYaw += Math.PI * 2;

    this.prevWalkX = pose.rootPos.x;
    this.prevWalkZ = pose.rootPos.z;
    this.prevWalkYaw = pose.facingYaw;

    const dDist = Math.hypot(dx, dz);
    const speed = dDist / Math.max(0.001, dt);
    const turnStep = Math.abs(dYaw) * 0.22;
    const cycleMeters = 0.54; // 0.27m per single step
    this.walkPhase = (this.walkPhase + ((dDist + turnStep) / cycleMeters) * Math.PI * 2) % (Math.PI * 2);

    const speedAmp = clamp(speed / 0.85, 0.22, 1.12);
    const amp = clamp(envelopeAmp * speedAmp, 0, 1.05);
    const ph = this.walkPhase;
    const s = Math.sin(ph);

    // Double-frequency pelvic gait bounce + crouch slack so neither leg ever hyperextends
    pose.pelvisDip = -0.026 * amp - 0.014 * amp * Math.cos(ph * 2);
    pose.pelvisSwayX = -Math.cos(ph) * 0.022 * amp;
    pose.pelvisYaw = -s * 0.085 * amp;
    pose.pelvisRoll = Math.cos(ph) * 0.036 * amp;
    pose.torsoPitch = 0.045 * amp;
    pose.torsoYaw = s * 0.095 * amp;
    pose.torsoRoll = -Math.cos(ph) * 0.032 * amp;
    pose.headNodOffset = -0.022 * Math.cos(ph * 2) * amp;

    const az = this.rig.ankleBindZ;
    const strideHalf = 0.145 * amp;

    const evalLeg = (
      legPhase: number,
      sideX: number,
      outPos: THREE.Vector3
    ): { pitch: number } => {
      const u = (((legPhase / (Math.PI * 2)) % 1) + 1) % 1;
      const stanceDuty = 0.56;
      let zRel: number;
      let lift: number;
      let pitch: number;

      if (u < stanceDuty) {
        // Stance phase: foot planted on ground sweeping from front (+strideHalf) to rear (-strideHalf)
        const st = u / stanceDuty;
        zRel = lerp(strideHalf, -strideHalf, st);
        lift = 0;
        if (st < 0.24) {
          // Heel strike -> roll flat (positive pitch = toes up)
          pitch = 0.24 * (1 - smoothstep(st / 0.24)) * amp;
        } else if (st < 0.62) {
          // Mid-stance flat
          pitch = 0;
        } else {
          // Heel-off / push-off around ball of foot (negative pitch = heel lifts while toes stay flat)
          pitch = -0.34 * smoothstep((st - 0.62) / 0.38) * amp;
        }
      } else {
        // Swing phase: knee drives forward with clean ground clearance & ankle recovery
        const sw = (u - stanceDuty) / (1 - stanceDuty);
        zRel = lerp(-strideHalf, strideHalf, smoothstep(sw));
        lift = Math.pow(Math.sin(sw * Math.PI), 0.85) * 0.082 * amp;
        if (sw < 0.35) {
          pitch = lerp(-0.34, 0.06, smoothstep(sw / 0.35)) * amp;
        } else {
          pitch = lerp(0.06, 0.24, smoothstep((sw - 0.35) / 0.65)) * amp;
        }
      }

      localToWorld(pose.rootPos, pose.facingYaw, sideX, lift, az + zRel, outPos);
      return { pitch };
    };

    const leftRes = evalLeg(ph, 0.102, _tmpFootL);
    const rightRes = evalLeg(ph + Math.PI, -0.102, _tmpFootR);
    pose.leftFootPos.copy(_tmpFootL);
    pose.rightFootPos.copy(_tmpFootR);
    pose.leftFootPitch = leftRes.pitch;
    pose.rightFootPitch = rightRes.pitch;
    pose.leftFootYaw = 0.04;
    pose.rightFootYaw = -0.04;

    // Counter-swinging arms kept cleanly outside the jacket hem with natural vertical line
    const swingZ = Math.cos(ph) * 0.14 * amp;
    localToWorld(pose.rootPos, pose.facingYaw, 0.268, 0.86 + Math.abs(swingZ) * 0.08, swingZ + 0.03, _tmpHandL);
    localToWorld(pose.rootPos, pose.facingYaw, -0.268, 0.86 + Math.abs(swingZ) * 0.08, -swingZ + 0.03, _tmpHandR);
    pose.leftHandPos.copy(_tmpHandL);
    pose.rightHandPos.copy(_tmpHandR);
  }

  /**
   * Put AirPods On (1.85s):
   * 1. Left hand pulls open the left blue coat lapel (`CoatFrontL`) while Right hand reaches
   *    into the open coat gap and pulls out the glossy white charging case.
   * 2. Flips lid open in front of chest, plucks both AirPods into fingertips, snaps lid shut.
   * 3. Slips closed case back inside the open left coat lapel (physically occluded behind `CoatFrontL`).
   * 4. Sweeps both hands along a clean outward arc up to his ears and pops both AirPods in.
   */
  private composePutOnAirPods(
    pose: PoseTargets,
    airpodsState: AirPodsState,
    apT: number,
    proj: ViewportProjection
  ): void {
    const yaw = pose.facingYaw;

    if (apT < 0.48) {
      // Phase 1 (0.00 -> 0.48s): Open left coat lapel & pull white case out from inner coat pocket
      const openU = smoothstep(clamp01(apT / 0.24));
      const pullU = smoothstep(clamp01((apT - 0.14) / 0.34));
      pose.coatPocketOpenL = openU;
      pose.headNodOffset = -0.18 * openU;
      pose.torsoPitch = 0.04 * openU;

      // Left hand grasps outer edge of left coat lapel from outside
      localToWorld(
        pose.rootPos,
        yaw,
        lerp(0.264, 0.236, openU),
        lerp(0.86, 1.04, openU),
        lerp(0.04, 0.242, openU),
        _tmpHandL
      );
      // Right hand reaches in front of open zipper gap, then pulls case to center chest
      const reachIn = apT < 0.20 ? smoothstep(apT / 0.20) : 1;
      localToWorld(
        pose.rootPos,
        yaw,
        apT < 0.20 ? lerp(-0.264, 0.032, reachIn) : lerp(0.032, 0.015, pullU),
        apT < 0.20 ? lerp(0.86, 1.03, reachIn) : lerp(1.03, 1.09, pullU),
        apT < 0.20 ? lerp(0.04, 0.245, reachIn) : lerp(0.245, 0.268, pullU),
        _tmpHandR
      );
      pose.leftHandPos.copy(_tmpHandL);
      pose.rightHandPos.copy(_tmpHandR);
      pose.leftHandDir = localDirToWorld(yaw, -0.52, 0.08, -0.85, _tmpHandDirL);
      pose.rightHandDir = localDirToWorld(
        yaw,
        lerp(0.75, 0.25, pullU),
        0.04,
        lerp(-0.65, 0.96, pullU),
        _tmpHandDirR
      );

      if (apT >= 0.12) {
        this.airPodsOutOfCoat = true;
        airpodsState.caseVisible = true;
        airpodsState.casePocketBlend = 1 - pullU;
        airpodsState.caseOpen = smoothstep(clamp01((apT - 0.34) / 0.14)) * 0.5;
        localToWorld(pose.rootPos, yaw, 0.045, 1.09, 0.268, _tmpCasePos);
        airpodsState.caseYaw = yaw;
      }
    } else if (apT < 0.90) {
      // Phase 2 (0.48 -> 0.90s): Hold open case in clear view in front of chest, pluck both AirPods, snap lid shut
      const u = clamp01((apT - 0.48) / 0.42);
      this.airPodsOutOfCoat = true;
      pose.coatPocketOpenL = lerp(1.0, 0.55, smoothstep(clamp01(u * 1.6)));
      pose.headNodOffset = -0.18;
      pose.torsoPitch = 0.05;

      const joinU = smoothstep(clamp01(u / 0.35));
      localToWorld(
        pose.rootPos,
        yaw,
        lerp(0.236, 0.085, joinU),
        lerp(1.04, 1.08, joinU),
        lerp(0.242, 0.265, joinU),
        _tmpHandL
      );
      localToWorld(
        pose.rootPos,
        yaw,
        lerp(0.015, -0.025, joinU),
        lerp(1.09, 1.11, Math.sin(u * Math.PI)),
        0.268,
        _tmpHandR
      );
      pose.leftHandPos.copy(_tmpHandL);
      pose.rightHandPos.copy(_tmpHandR);

      airpodsState.caseVisible = true;
      airpodsState.casePocketBlend = 0;
      airpodsState.caseOpen =
        u < 0.65 ? lerp(0.5, 1.0, smoothstep(u / 0.35)) : 1.0 - smoothstep((u - 0.65) / 0.35);
      localToWorld(pose.rootPos, yaw, 0.048, 1.085, 0.268, _tmpCasePos);
      airpodsState.caseYaw = yaw;

      const plucked = apT >= 0.70;
      airpodsState.leftMode = plucked ? 'hand' : 'hidden';
      airpodsState.rightMode = plucked ? 'hand' : 'hidden';
    } else if (apT < 1.32) {
      // Phase 3 (0.90 -> 1.32s): Pull left coat lapel open & slide closed white case back behind CoatFrontL
      const u = clamp01((apT - 0.90) / 0.42);
      const stowU = smoothstep(clamp01(u / 0.78));
      const closeCoat = u > 0.78 ? 1 - smoothstep((u - 0.78) / 0.22) : 1.0;

      pose.coatPocketOpenL = lerp(0.55, 1.0, smoothstep(clamp01(u * 3.0))) * closeCoat;
      pose.headNodOffset = lerp(-0.18, -0.08, u);
      pose.torsoPitch = lerp(0.05, 0.02, u);

      // Left hand holds CoatFrontL open from outside
      localToWorld(
        pose.rootPos,
        yaw,
        lerp(0.085, 0.236, smoothstep(clamp01(u * 2.2))),
        lerp(1.08, 1.04, stowU),
        lerp(0.265, 0.242, stowU),
        _tmpHandL
      );
      // Right hand slips closed case behind open CoatFrontL lapel while keeping wrist in front of chest
      localToWorld(
        pose.rootPos,
        yaw,
        lerp(-0.025, 0.034, stowU),
        lerp(1.09, 1.03, stowU),
        lerp(0.268, 0.244, stowU),
        _tmpHandR
      );
      pose.leftHandPos.copy(_tmpHandL);
      pose.rightHandPos.copy(_tmpHandR);
      pose.leftHandDir = localDirToWorld(yaw, -0.52, 0.08, -0.85, _tmpHandDirL);
      pose.rightHandDir = localDirToWorld(yaw, 0.76, -0.08, -0.64, _tmpHandDirR);

      // Hide case only AFTER it is physically behind the opaque blue CoatFrontL lapel (stowU >= 0.95)
      airpodsState.caseVisible = u < 0.80;
      airpodsState.caseOpen = 0;
      airpodsState.casePocketBlend = stowU;
      localToWorld(pose.rootPos, yaw, 0.048, 1.085, 0.268, _tmpCasePos);
      airpodsState.caseYaw = yaw;

      airpodsState.leftMode = 'hand';
      airpodsState.rightMode = 'hand';
    } else if (apT < 1.85) {
      // Phase 4 (1.32 -> 1.85s): Arc both hands cleanly outside chest/face up to ears & pop AirPods in
      const u = clamp01((apT - 1.32) / 0.53);
      const upU = smoothstep(clamp01(u / 0.62));
      const snapped = apT >= 1.64;

      pose.coatPocketOpenL = 0;
      airpodsState.caseVisible = false;

      if (!snapped) {
        const arcOut = Math.sin(upU * Math.PI);
        // Wrists stay ~7.4cm lateral to ears while fingertips (pinchAnchors) land right on ear canals!
        localToWorld(
          pose.rootPos,
          yaw,
          lerp(0.236, 0.164, upU) + arcOut * 0.055,
          lerp(1.04, 1.554, upU),
          lerp(0.242, 0.008, upU) + arcOut * 0.05,
          _tmpHandL
        );
        localToWorld(
          pose.rootPos,
          yaw,
          lerp(0.034, -0.152, upU) - arcOut * 0.085,
          lerp(1.03, 1.554, upU),
          lerp(0.244, 0.008, upU) + arcOut * 0.05,
          _tmpHandR
        );
        pose.leftHandPos.copy(_tmpHandL);
        pose.rightHandPos.copy(_tmpHandR);
        pose.leftHandDir = localDirToWorld(yaw, -0.92, -0.08, -0.34, _tmpHandDirL);
        pose.rightHandDir = localDirToWorld(yaw, 0.92, -0.08, -0.34, _tmpHandDirR);
        pose.headNodOffset = lerp(-0.08, -0.02, upU);
      } else {
        this.airPodsInEars = true;
        const downU = smoothstep((apT - 1.64) / 0.21);
        const arcOut = Math.sin(downU * Math.PI) * 0.06;
        localToWorld(
          pose.rootPos,
          yaw,
          lerp(0.164, 0.266, downU) + arcOut,
          lerp(1.554, 0.87, downU),
          lerp(0.008, 0.10, downU) + arcOut,
          _tmpHandL
        );
        localToWorld(
          pose.rootPos,
          yaw,
          lerp(-0.152, -0.266, downU) - arcOut,
          lerp(1.554, 0.87, downU),
          lerp(0.008, 0.10, downU) + arcOut,
          _tmpHandR
        );
        pose.leftHandPos.copy(_tmpHandL);
        pose.rightHandPos.copy(_tmpHandR);
        pose.headNodOffset = lerp(-0.04, 0.06, Math.sin(downU * Math.PI));
      }

      airpodsState.leftMode = snapped ? 'ear' : 'hand';
      airpodsState.rightMode = snapped ? 'ear' : 'hand';
    } else {
      this.airPodsInEars = true;
      airpodsState.caseVisible = false;
      airpodsState.leftMode = 'ear';
      airpodsState.rightMode = 'ear';
      if (this.route !== this.putOnAirPodsRoute) {
        // Tab changed while AirPods animation was running -> smoothly slide onto new tab platform
        this.beginTraverseTo(this.pickBestPlatform(proj), proj);
      } else {
        this.mode = 'DANCE';
        this.timeInState = 0;
      }
    }
  }

  private beginAutoGotoMusique(proj: ViewportProjection): void {
    this.autoMusiqueTriggered = true;
    this.autoMusiqueStage = 'climb_nav';
    this.airPodsStartSeated = this.chairDeployed;

    const shell = getConsoleShellWorldRect(proj);
    const home = getProfilHomePlatform(proj);
    const floorY = home ? home.surfaceY : shell.bottom + 0.05;
    const tabPos = this.locateMusiqueTab(proj);
    this.autoMusiqueTabPos.copy(tabPos);

    this.traverseStartPos.copy(this.rootPos);
    this.autoMusiqueLadderBottom.set(
      clamp(tabPos.x - 0.36, shell.left + 0.45, shell.right - 0.45),
      floorY,
      0.06
    );
    this.graph.library.preload('climb');
    this.autoMusiqueLadderTop.set(
      this.autoMusiqueLadderBottom.x,
      Math.max(floorY + 1.15, tabPos.y - 0.30),
      0.02
    );

    this.mode = 'AUTO_GOTO_MUSIQUE';
    this.timeInState = 0;
  }

  /**
   * Remove AirPods & Stow Inside Coat (1.92s):
   * 1. Sweeps both hands up to ears along a wide clear arc & removes both AirPods into fingertips.
   * 2. Left hand pulls open left blue coat lapel (`CoatFrontL`) while Right hand pulls the
   *    charging case out from `coatPocketAnchor` (behind the lapel) and flips lid open.
   * 3. Drops both AirPods cleanly into the open white case in front of chest & snaps lid shut.
   * 4. Slides closed white case back behind the open blue `CoatFrontL` lapel (true 3D occlusion),
   *    releases the lapel, and lowers both hands to clear resting sides.
   */
  private composeRemoveAirPods(
    pose: PoseTargets,
    airpodsState: AirPodsState,
    t: number
  ): boolean {
    const yaw = pose.facingYaw;

    if (t < 0.48) {
      // Phase 1 (0.00 -> 0.48s): Reach up along clear outward arc to both ears & take AirPods out
      const u = smoothstep(t / 0.48);
      const arcOut = Math.sin(u * Math.PI);

      localToWorld(
        pose.rootPos,
        yaw,
        lerp(0.264, 0.164, u) + arcOut * 0.05,
        lerp(0.86, 1.554, u),
        lerp(0.06, 0.008, u) + arcOut * 0.08,
        _tmpHandL
      );
      localToWorld(
        pose.rootPos,
        yaw,
        lerp(-0.264, -0.152, u) - arcOut * 0.05,
        lerp(0.86, 1.554, u),
        lerp(0.06, 0.008, u) + arcOut * 0.08,
        _tmpHandR
      );
      pose.leftHandPos.copy(_tmpHandL);
      pose.rightHandPos.copy(_tmpHandR);
      pose.leftHandDir = localDirToWorld(yaw, -0.92, -0.08, -0.34, _tmpHandDirL);
      pose.rightHandDir = localDirToWorld(yaw, 0.92, -0.08, -0.34, _tmpHandDirR);

      const inHand = t >= 0.36;
      if (inHand) {
        this.airPodsInEars = false;
      }
      airpodsState.caseVisible = false;
      airpodsState.leftMode = inHand ? 'hand' : 'ear';
      airpodsState.rightMode = inHand ? 'hand' : 'ear';
      return false;
    }

    this.airPodsInEars = false;

    if (t < 0.94) {
      // Phase 2 (0.48 -> 0.94s): Lower hands, pull left coat lapel open & pull empty case out from inside coat
      const u = clamp01((t - 0.48) / 0.46);
      const reachLapel = smoothstep(clamp01(u / 0.52));
      const pullCase = smoothstep(clamp01((u - 0.36) / 0.64));
      const arcOut = Math.sin(reachLapel * Math.PI) * 0.06;

      pose.coatPocketOpenL = smoothstep(clamp01((u - 0.18) / 0.34));
      pose.headNodOffset = -0.16 * reachLapel;
      pose.torsoPitch = 0.04 * reachLapel;

      // Left hand arcs down to hold left blue coat lapel open
      localToWorld(
        pose.rootPos,
        yaw,
        lerp(0.164, 0.236, reachLapel) + arcOut,
        lerp(1.554, 1.04, reachLapel),
        lerp(0.008, 0.242, reachLapel) + arcOut,
        _tmpHandL
      );
      // Right hand arcs down to front coat opening, then brings open case out to center chest
      localToWorld(
        pose.rootPos,
        yaw,
        u < 0.48
          ? lerp(-0.152, 0.032, smoothstep(u / 0.48)) - arcOut
          : lerp(0.032, 0.018, pullCase),
        u < 0.48
          ? lerp(1.554, 1.03, smoothstep(u / 0.48))
          : lerp(1.03, 1.085, pullCase),
        u < 0.48
          ? lerp(0.008, 0.244, smoothstep(u / 0.48)) + arcOut
          : lerp(0.244, 0.268, pullCase),
        _tmpHandR
      );
      pose.leftHandPos.copy(_tmpHandL);
      pose.rightHandPos.copy(_tmpHandR);
      pose.leftHandDir = localDirToWorld(yaw, -0.52, 0.08, -0.85, _tmpHandDirL);
      pose.rightHandDir = localDirToWorld(
        yaw,
        lerp(0.75, 0.20, pullCase),
        0.04,
        lerp(-0.65, 0.96, pullCase),
        _tmpHandDirR
      );

      airpodsState.caseVisible = u >= 0.34;
      airpodsState.casePocketBlend = 1 - pullCase;
      airpodsState.caseOpen = smoothstep(clamp01((u - 0.55) / 0.45));
      localToWorld(pose.rootPos, yaw, 0.048, 1.085, 0.268, _tmpCasePos);
      airpodsState.caseYaw = yaw;
      airpodsState.leftMode = 'hand';
      airpodsState.rightMode = 'hand';
      return false;
    }

    if (t < 1.38) {
      // Phase 3 (0.94 -> 1.38s): Place both AirPods into open white case in front of chest & snap lid shut
      const u = clamp01((t - 0.94) / 0.44);
      const joinU = smoothstep(clamp01(u / 0.45));

      pose.coatPocketOpenL = lerp(1.0, 0.65, joinU);
      pose.headNodOffset = -0.18;
      pose.torsoPitch = 0.05;

      localToWorld(
        pose.rootPos,
        yaw,
        lerp(0.236, 0.082, joinU),
        lerp(1.04, 1.095, joinU),
        lerp(0.242, 0.268, joinU),
        _tmpHandL
      );
      localToWorld(
        pose.rootPos,
        yaw,
        lerp(0.018, -0.015, joinU),
        1.09,
        0.268,
        _tmpHandR
      );
      pose.leftHandPos.copy(_tmpHandL);
      pose.rightHandPos.copy(_tmpHandR);

      airpodsState.caseVisible = true;
      airpodsState.casePocketBlend = 0;
      airpodsState.caseOpen = u < 0.52 ? 1.0 : 1.0 - smoothstep((u - 0.52) / 0.42);
      localToWorld(pose.rootPos, yaw, 0.048, 1.085, 0.268, _tmpCasePos);
      airpodsState.caseYaw = yaw;

      const stored = u >= 0.48;
      airpodsState.leftMode = stored ? 'hidden' : 'hand';
      airpodsState.rightMode = stored ? 'hidden' : 'hand';
      return false;
    }

    if (t < 1.94) {
      // Phase 4 (1.38 -> 1.94s): Pull left blue coat lapel open, slide closed case behind lapel, close & relax
      const u = clamp01((t - 1.38) / 0.56);
      const stowU = smoothstep(clamp01(u / 0.62));
      const relaxU = u > 0.64 ? smoothstep((u - 0.64) / 0.36) : 0;

      pose.coatPocketOpenL =
        u < 0.64 ? lerp(0.65, 1.0, smoothstep(clamp01(u * 3.5))) : 1.0 - relaxU;
      pose.headNodOffset = -0.16 * (1 - relaxU);
      pose.torsoPitch = 0.04 * (1 - relaxU);

      if (u <= 0.64) {
        localToWorld(
          pose.rootPos,
          yaw,
          lerp(0.082, 0.236, smoothstep(clamp01(u * 2.8))),
          lerp(1.095, 1.04, stowU),
          lerp(0.268, 0.242, stowU),
          _tmpHandL
        );
        localToWorld(
          pose.rootPos,
          yaw,
          lerp(-0.015, 0.034, stowU),
          lerp(1.09, 1.03, stowU),
          lerp(0.268, 0.244, stowU),
          _tmpHandR
        );
        pose.leftHandDir = localDirToWorld(yaw, -0.52, 0.08, -0.85, _tmpHandDirL);
        pose.rightHandDir = localDirToWorld(yaw, 0.76, -0.08, -0.64, _tmpHandDirR);
      } else {
        localToWorld(
          pose.rootPos,
          yaw,
          lerp(0.236, 0.264, relaxU),
          lerp(1.04, 0.86, relaxU),
          lerp(0.242, 0.04, relaxU),
          _tmpHandL
        );
        localToWorld(
          pose.rootPos,
          yaw,
          lerp(0.034, -0.264, relaxU),
          lerp(1.03, 0.86, relaxU),
          lerp(0.244, 0.04, relaxU),
          _tmpHandR
        );
      }
      pose.leftHandPos.copy(_tmpHandL);
      pose.rightHandPos.copy(_tmpHandR);

      // Case hides only once physically behind the opaque blue CoatFrontL lapel (u >= 0.62 -> stowU === 1)
      airpodsState.caseVisible = u < 0.62;
      airpodsState.caseOpen = 0;
      airpodsState.casePocketBlend = stowU;
      localToWorld(pose.rootPos, yaw, 0.048, 1.085, 0.268, _tmpCasePos);
      airpodsState.caseYaw = yaw;
      airpodsState.leftMode = 'hidden';
      airpodsState.rightMode = 'hidden';
      return false;
    }

    return true;
  }

  private composeSeatedPose(pose: PoseTargets, sitT: number, nowSec: number): void {
    const breath = Math.sin(nowSec * 1.7) * 0.006;
    const az = this.rig.ankleBindZ;
    pose.pelvisDip = lerp(-0.008, -0.40, sitT) + breath;
    pose.pelvisShiftZ = lerp(0, -0.10, sitT);
    pose.torsoPitch = lerp(0.03, 0.11, sitT);
    pose.headTiltRoll = Math.sin(nowSec * 0.7) * 0.04 * sitT;

    localToWorld(pose.rootPos, pose.facingYaw, 0.108, 0, lerp(az + 0.015, 0.18, sitT), _tmpFootL);
    localToWorld(pose.rootPos, pose.facingYaw, -0.108, 0, lerp(az - 0.015, 0.18, sitT), _tmpFootR);
    pose.leftFootPos.copy(_tmpFootL);
    pose.rightFootPos.copy(_tmpFootR);
    pose.leftFootYaw = 0.07;
    pose.rightFootYaw = -0.07;
    pose.leftFootPitch = 0;
    pose.rightFootPitch = 0;

    // Hands rest comfortably atop thighs clear of coat lower hem
    localToWorld(
      pose.rootPos,
      pose.facingYaw,
      lerp(0.264, 0.165, sitT),
      lerp(0.86, 0.61, sitT),
      lerp(0.04, 0.24, sitT),
      _tmpHandL
    );
    localToWorld(
      pose.rootPos,
      pose.facingYaw,
      lerp(-0.264, -0.165, sitT),
      lerp(0.86, 0.61, sitT),
      lerp(0.04, 0.24, sitT),
      _tmpHandR
    );
    pose.leftHandPos.copy(_tmpHandL);
    pose.rightHandPos.copy(_tmpHandR);
  }

  private composeDanceMove(
    pose: PoseTargets,
    dt: number,
    audio: AudioBeatMetrics,
    reducedMotion: boolean
  ): number {
    const p = audio.beatPhase;
    const barP = audio.barPhase;
    const kickBounce = Math.sin(p * Math.PI);
    const stepSign = audio.beatInBar % 2 === 1 ? 1 : -1;
    const motionScale = reducedMotion ? 0.28 : 1.0;
    const az = this.rig.ankleBindZ;

    // 1. Calm breakdown listening sway
    if (this.danceMove !== 'build' && (this.music.breakBeats > 0 ||
      audio.activeCue === 'break' || audio.activeCue === 'intro' || audio.activeCue === 'outro' || this.danceMove === 'sway')) {
      const sway = Math.sin(barP * Math.PI * 2) * motionScale;
      pose.facingYaw = this.yawSpring.step(sway * 0.12, dt, 5, 0.85);
      pose.pelvisSwayX = sway * 0.03;
      pose.pelvisDip = -0.020 + Math.cos(p * Math.PI * 2) * 0.012 * motionScale;
      pose.torsoRoll = -sway * 0.04;
      pose.headNodOffset = -0.06 * kickBounce * motionScale;
      pose.headTiltRoll = sway * 0.08;

      localToWorld(pose.rootPos, pose.facingYaw, 0.108, 0, az + 0.015, _tmpFootL);
      localToWorld(pose.rootPos, pose.facingYaw, -0.108, 0, az - 0.015, _tmpFootR);
      pose.leftFootPos.copy(_tmpFootL);
      pose.rightFootPos.copy(_tmpFootR);

      localToWorld(pose.rootPos, pose.facingYaw, 0.264, 0.86, 0.04, _tmpHandL);
      localToWorld(pose.rootPos, pose.facingYaw, -0.264, 0.86, 0.04, _tmpHandR);
      pose.leftHandPos.copy(_tmpHandL);
      pose.rightHandPos.copy(_tmpHandR);
      // Let a longer breakdown breathe before checking the watch or listening in.
      const elapsed = this.music.breakBeats;
      if (elapsed > 8) {
        const cycle = (elapsed - 8) % 24;
        const gesture = smoothstep(Math.min(cycle, 6 - cycle) / 1.6);
        if ((Math.floor((elapsed - 8) / 24) + this.music.accent) % 2 === 0) {
          localToWorld(pose.rootPos, pose.facingYaw, .12, 1.22, .32, _tmpHandL);
          pose.leftHandPos.lerp(_tmpHandL, gesture);
          pose.headNodOffset -= .23 * gesture;
          if (gesture > .04) pose.lookTarget = pose.leftHandPos;
        } else {
          localToWorld(pose.rootPos, pose.facingYaw, -.14, 1.55, .08, _tmpHandR);
          pose.rightHandPos.lerp(_tmpHandR, gesture);
          pose.headTiltRoll += .19 * gesture;
        }
      } else if (this.danceMove === 'sway') {
        pose.pelvisSwayX += .026 * sway;
        pose.leftHandPos.y += .12;
        pose.rightHandPos.y += .12;
      }
      return 0;
    }

    if (this.danceMove === 'build' || this.danceMove === 'march' || this.danceMove === 'disco' || this.danceMove === 'mixer') {
      this.composeStandingBase(pose, 0, 0, dt);
      const strength = audio.buildup ?? .4;
      const swing = Math.sin(barP * 4 * Math.PI);
      pose.pelvisDip = -.05 * kickBounce;
      pose.pelvisSwayX = .044 * swing;
      pose.torsoRoll = -.052 * swing;
      pose.headNodOffset = -.11 * kickBounce;
      if (this.danceMove === 'build') {
        const variant = this.music.accent;
        pose.pelvisDip -= .14 * strength;
        const pulse = lerp(kickBounce, Math.abs(Math.sin(2 * Math.PI * p)), strength);
        pose.leftShoulderLift = pose.rightShoulderLift = .05 * strength * pulse;
        pose.headNodOffset += Math.sin(4 * Math.PI * p) * .08 * strength;
        const raise = 1.02 + .76 * strength + .06 * kickBounce;
        localToWorld(pose.rootPos, 0, .32, raise, .27, pose.leftHandPos);
        localToWorld(pose.rootPos, 0, -.32, variant === 1 ? 1.05 : raise, .27, pose.rightHandPos);
        if (variant === 2) pose.rightHandPos.x += swing * .14;
        if (strength > .8) pose.lookTarget = _tmpLook.set(0, pose.rootPos.y + 1.48, 3);
      } else if (this.danceMove === 'march') {
        const point = audio.barIndex % 4 === 0 && audio.beatInBar < 3;
        localToWorld(pose.rootPos, 0, .26, point ? 1.34 : 1.14 + .19 * swing, point ? .6 : .32, pose.leftHandPos);
        localToWorld(pose.rootPos, 0, -.27, 1.16 - .18 * swing, .34, pose.rightHandPos);
        (stepSign > 0 ? pose.leftFootPos : pose.rightFootPos).y += .09 * kickBounce;
      } else if (this.danceMove === 'disco') {
        pose.pelvisYaw = .3 * swing;
        pose.torsoYaw = -.24 * swing;
        const high = audio.beatInBar <= 2;
        localToWorld(pose.rootPos, 0, .43, high ? 1.7 : .95, .22, pose.leftHandPos);
        localToWorld(pose.rootPos, 0, -.43, high ? .95 : 1.7, .22, pose.rightHandPos);
      } else {
        localToWorld(pose.rootPos, 0, .2 + .09 * swing, 1.09, .38, pose.leftHandPos);
        localToWorld(pose.rootPos, 0, -.18, 1.08 + .05 * kickBounce, .33, pose.rightHandPos);
      }
      return 0;
    }
    if (audio.activeCue === 'climax' && this.music.accent === 1) this.accessory = 'glow';
    // 3. Understated 'two-step' club groove with natural heel-tap & clear arm groove
    if (this.danceMove === 'two-step') {
      pose.facingYaw = this.yawSpring.step(stepSign * 0.09 * motionScale, dt, 6, 0.85);
      pose.pelvisDip = -0.026 - kickBounce * 0.030 * motionScale;
      pose.pelvisSwayX = stepSign * 0.036 * kickBounce * motionScale;
      pose.pelvisRoll = -stepSign * 0.03 * kickBounce * motionScale;
      pose.torsoYaw = -stepSign * 0.08 * motionScale;
      pose.torsoRoll = stepSign * 0.035 * motionScale;
      pose.headNodOffset = -0.08 * kickBounce * motionScale;

      const stepLift = Math.sin(p * Math.PI) * 0.036 * motionScale;
      const leftActive = audio.beatInBar % 2 === 1;
      localToWorld(
        pose.rootPos,
        pose.facingYaw,
        0.112 + stepSign * 0.024,
        leftActive ? stepLift : 0,
        az + (leftActive ? 0.035 : -0.01),
        _tmpFootL
      );
      localToWorld(
        pose.rootPos,
        pose.facingYaw,
        -0.112 + stepSign * 0.024,
        !leftActive ? stepLift : 0,
        az + (!leftActive ? 0.035 : -0.01),
        _tmpFootR
      );
      pose.leftFootPos.copy(_tmpFootL);
      pose.rightFootPos.copy(_tmpFootR);
      pose.leftFootPitch = leftActive ? -0.14 * kickBounce * motionScale : 0;
      pose.rightFootPitch = !leftActive ? -0.14 * kickBounce * motionScale : 0;

      localToWorld(
        pose.rootPos,
        pose.facingYaw,
        0.268,
        0.91 + Math.sin(p * Math.PI) * 0.035 * motionScale,
        0.21,
        _tmpHandL
      );
      localToWorld(
        pose.rootPos,
        pose.facingYaw,
        -0.268,
        0.91 - Math.sin(p * Math.PI) * 0.035 * motionScale,
        0.21,
        _tmpHandR
      );
      pose.leftHandPos.copy(_tmpHandL);
      pose.rightHandPos.copy(_tmpHandR);
      return 0;
    }

    // 4. Default 'chill-nod': understated producer groove with AirPods in
    pose.facingYaw = this.yawSpring.step(Math.sin(barP * Math.PI * 2) * 0.1 * motionScale, dt, 6, 0.85);
    pose.pelvisDip = -0.024 - kickBounce * 0.032 * motionScale;
    pose.pelvisSwayX = Math.sin(barP * Math.PI * 2) * 0.032 * motionScale;
    pose.torsoPitch = 0.04;
    pose.headNodOffset = -0.09 * kickBounce * motionScale;

    localToWorld(pose.rootPos, pose.facingYaw, 0.108, 0, az + 0.015, _tmpFootL);
    localToWorld(pose.rootPos, pose.facingYaw, -0.108, 0, az - 0.015, _tmpFootR);
    pose.leftFootPos.copy(_tmpFootL);
    pose.rightFootPos.copy(_tmpFootR);
    pose.leftFootPitch = -0.08 * kickBounce * motionScale;

    localToWorld(pose.rootPos, pose.facingYaw, 0.264, 0.86, 0.05, _tmpHandL);
    localToWorld(
      pose.rootPos,
      pose.facingYaw,
      -0.258,
      0.88 + kickBounce * 0.04 * motionScale,
      0.18,
      _tmpHandR
    );
    pose.leftHandPos.copy(_tmpHandL);
    pose.rightHandPos.copy(_tmpHandR);
    return 0;
  }
}
