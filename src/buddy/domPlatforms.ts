import * as THREE from 'three';
import { clamp } from './mathSprings';

export interface ViewportProjection {
  widthPx: number;
  heightPx: number;
  pxPerMeter: number;
  worldWidth: number;
  worldHeight: number;
  cameraZ: number;
  fovDeg: number;
  isMobile: boolean;
}

export type PlatformKind = 'home-floor' | 'console-floor' | 'card-corner' | 'mini-player';

export interface DomPlatform {
  id: string;
  kind: PlatformKind;
  /** World X center & safe width for standing (m) */
  centerX: number;
  minX: number;
  maxX: number;
  /** World Y top surface (m) */
  surfaceY: number;
  /** Viewport px coordinates for quick collision */
  pxLeft: number;
  pxRight: number;
  pxTop: number;
  element?: HTMLElement;
  /** Nearest enclosing element or console border X for corner peeks / hides */
  leftCornerX: number;
  rightCornerX: number;
}

export function computeViewportProjection(
  widthPx: number,
  heightPx: number
): ViewportProjection {
  const safeW = Math.max(320, widthPx);
  const safeH = Math.max(320, heightPx);
  const isMobile = safeW <= 700;
  const height = isMobile ? clamp(safeW * .245, 80, 110) : clamp(Math.min(safeW * .17, safeH * .255), 160, 260);
  const pxPerMeter = height / 1.7;
  const worldHeight = safeH / pxPerMeter;
  const worldWidth = safeW / pxPerMeter;
  const fovDeg = 26;
  const halfRad = (fovDeg * Math.PI) / 360;
  const cameraZ = worldHeight / (2 * Math.tan(halfRad));

  return {
    widthPx: safeW,
    heightPx: safeH,
    pxPerMeter,
    worldWidth,
    worldHeight,
    cameraZ,
    fovDeg,
    isMobile,
  };
}

export function pxToWorldX(pxX: number, proj: ViewportProjection): number {
  return (pxX - proj.widthPx * 0.5) / proj.pxPerMeter;
}

export function pxToWorldY(pxY: number, proj: ViewportProjection): number {
  return (proj.heightPx * 0.5 - pxY) / proj.pxPerMeter;
}

export function worldToPxX(wx: number, proj: ViewportProjection): number {
  return proj.widthPx * 0.5 + wx * proj.pxPerMeter;
}

export function worldToPxY(wy: number, proj: ViewportProjection): number {
  return proj.heightPx * 0.5 - wy * proj.pxPerMeter;
}

/**
 * Finds the `.console-shell` bounding rect in world coords (used both as climb border
 * and to place the depth-only corner occluder so Jérôme physically disappears behind UI edges).
 */
export function getConsoleShellWorldRect(proj: ViewportProjection): {
  left: number;
  right: number;
  top: number;
  bottom: number;
  pxLeft: number;
  pxRight: number;
  pxTop: number;
  pxBottom: number;
} {
  const shell = document.querySelector<HTMLElement>('.console-shell');
  if (!shell) {
    return {
      left: -proj.worldWidth * 0.46,
      right: proj.worldWidth * 0.46,
      top: proj.worldHeight * 0.45,
      bottom: -proj.worldHeight * 0.45,
      pxLeft: 20,
      pxRight: proj.widthPx - 20,
      pxTop: 20,
      pxBottom: proj.heightPx - 20,
    };
  }
  const r = shell.getBoundingClientRect();
  return {
    left: pxToWorldX(r.left, proj),
    right: pxToWorldX(r.right, proj),
    top: pxToWorldY(r.top, proj),
    bottom: pxToWorldY(r.bottom, proj),
    pxLeft: r.left,
    pxRight: r.right,
    pxTop: r.top,
    pxBottom: r.bottom,
  };
}

/**
 * Reads the home stage floor directly below `.profil-copyright` inside `.console-main`.
 * Returns null if `/profil` is not mounted or scrolled completely out of view.
 */
export function getProfilHomePlatform(proj: ViewportProjection): DomPlatform | null {
  const stage = document.querySelector<HTMLElement>('[data-buddy-home]');
  if (!stage) return null;
  const main = document.querySelector<HTMLElement>('.console-main');
  const stageRect = stage.getBoundingClientRect();
  const mainRect = main ? main.getBoundingClientRect() : null;

  // Floor line sits near the bottom of .profil-buddy-stage
  const rawFloorPxY = stageRect.bottom - 14;
  const minVisibleY = (mainRect ? mainRect.top : 56) + 120;
  const maxVisibleY = (mainRect ? mainRect.bottom : proj.heightPx) - 10;

  // Check if home floor is scrolled cleanly into view (or keep softly clamped when near)
  if (stageRect.top > maxVisibleY + 40 || stageRect.bottom < minVisibleY - 110) {
    return null;
  }

  const clampedFloorPxY = clamp(rawFloorPxY, minVisibleY, maxVisibleY);
  const remoteEl =
    typeof stage.querySelector === 'function'
      ? stage.querySelector<HTMLElement>('.buddy-remote-panel')
      : null;
  const remoteRect = remoteEl ? remoteEl.getBoundingClientRect() : null;
  const pxLeft =
    !proj.isMobile && remoteRect && remoteRect.width > 0
      ? Math.max(stageRect.left + 32, remoteRect.right + 44)
      : stageRect.left + 32;
  const pxRight = Math.max(pxLeft + 60, stageRect.right - 32);
  const centerPxX = (pxLeft + pxRight) * 0.5;

  return {
    id: 'profil-home',
    element: stage,
    kind: 'home-floor',
    centerX: pxToWorldX(centerPxX, proj),
    minX: pxToWorldX(pxLeft, proj),
    maxX: pxToWorldX(pxRight, proj),
    surfaceY: pxToWorldY(clampedFloorPxY, proj),
    pxLeft,
    pxRight,
    pxTop: clampedFloorPxY,
    leftCornerX: pxToWorldX(stageRect.left, proj),
    rightCornerX: pxToWorldX(stageRect.right, proj),
  };
}

/**
 * Scans active DOM cards / frames to return clean, non-text-blocking perches
 * plus landing ledges for drag-and-drop physics.
 */
export function scanSectionPlatforms(proj: ViewportProjection): DomPlatform[] {
  const platforms: DomPlatform[] = [];
  const mainEl = document.querySelector<HTMLElement>('.console-main');
  const shellRect = getConsoleShellWorldRect(proj);
  const mainTopPx = mainEl ? mainEl.getBoundingClientRect().top : shellRect.pxTop + 54;
  const mainBottomPx = mainEl ? mainEl.getBoundingClientRect().bottom : shellRect.pxBottom;
  // Require enough vertical headroom so Jérôme's full height stays below .console-topbar
  const minSurfacePxY = Math.max(
    shellRect.pxTop + proj.pxPerMeter * 1.7,
    mainTopPx + proj.pxPerMeter * 1.7
  );

  // Always include console bottom inner ledge as a guaranteed reliable floor
  const consoleFloorPxY = Math.min(mainBottomPx, proj.heightPx) - (proj.isMobile ? 30 : 10);
  platforms.push({
    id: 'console-floor',
    kind: 'console-floor',
    centerX: pxToWorldX(
      shellRect.pxRight - proj.pxPerMeter * .53,
      proj
    ),
    minX: shellRect.left + 0.35,
    maxX: shellRect.right - 0.35,
    surfaceY: pxToWorldY(consoleFloorPxY, proj),
    pxLeft: shellRect.pxLeft + 24,
    pxRight: shellRect.pxRight - 24,
    pxTop: consoleFloorPxY,
    leftCornerX: shellRect.left,
    rightCornerX: shellRect.right,
  });

  // Mini player ledge (top edge on right half of Audio / Music view when headroom fits)
  const miniPlayer = document.querySelector<HTMLElement>('.music-mini-player');
  if (miniPlayer) {
    const r = miniPlayer.getBoundingClientRect();
    if (r.top >= minSurfacePxY && r.top <= mainBottomPx - 36 && r.width > 200) {
      const perchPxX = r.right - Math.min(72, r.width * 0.14);
      platforms.push({
        id: 'music-mini-player',
        element: miniPlayer,
        kind: 'mini-player',
        centerX: pxToWorldX(perchPxX, proj),
        minX: pxToWorldX(r.right - r.width * 0.36, proj),
        maxX: pxToWorldX(r.right - 22, proj),
        surfaceY: pxToWorldY(r.top, proj),
        pxLeft: r.left,
        pxRight: r.right,
        pxTop: r.top,
        leftCornerX: pxToWorldX(r.left, proj),
        rightCornerX: pxToWorldX(r.right, proj),
      });
    }
  }

  // Non-blocking outer corners of visible cards & video frames
  const selectors = [
    '.home-video-stage',
    '.sp-album-stage',
    '.tool-project-card',
    '.showcase-player',
    '.project-row-btn',
    '.profil-contact-strip',
    '.other-project-card',
  ];
  const candidates = document.querySelectorAll<HTMLElement>(selectors.join(','));
  let cardIdx = 0;

  for (const el of candidates) {
    const index = cardIdx++;
    const r = el.getBoundingClientRect();
    // Need full character headroom above card top
    if (r.width < 180 || r.top < minSurfacePxY || r.top > mainBottomPx - 36) {
      continue;
    }
    // Right-center pocket between description copy and year badge (e.g. "2026")
    const standRight = r.right - (proj.isMobile ? 24 : 96);
    const standLeft = Math.max(r.left + r.width * 0.52, standRight - 96);
    if (standRight <= standLeft + 18) continue;

    const standCenter = (standLeft + standRight) * 0.5;
    platforms.push({
      id: 'card-' + (el.dataset.projectId ?? el.getAttribute('href') ?? index),
      element: el,
      kind: 'card-corner',
      centerX: pxToWorldX(standCenter, proj),
      minX: pxToWorldX(standLeft, proj),
      maxX: pxToWorldX(standRight, proj),
      surfaceY: pxToWorldY(r.top, proj),
      pxLeft: r.left,
      pxRight: r.right,
      pxTop: r.top,
      leftCornerX: pxToWorldX(r.left, proj),
      rightCornerX: pxToWorldX(r.right, proj),
    });
    if (platforms.length >= 12) break;
  }

  return platforms;
}

// Measure the glyph lines, not the full-width row boxes. Only use this at a
// route/ledge decision, never in the per-frame follow or drag solver.
export function canStandHere(proj: ViewportProjection, x: number, y: number, height = 1.7) {
  if (!document.createRange) return true;
  const cx = worldToPxX(x, proj), bottom = worldToPxY(y, proj) - 2;
  const top = bottom - height * proj.pxPerMeter;
  const halfWidth = Math.max(22, .32 * proj.pxPerMeter);
  const blocked = (r: DOMRect) => r.width > 0 && r.height > 0 && r.top < bottom && r.bottom > top &&
    r.left < cx + halfWidth && r.right > cx - halfWidth;
  const range = document.createRange();
  for (const el of document.querySelectorAll<HTMLElement>(
    '.console-main :is(.locked-block-live, .row-year, .tool-project-copy, .section-title, button, input)'
  )) {
    if (!blocked(el.getBoundingClientRect())) continue;
    if (el.matches('button, input, .row-year')) return false;
    range.selectNodeContents(el);
    if (Array.from(range.getClientRects()).some(blocked)) return false;
  }
  return true;
}

/**
 * Depth-only occluder synced to `.console-shell` (only active during corner peek/exit!)
 * When Jérôme walks around the left/right console edge into z < -0.06, pixels behind the
 * console frame get depth-culled so he genuinely disappears behind the UI panel!
 */
export class CornerDepthOccluder {
  readonly mesh: THREE.Mesh;

  constructor() {
    const geo = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.MeshBasicMaterial({
      colorWrite: false,
      depthWrite: true,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.renderOrder = -10;
    this.mesh.visible = false;
  }

  update(active: boolean, proj: ViewportProjection, zPlane = -0.06): void {
    this.mesh.visible = active;
    if (!active) return;
    const r = getConsoleShellWorldRect(proj);
    const w = Math.max(0.5, r.right - r.left);
    const h = Math.max(0.5, r.top - r.bottom);
    this.mesh.position.set((r.left + r.right) * 0.5, (r.top + r.bottom) * 0.5, zPlane);
    this.mesh.scale.set(w, h, 1);
  }

  // Depth-mask the entire lower body, including toe/coat protrusions, below
  // the actual DOM ledge. Its upper edge is projected at the same pixel Y.
  maskBelow(y: number, proj: ViewportProjection) {
    const z = .75;
    const scale = 1 - z / proj.cameraZ;
    this.mesh.visible = true;
    this.mesh.position.set(0, y * scale - proj.worldHeight / 2, z);
    this.mesh.scale.set(proj.worldWidth * 1.2, proj.worldHeight, 1);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
