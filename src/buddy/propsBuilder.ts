import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { clamp01 } from './mathSprings';

export interface AirPodsState {
  caseVisible: boolean;
  caseOpen: number;
  /** 0 = held at casePos in front of chest, 1 = tucked inside coatPocketAnchor behind CoatFrontL */
  casePocketBlend?: number;
  casePos: THREE.Vector3;
  caseYaw: number;
  leftMode: 'hidden' | 'hand' | 'ear';
  rightMode: 'hidden' | 'hand' | 'ear';
  leftHandPos?: THREE.Vector3;
  rightHandPos?: THREE.Vector3;
  leftPinchAnchor?: THREE.Object3D;
  rightPinchAnchor?: THREE.Object3D;
  coatPocketAnchor?: THREE.Object3D;
  leftEarAnchor?: THREE.Object3D;
  rightEarAnchor?: THREE.Object3D;
  headBone?: THREE.Object3D;
}

export interface AirPodsProp {
  root: THREE.Group;
  setState: (state: AirPodsState) => void;
  hide: () => void;
}

export interface BuddyPropsRig {
  group: THREE.Group;
  chair: FoldingChairProp;
  ladder: LadderProp;
  airpods: AirPodsProp;
  updatePalette: (accentHex: string) => void;
  dispose: () => void;
}

export interface FoldingChairProp {
  root: THREE.Group;
  seatY: number;
  setState: (
    visible: boolean,
    openAmount: number,
    worldPos: THREE.Vector3,
    yaw: number,
    carryTiltZ?: number
  ) => void;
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
  const backRestGeo = new RoundedBoxGeometry(.4,.15,.032,2,.015);
  const backRest = new THREE.Mesh(backRestGeo, accentMat);
  backRest.position.set(0, 0.58, 0);
  backPivot.add(bLegL, bLegR, backRest);

  // Seat cushion hinged near rear
  const seatPivot = new THREE.Group();
  seatPivot.position.set(0, seatHeight, -0.08);
  const seatGeo = new RoundedBoxGeometry(.38,.036,.36,2,.014);
  const seatMesh = new THREE.Mesh(seatGeo, accentMat);
  seatMesh.position.set(0, 0, 0.16);
  seatPivot.add(seatMesh);

  chairRoot.add(frontLegsPivot, backPivot, seatPivot);
  group.add(chairRoot);

  const chair: FoldingChairProp = {
    root: chairRoot,
    seatY: seatHeight,
    setState(visible, openAmount, worldPos, yaw, carryTiltZ = 0) {
      chairRoot.visible = visible;
      if (!chairRoot.visible) return;
      const open = clamp01(openAmount);
      chairRoot.position.copy(worldPos);
      chairRoot.rotation.set(0, yaw, carryTiltZ);
      chairRoot.scale.setScalar(1.0);
      // Fold flat when carried (open=0) and unfold solidly behind Jérôme (open=1)
      frontLegsPivot.rotation.x = 0.04 + 0.38 * open;
      frontLegsPivot.position.z = 0.09 * open;
      backPivot.rotation.x = -0.04 - 0.22 * open;
      backPivot.position.z = -0.07 * open;
      seatPivot.rotation.x = (1 - open) * 1.48;
    },
  };

  // =========================================================================
  // 2. Climbing Ladder (Extendable rails + instanced rungs at human scale)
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
  // Grow the rung count with the DOM span, particularly on portrait screens.
  const rungs = new THREE.InstancedMesh(rungGeo, accentMat, 96);
  rungs.frustumCulled = false;
  const rungMatrix = new THREE.Matrix4();
  let lastLength = -1;
  ladderRoot.add(rungs);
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
      if (len !== lastLength) {
        lastLength = len;
        for (const rail of [railL, railR]) {
          rail.scale.y = len / totalLadderLen;
          rail.position.y = len * .5;
        }
        this.rungCount = rungs.count = Math.min(96, Math.max(2, Math.round(len / rungSpacing)));
        this.rungSpacing = len / rungs.count;
        for (let i=0; i<rungs.count; i++) {
          rungs.setMatrixAt(i, rungMatrix.makeTranslation(0, (i + .5) * this.rungSpacing, 0));
        }
        rungs.instanceMatrix.needsUpdate = true;
      }
      ladderRoot.scale.set(1, clamp01(extendFraction), 1);
    },
    getRungWorldPos(rungFloat, sideOffset, out) {
      ladderRoot.updateMatrixWorld(true);
      const yLocal = (rungFloat + .5) * this.rungSpacing;
      out.set(sideOffset, yLocal, 0.02);
      return out.applyMatrix4(ladderRoot.matrixWorld);
    },
  };

  // =========================================================================
  // 4. AirPods Pro Charging Case + Left/Right Earbuds
  // =========================================================================
  const airpodsRoot = new THREE.Group();
  airpodsRoot.name = 'JeromeAirPods';

  const whiteGlossMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.16,
    metalness: 0.04,
    emissive: 0xffffff,
    emissiveIntensity: 0.24,
  });
  const ledMat = new THREE.MeshBasicMaterial({ color: 0x32e875 });
  const chromeTipMat = new THREE.MeshStandardMaterial({
    color: 0xd8dee9,
    roughness: 0.2,
    metalness: 0.85,
  });

  const caseRoot = new THREE.Group();
  caseRoot.visible = false;

  const caseBodyGeo = new THREE.CapsuleGeometry(0.013, 0.036, 6, 12);
  caseBodyGeo.rotateZ(Math.PI / 2);
  const caseBody = new THREE.Mesh(caseBodyGeo, whiteGlossMat);
  caseBody.scale.set(1.0, 1.35, 1.0);
  caseBody.position.set(0, 0, 0);

  const ledGeo = new THREE.SphereGeometry(0.003, 6, 6);
  const ledMesh = new THREE.Mesh(ledGeo, ledMat);
  ledMesh.position.set(0, 0.004, 0.0135);

  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.016, -0.011);
  const caseLidGeo = new THREE.CapsuleGeometry(0.0125, 0.036, 6, 12);
  caseLidGeo.rotateZ(Math.PI / 2);
  const caseLid = new THREE.Mesh(caseLidGeo, whiteGlossMat);
  caseLid.scale.set(1.0, 0.82, 0.98);
  caseLid.position.set(0, 0.006, 0.011);
  lidPivot.add(caseLid);

  caseRoot.add(caseBody, ledMesh, lidPivot);

  const podBulbGeo = new THREE.SphereGeometry(0.014, 10, 10);
  const podStemGeo = new THREE.CylinderGeometry(0.0042, 0.0036, 0.036, 8);
  const podTipGeo = new THREE.CylinderGeometry(0.0038, 0.0038, 0.004, 8);

  const createEarbud = (): THREE.Group => {
    const pod = new THREE.Group();
    pod.visible = false;
    const bulb = new THREE.Mesh(podBulbGeo, whiteGlossMat);
    bulb.scale.set(0.95, 0.9, 1.25);
    const stem = new THREE.Mesh(podStemGeo, whiteGlossMat);
    stem.position.set(0, -0.02, 0.004);
    stem.rotation.x = 0.18;
    const tip = new THREE.Mesh(podTipGeo, chromeTipMat);
    tip.position.set(0, -0.038, 0.0072);
    tip.rotation.x = 0.18;
    pod.add(bulb, stem, tip);
    return pod;
  };

  const podL = createEarbud();
  const podR = createEarbud();
  airpodsRoot.add(caseRoot, podL, podR);
  group.add(airpodsRoot);

  const _pocketWorld = new THREE.Vector3();
  const _pinchWorld = new THREE.Vector3();

  const airpods: AirPodsProp = {
    root: airpodsRoot,
    setState(state) {
      caseRoot.visible = state.caseVisible;
      if (state.caseVisible) {
        const pocketT = clamp01(state.casePocketBlend ?? 0);
        if (pocketT > 0.001 && state.coatPocketAnchor) {
          state.coatPocketAnchor.updateWorldMatrix(true, false);
          state.coatPocketAnchor.getWorldPosition(_pocketWorld);
          caseRoot.position.copy(state.casePos).lerp(_pocketWorld, pocketT);
        } else {
          caseRoot.position.copy(state.casePos);
        }
        // Tilt case slim-wise parallel to chest/lapel as it slips behind CoatFrontL
        caseRoot.rotation.set(
          0.18 * (1 - pocketT) + 0.05 * pocketT,
          state.caseYaw - pocketT * 0.45,
          pocketT * 0.35
        );
        lidPivot.rotation.x = -clamp01(state.caseOpen) * 1.55;
      }

      if (state.leftMode === 'ear' && state.leftEarAnchor && state.headBone) {
        podL.visible = true;
        state.leftEarAnchor.updateWorldMatrix(true, false);
        state.headBone.updateWorldMatrix(true, false);
        state.leftEarAnchor.getWorldPosition(podL.position);
        state.headBone.getWorldQuaternion(podL.quaternion);
        podL.rotateZ(0.14);
        podL.rotateY(-0.18);
      } else if (state.leftMode === 'hand') {
        if (state.leftPinchAnchor) {
          podL.visible = true;
          state.leftPinchAnchor.updateWorldMatrix(true, false);
          state.leftPinchAnchor.getWorldPosition(_pinchWorld);
          podL.position.copy(_pinchWorld);
          podL.rotation.set(0.22, state.caseYaw, 0.15);
        } else if (state.leftHandPos) {
          podL.visible = true;
          podL.position.copy(state.leftHandPos);
          podL.rotation.set(0.25, 0, 0.15);
        } else {
          podL.visible = false;
        }
      } else {
        podL.visible = false;
      }

      if (state.rightMode === 'ear' && state.rightEarAnchor && state.headBone) {
        podR.visible = true;
        state.rightEarAnchor.updateWorldMatrix(true, false);
        state.headBone.updateWorldMatrix(true, false);
        state.rightEarAnchor.getWorldPosition(podR.position);
        state.headBone.getWorldQuaternion(podR.quaternion);
        podR.rotateZ(-0.14);
        podR.rotateY(0.18);
      } else if (state.rightMode === 'hand') {
        if (state.rightPinchAnchor) {
          podR.visible = true;
          state.rightPinchAnchor.updateWorldMatrix(true, false);
          state.rightPinchAnchor.getWorldPosition(_pinchWorld);
          podR.position.copy(_pinchWorld);
          podR.rotation.set(0.22, state.caseYaw, -0.15);
        } else if (state.rightHandPos) {
          podR.visible = true;
          podR.position.copy(state.rightHandPos);
          podR.rotation.set(0.25, 0, -0.15);
        } else {
          podR.visible = false;
        }
      } else {
        podR.visible = false;
      }
    },
    hide() {
      caseRoot.visible = false;
      podL.visible = false;
      podR.visible = false;
    },
  };

  return {
    group,
    chair,
    ladder,
    airpods,
    updatePalette(nextAccentHex: string) {
      accentMat.color.set(nextAccentHex);
      accentMat.emissive.set(nextAccentHex);
    },
    dispose() {
      legGeo.dispose();
      crossGeo.dispose();
      bUpGeo.dispose();
      backRestGeo.dispose();
      seatGeo.dispose();
      railGeo.dispose();
      rungs.dispose();
      rungGeo.dispose();
      caseBodyGeo.dispose();
      ledGeo.dispose();
      caseLidGeo.dispose();
      podBulbGeo.dispose();
      podStemGeo.dispose();
      podTipGeo.dispose();
      frameMat.dispose();
      accentMat.dispose();
      whiteGlossMat.dispose();
      ledMat.dispose();
      chromeTipMat.dispose();
    },
  };
}
