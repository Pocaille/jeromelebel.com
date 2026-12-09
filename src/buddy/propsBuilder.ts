import * as THREE from 'three';
import { clamp01 } from './mathSprings';

export interface BuddyPropsRig {
  group: THREE.Group;
  chair: FoldingChairProp;
  ladder: LadderProp;
  lasso: LassoProp;
  updatePalette: (accentHex: string) => void;
  dispose: () => void;
}

export interface FoldingChairProp {
  root: THREE.Group;
  seatY: number;
  setState: (visible: boolean, openAmount: number, worldPos: THREE.Vector3, yaw: number) => void;
}

export interface LadderProp {
  root: THREE.Group;
  rungCount: number;
  rungSpacing: number;
  setPlacement: (
    visible: boolean,
    bottomWorld: THREE.Vector3,
    topWorld: THREE.Vector3,
    extendFraction?: number
  ) => void;
  getRungWorldPos: (rungFloat: number, sideOffset: number, out: THREE.Vector3) => THREE.Vector3;
}

export interface LassoProp {
  root: THREE.Group;
  setSpinning: (
    handPos: THREE.Vector3,
    spinPhase: number,
    radius?: number
  ) => void;
  setGrapple: (
    handPos: THREE.Vector3,
    anchorPos: THREE.Vector3,
    tautness: number,
    timeSec: number
  ) => void;
  hide: () => void;
}

export function buildBuddyProps(accentHex: string): BuddyPropsRig {
  const group = new THREE.Group();
  group.name = 'JeromeBuddyProps';

  const frameMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#2a313c'),
    metalness: 0.65,
    roughness: 0.35,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentHex),
    metalness: 0.25,
    roughness: 0.45,
    emissive: new THREE.Color(accentHex),
    emissiveIntensity: 0.16,
  });

  const ropeMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(accentHex),
  });

  // =========================================================================
  // 1. Folding Chair (minimalist backstage / VJ tech chair)
  // =========================================================================
  const chairRoot = new THREE.Group();
  chairRoot.visible = false;
  const seatHeight = 0.46;

  const legGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.52, 8);
  const crossGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.38, 8);
  crossGeo.rotateZ(Math.PI / 2);

  // Front legs pivot
  const frontLegsPivot = new THREE.Group();
  frontLegsPivot.position.set(0, seatHeight * 0.52, 0);
  const fLegL = new THREE.Mesh(legGeo, frameMat);
  fLegL.position.set(-0.18, 0, 0);
  const fLegR = new THREE.Mesh(legGeo, frameMat);
  fLegR.position.set(0.18, 0, 0);
  const fCross = new THREE.Mesh(crossGeo, frameMat);
  fCross.position.set(0, -0.15, 0);
  frontLegsPivot.add(fLegL, fLegR, fCross);

  // Back frame + backrest (longer uprights)
  const backPivot = new THREE.Group();
  backPivot.position.set(0, seatHeight * 0.52, 0);
  const bUpGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.92, 8);
  const bLegL = new THREE.Mesh(bUpGeo, frameMat);
  bLegL.position.set(-0.185, 0.19, 0);
  const bLegR = new THREE.Mesh(bUpGeo, frameMat);
  bLegR.position.set(0.185, 0.19, 0);
  const backRestGeo = new THREE.BoxGeometry(0.4, 0.15, 0.032);
  const backRest = new THREE.Mesh(backRestGeo, accentMat);
  backRest.position.set(0, 0.58, 0);
  backPivot.add(bLegL, bLegR, backRest);

  // Seat cushion hinged near rear
  const seatPivot = new THREE.Group();
  seatPivot.position.set(0, seatHeight, -0.08);
  const seatGeo = new THREE.BoxGeometry(0.38, 0.036, 0.36);
  const seatMesh = new THREE.Mesh(seatGeo, accentMat);
  seatMesh.position.set(0, 0, 0.16);
  seatPivot.add(seatMesh);

  chairRoot.add(frontLegsPivot, backPivot, seatPivot);
  group.add(chairRoot);

  const chair: FoldingChairProp = {
    root: chairRoot,
    seatY: seatHeight,
    setState(visible, openAmount, worldPos, yaw) {
      chairRoot.visible = visible && openAmount > 0.02;
      if (!chairRoot.visible) return;
      const open = clamp01(openAmount);
      chairRoot.position.copy(worldPos);
      chairRoot.rotation.set(0, yaw, 0);
      // Unfold legs & flatten seat
      frontLegsPivot.rotation.x = 0.42 * open;
      frontLegsPivot.position.z = 0.09 * open;
      backPivot.rotation.x = -0.26 * open;
      backPivot.position.z = -0.07 * open;
      seatPivot.rotation.x = (1 - open) * 1.45;
      chairRoot.scale.setScalar(0.35 + 0.65 * open);
    },
  };

  // =========================================================================
  // 2. Climbing Ladder (Twin rails + 7 illuminated/accent rungs)
  // =========================================================================
  const ladderRoot = new THREE.Group();
  ladderRoot.visible = false;
  const rungCount = 7;
  const rungSpacing = 0.28;
  const ladderWidth = 0.36;
  const totalLadderLen = rungCount * rungSpacing + 0.18;

  const railGeo = new THREE.CylinderGeometry(0.015, 0.015, totalLadderLen, 8);
  const railL = new THREE.Mesh(railGeo, frameMat);
  railL.position.set(-ladderWidth * 0.5, totalLadderLen * 0.5, 0);
  const railR = new THREE.Mesh(railGeo, frameMat);
  railR.position.set(ladderWidth * 0.5, totalLadderLen * 0.5, 0);
  ladderRoot.add(railL, railR);

  const rungGeo = new THREE.CylinderGeometry(0.011, 0.011, ladderWidth, 8);
  rungGeo.rotateZ(Math.PI / 2);
  for (let i = 0; i < rungCount; i++) {
    const rung = new THREE.Mesh(rungGeo, accentMat);
    rung.position.set(0, (i + 0.65) * rungSpacing, 0);
    ladderRoot.add(rung);
  }
  group.add(ladderRoot);

  const _lUp = new THREE.Vector3(0, 1, 0);
  const _lDir = new THREE.Vector3();
  const _lQuat = new THREE.Quaternion();
  const _lBase = new THREE.Vector3();
  const _lSpan = new THREE.Vector3();

  const ladder: LadderProp = {
    root: ladderRoot,
    rungCount,
    rungSpacing,
    setPlacement(visible, bottomWorld, topWorld, extendFraction = 1) {
      ladderRoot.visible = visible && extendFraction > 0.04;
      if (!ladderRoot.visible) return;
      _lBase.copy(bottomWorld);
      _lSpan.copy(topWorld).sub(bottomWorld);
      const len = Math.max(0.4, _lSpan.length());
      _lDir.copy(_lSpan).divideScalar(len);
      ladderRoot.position.copy(_lBase);
      _lQuat.setFromUnitVectors(_lUp, _lDir);
      ladderRoot.quaternion.copy(_lQuat);
      const scaleY = (len / totalLadderLen) * clamp01(extendFraction);
      ladderRoot.scale.set(1, Math.max(0.1, scaleY), 1);
    },
    getRungWorldPos(rungFloat, sideOffset, out) {
      ladderRoot.updateMatrixWorld(true);
      const yLocal = (rungFloat + 0.65) * rungSpacing;
      out.set(sideOffset, yLocal, 0.02);
      return out.applyMatrix4(ladderRoot.matrixWorld);
    },
  };

  // =========================================================================
  // 3. Grappling Lasso (dynamic curved rope + noose loop)
  // =========================================================================
  const lassoRoot = new THREE.Group();
  lassoRoot.visible = false;

  const ropeSegments = 22;
  const ropePositions = new Float32Array((ropeSegments + 1) * 3);
  const ropeGeo = new THREE.BufferGeometry();
  ropeGeo.setAttribute('position', new THREE.BufferAttribute(ropePositions, 3));
  const ropeLine = new THREE.Line(ropeGeo, ropeMat);
  ropeLine.frustumCulled = false;

  const loopSegments = 20;
  const loopPositions = new Float32Array((loopSegments + 1) * 3);
  const loopGeo = new THREE.BufferGeometry();
  loopGeo.setAttribute('position', new THREE.BufferAttribute(loopPositions, 3));
  const loopLine = new THREE.Line(loopGeo, ropeMat);
  loopLine.frustumCulled = false;

  // Small anchor ring knot
  const knotMesh = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), accentMat);

  lassoRoot.add(ropeLine, loopLine, knotMesh);
  group.add(lassoRoot);

  const lasso: LassoProp = {
    root: lassoRoot,
    setSpinning(handPos, spinPhase, radius = 0.28) {
      lassoRoot.visible = true;
      const cx = handPos.x + Math.cos(spinPhase) * (radius * 0.25);
      const cy = handPos.y + 0.24;
      const cz = handPos.z + Math.sin(spinPhase) * (radius * 0.25);

      const rp = ropeGeo.getAttribute('position') as THREE.BufferAttribute;
      const tipX = cx + Math.cos(spinPhase) * radius;
      const tipY = cy + Math.sin(spinPhase * 2) * 0.04;
      const tipZ = cz + Math.sin(spinPhase) * radius;

      for (let i = 0; i <= ropeSegments; i++) {
        const t = i / ropeSegments;
        const arc = Math.sin(t * Math.PI) * 0.08;
        rp.setXYZ(
          i,
          handPos.x + (tipX - handPos.x) * t,
          handPos.y + (tipY - handPos.y) * t + arc,
          handPos.z + (tipZ - handPos.z) * t
        );
      }
      rp.needsUpdate = true;

      const lp = loopGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i <= loopSegments; i++) {
        const a = (i / loopSegments) * Math.PI * 2 + spinPhase;
        lp.setXYZ(
          i,
          cx + Math.cos(a) * radius,
          cy + Math.sin(a * 2 + spinPhase) * 0.035,
          cz + Math.sin(a) * radius
        );
      }
      lp.needsUpdate = true;
      knotMesh.position.set(tipX, tipY, tipZ);
    },
    setGrapple(handPos, anchorPos, tautness, timeSec) {
      lassoRoot.visible = true;
      const rp = ropeGeo.getAttribute('position') as THREE.BufferAttribute;
      const sag = (1 - clamp01(tautness)) * 0.28;
      for (let i = 0; i <= ropeSegments; i++) {
        const t = i / ropeSegments;
        const px = handPos.x + (anchorPos.x - handPos.x) * t;
        const py =
          handPos.y +
          (anchorPos.y - handPos.y) * t -
          Math.sin(t * Math.PI) * sag +
          (1 - clamp01(tautness)) * Math.sin(t * 10 - timeSec * 14) * 0.03;
        const pz = handPos.z + (anchorPos.z - handPos.z) * t;
        rp.setXYZ(i, px, py, pz);
      }
      rp.needsUpdate = true;

      // Shrink loop around anchor corner
      const lp = loopGeo.getAttribute('position') as THREE.BufferAttribute;
      const loopR = 0.055;
      for (let i = 0; i <= loopSegments; i++) {
        const a = (i / loopSegments) * Math.PI * 2;
        lp.setXYZ(
          i,
          anchorPos.x + Math.cos(a) * loopR,
          anchorPos.y + Math.sin(a) * loopR * 0.55,
          anchorPos.z + Math.sin(a) * loopR * 0.6
        );
      }
      lp.needsUpdate = true;
      knotMesh.position.copy(anchorPos);
    },
    hide() {
      lassoRoot.visible = false;
    },
  };

  return {
    group,
    chair,
    ladder,
    lasso,
    updatePalette(nextAccentHex: string) {
      accentMat.color.set(nextAccentHex);
      accentMat.emissive.set(nextAccentHex);
      ropeMat.color.set(nextAccentHex);
    },
    dispose() {
      legGeo.dispose();
      crossGeo.dispose();
      bUpGeo.dispose();
      backRestGeo.dispose();
      seatGeo.dispose();
      railGeo.dispose();
      rungGeo.dispose();
      ropeGeo.dispose();
      loopGeo.dispose();
      knotMesh.geometry.dispose();
      frameMat.dispose();
      accentMat.dispose();
      ropeMat.dispose();
    },
  };
}
