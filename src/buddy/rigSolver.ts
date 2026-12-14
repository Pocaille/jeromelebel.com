import * as THREE from 'three';
import { clamp, lerp, SpringScalar, SpringVec3 } from './mathSprings';

export type BoneName =
  | 'Hips'
  | 'Spine02'
  | 'Spine01'
  | 'Spine'
  | 'CoatFrontL'
  | 'CoatFrontR'
  | 'CoatBack'
  | 'neck'
  | 'Head'
  | 'head_end'
  | 'headfront'
  | 'LeftShoulder'
  | 'LeftArm'
  | 'LeftForeArm'
  | 'LeftHand'
  | 'LeftHand_End'
  | 'RightShoulder'
  | 'RightArm'
  | 'RightForeArm'
  | 'RightHand'
  | 'RightHand_End'
  | 'LeftUpLeg'
  | 'LeftLeg'
  | 'LeftFoot'
  | 'LeftToeBase'
  | 'LeftToe_end'
  | 'RightUpLeg'
  | 'RightLeg'
  | 'RightFoot'
  | 'RightToeBase'
  | 'RightToe_end';

interface BoneCalib {
  bone: THREE.Bone;
  bindLocalPos: THREE.Vector3;
  bindLocalQuat: THREE.Quaternion;
  bindWorldPos: THREE.Vector3;
  bindWorldQuat: THREE.Quaternion;
  /** Scratch quaternion capturing AnimationMixer pose for smooth procedural <-> mocap crossfades */
  mocapLocalQuat: THREE.Quaternion;
  /** Primary directional axis in bone-local space pointing toward primary child */
  localDir: THREE.Vector3;
  /** Secondary twist-reference axis in bone-local space (orthogonal to localDir) */
  localPole: THREE.Vector3;
  length: number;
}

export interface PoseTargets {
  /** World-space bottom center of feet (character stand point) */
  rootPos: THREE.Vector3;
  /** Character heading yaw (radians, 0 = facing +Z toward viewer) */
  facingYaw: number;
  /** Pelvis vertical dip / crouch offset relative to standing hip height (m) */
  pelvisDip: number;
  /** Pelvis lateral sway (m in character local X) */
  pelvisSwayX: number;
  /** Pelvis forward/back shift (m in character local Z) */
  pelvisShiftZ: number;
  /** Pelvis pitch (lean forward +, lean back -) */
  pelvisPitch: number;
  /** Pelvis yaw (hip twist left/right during stride) */
  pelvisYaw?: number;
  /** Pelvis roll (hip pop left/right) */
  pelvisRoll: number;
  /** Spine pitch distributed across Spine02 -> Spine01 -> Spine */
  torsoPitch: number;
  torsoYaw: number;
  torsoRoll: number;
  /** Head gaze target in world space (or null for default forward) */
  lookTarget: THREE.Vector3 | null;
  headTiltRoll: number;
  headNodOffset: number;
  /** World-space IK goals (ground-projected ankle targets at y = sole height) */
  leftFootPos: THREE.Vector3;
  rightFootPos: THREE.Vector3;
  leftFootYaw: number;
  rightFootYaw: number;
  /** Positive = dorsiflexion (toes up / heel strike), Negative = plantarflexion (heel up / push-off) */
  leftFootPitch: number;
  rightFootPitch: number;
  leftHandPos: THREE.Vector3;
  rightHandPos: THREE.Vector3;
  leftHandDir?: THREE.Vector3;
  rightHandDir?: THREE.Vector3;
  /** Optional world-space elbow pole nudges in char-local space */
  leftElbowPoleLocal?: THREE.Vector3;
  rightElbowPoleLocal?: THREE.Vector3;
  leftKneePoleLocal?: THREE.Vector3;
  rightKneePoleLocal?: THREE.Vector3;
  /** Shoulder shrug offsets (m up) */
  leftShoulderLift?: number;
  rightShoulderLift?: number;
  /** Optional full-body pendulum tilt (collar drag) */
  hangPitch?: number;
  hangRoll?: number;
  /** Intentional opening of left blue coat lapel (0..1) for inner pocket stowing */
  coatPocketOpenL?: number;
  lockContacts?: boolean;
}

export interface ShaderThemeUniforms {
  uThemeAccent: { value: THREE.Color };
  uThemeBg: { value: THREE.Color };
  uBeatGlow: { value: number };
}

export interface JeromeRig {
  root: THREE.Group;
  modelRoot: THREE.Object3D;
  skinnedMesh: THREE.SkinnedMesh;
  bones: Map<string, BoneCalib>;
  heightMeters: number;
  standingHipHeight: number;
  hipsBindOffset: THREE.Vector3;
  ankleHeightOffset: number;
  ankleBindZ: number;
  ankleBindX: number;
  upperLegLen: number;
  lowerLegLen: number;
  upperArmLen: number;
  lowerArmLen: number;
  leftFootRef: THREE.Object3D;
  rightFootRef: THREE.Object3D;
  leftHandRef: THREE.Object3D;
  rightHandRef: THREE.Object3D;
  headRef: THREE.Object3D;
  hipsRef: THREE.Object3D;
  leftEarAnchor: THREE.Object3D;
  rightEarAnchor: THREE.Object3D;
  leftPinchAnchor: THREE.Object3D;
  rightPinchAnchor: THREE.Object3D;
  coatPocketAnchor: THREE.Object3D;
  leftShadow: THREE.Mesh;
  rightShadow: THREE.Mesh;
  mixer: THREE.AnimationMixer | null;
  bassBeatsAction: THREE.AnimationAction | null;
  themeUniforms: ShaderThemeUniforms;
  /** World-space spring smoothing on end effectors to prevent robotic snaps */
  springs: {
    leftFoot: SpringVec3;
    rightFoot: SpringVec3;
    leftHand: SpringVec3;
    rightHand: SpringVec3;
    lookAt: SpringVec3;
    headYaw: SpringScalar;
    headPitch: SpringScalar;
    headRoll: SpringScalar;
  };
  /** Subtle secondary spring physics for lower jacket flaps (CoatFrontL/R, CoatBack) */
  coatSprings: {
    prevHipsWorld: THREE.Vector3;
    prevYaw: number;
    initialized: boolean;
    flareL: SpringScalar;
    flareR: SpringScalar;
    flareBack: SpringScalar;
    sideOpenL: SpringScalar;
  };
}

// Reusable scratch math objects (zero allocations in 60fps loop)
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vD = new THREE.Vector3();
const _vCharRight = new THREE.Vector3();
const _vCharUp = new THREE.Vector3();
const _vCharFwd = new THREE.Vector3();
const _mRot = new THREE.Matrix4();
const _mBind = new THREE.Matrix4();
const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();
const _qParentWorld = new THREE.Quaternion();
const _euler = new THREE.Euler();

const PRIMARY_CHILD: Partial<Record<BoneName, BoneName>> = {
  Hips: 'Spine02',
  Spine02: 'Spine01',
  Spine01: 'Spine',
  Spine: 'neck',
  neck: 'Head',
  Head: 'head_end',
  LeftShoulder: 'LeftArm',
  LeftArm: 'LeftForeArm',
  LeftForeArm: 'LeftHand',
  LeftHand: 'LeftHand_End',
  RightShoulder: 'RightArm',
  RightArm: 'RightForeArm',
  RightForeArm: 'RightHand',
  RightHand: 'RightHand_End',
  LeftUpLeg: 'LeftLeg',
  LeftLeg: 'LeftFoot',
  LeftFoot: 'LeftToeBase',
  LeftToeBase: 'LeftToe_end',
  RightUpLeg: 'RightLeg',
  RightLeg: 'RightFoot',
  RightFoot: 'RightToeBase',
  RightToeBase: 'RightToe_end',
};

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.58)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.25)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Calibrates the Meshy skeleton in pure T-pose, normalizes character height to
 * ~1.70m standing on Y=0, attaches PBR shader-harmonized lighting & contact shadows.
 */
export function setupJeromeRig(
  gltfScene: THREE.Object3D,
  animations: THREE.AnimationClip[],
  initialAccentHex: string,
  initialBgHex: string
): JeromeRig {
  const root = new THREE.Group();
  root.name = 'JeromeBuddyRoot';
  root.add(gltfScene);

  let skinnedMesh: THREE.SkinnedMesh | null = null;
  gltfScene.traverse((obj) => {
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh && !skinnedMesh) {
      skinnedMesh = obj as THREE.SkinnedMesh;
    }
  });

  if (!skinnedMesh) {
    throw new Error('Jerome GLB does not contain a SkinnedMesh');
  }
  const mesh = skinnedMesh as THREE.SkinnedMesh;
  mesh.frustumCulled = false;

  // Ensure exact T-pose bind state before calibrating bind vectors
  root.updateMatrixWorld(true);
  mesh.skeleton.pose();
  root.updateMatrixWorld(true);

  // Measure mesh bounding box in upright Y-up bind pose to normalize height & stand soles at y = 0
  const box = new THREE.Box3().setFromObject(mesh);
  const rawHeight = Math.max(0.5, box.max.y - box.min.y);
  const targetHeight = 1.70;
  const uniformScale = targetHeight / rawHeight;
  gltfScene.scale.multiplyScalar(uniformScale);
  root.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(mesh);
  // Shift down so shoes rest flat on floor y = 0
  gltfScene.position.y -= scaledBox.min.y;
  root.updateMatrixWorld(true);

  const lFootTmp = new THREE.Vector3();
  const footObj = mesh.skeleton.bones.find((b) => b.name === 'LeftFoot');
  if (footObj) {
    footObj.getWorldPosition(lFootTmp);
  }
  const ankleHeightOffset = clamp(lFootTmp.y > 0.04 ? lFootTmp.y : 0.132, 0.06, 0.16);
  const ankleBindZ = Number.isFinite(lFootTmp.z) ? lFootTmp.z : -0.05;
  const ankleBindX = lFootTmp.x > 0.05 ? lFootTmp.x : 0.11;

  const themeUniforms: ShaderThemeUniforms = {
    uThemeAccent: { value: new THREE.Color(initialAccentHex) },
    uThemeBg: { value: new THREE.Color(initialBgHex) },
    uBeatGlow: { value: 0 },
  };

  // Preserve original PBR scan textures while adding subtle shader-palette rim & Bayer dither grade
  mesh.traverse((obj) => {
    const m = (obj as THREE.Mesh).material;
    const mats = Array.isArray(m) ? m : m ? [m] : [];
    for (const mat of mats) {
      if (mat && (mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        const std = mat as THREE.MeshStandardMaterial;
        std.roughness = Math.max(std.roughness, 0.72);
        std.metalness = Math.min(std.metalness, 0.12);
        std.onBeforeCompile = (shader) => {
          shader.uniforms.uThemeAccent = themeUniforms.uThemeAccent;
          shader.uniforms.uThemeBg = themeUniforms.uThemeBg;
          shader.uniforms.uBeatGlow = themeUniforms.uBeatGlow;

          shader.fragmentShader =
            `
            uniform vec3 uThemeAccent;
            uniform vec3 uThemeBg;
            uniform float uBeatGlow;
            float bayer4x4(vec2 p) {
              int x = int(mod(p.x, 4.0));
              int y = int(mod(p.y, 4.0));
              int i = y * 4 + x;
              float m[16];
              m[0]=0.0; m[1]=8.0; m[2]=2.0; m[3]=10.0;
              m[4]=12.0; m[5]=4.0; m[6]=14.0; m[7]=6.0;
              m[8]=3.0; m[9]=11.0; m[10]=1.0; m[11]=9.0;
              m[12]=15.0; m[13]=7.0; m[14]=13.0; m[15]=5.0;
              for (int k = 0; k < 16; k++) {
                if (k == i) return (m[k] + 0.5) / 16.0;
              }
              return 0.5;
            }
            ` + shader.fragmentShader;

          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <dithering_fragment>',
            `
            #include <dithering_fragment>
            vec3 viewDirSafe = normalize(vViewPosition);
            float fresnel = pow(1.0 - clamp(abs(dot(normal, viewDirSafe)), 0.0, 1.0), 2.6);
            float rimMask = fresnel * (0.14 + 0.14 * uBeatGlow);
            gl_FragColor.rgb = mix(gl_FragColor.rgb, uThemeAccent * 1.15, rimMask);
            float luma = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
            float shadowBlend = smoothstep(0.32, 0.02, luma) * 0.14;
            gl_FragColor.rgb = mix(gl_FragColor.rgb, max(gl_FragColor.rgb, uThemeBg * 1.6), shadowBlend);
            float ditherAmt = (bayer4x4(gl_FragCoord.xy * 0.5) - 0.5) * 0.025;
            gl_FragColor.rgb = clamp(gl_FragColor.rgb + ditherAmt, 0.0, 1.0);
            `
          );
        };
        std.needsUpdate = true;
      }
    }
  });

  // Calibrate every bone's world/local bind pose & primary aim axis
  const bones = new Map<string, BoneCalib>();
  const boneByName = new Map<string, THREE.Bone>();
  for (const b of mesh.skeleton.bones) {
    boneByName.set(b.name, b);
  }

  for (const b of mesh.skeleton.bones) {
    const bindWorldPos = new THREE.Vector3();
    const bindWorldQuat = new THREE.Quaternion();
    b.getWorldPosition(bindWorldPos);
    b.getWorldQuaternion(bindWorldQuat);

    const childName = PRIMARY_CHILD[b.name as BoneName];
    const childBone = childName ? boneByName.get(childName) : (b.children[0] as THREE.Bone | undefined);
    const localDir = new THREE.Vector3(0, 1, 0);
    let length = 0.15;

    if (childBone) {
      const childWorldPos = new THREE.Vector3();
      childBone.getWorldPosition(childWorldPos);
      const diffWorld = childWorldPos.clone().sub(bindWorldPos);
      length = Math.max(0.05, diffWorld.length());
      if (diffWorld.lengthSq() > 1e-6) {
        localDir
          .copy(diffWorld)
          .normalize()
          .applyQuaternion(bindWorldQuat.clone().invert())
          .normalize();
      }
    }

    const refWorldPole = new THREE.Vector3(0, 0, 1);
    if (
      b.name === 'LeftArm' ||
      b.name === 'LeftForeArm' ||
      b.name === 'RightArm' ||
      b.name === 'RightForeArm'
    ) {
      refWorldPole.set(0, 0, -1);
    } else if (
      b.name === 'LeftFoot' ||
      b.name === 'RightFoot' ||
      b.name === 'LeftToeBase' ||
      b.name === 'RightToeBase' ||
      b.name === 'LeftHand' ||
      b.name === 'RightHand'
    ) {
      refWorldPole.set(0, 1, 0);
    }

    const localPole = refWorldPole
      .clone()
      .applyQuaternion(bindWorldQuat.clone().invert());
    localPole.addScaledVector(localDir, -localPole.dot(localDir));
    if (localPole.lengthSq() < 1e-4) {
      const worldFallback =
        Math.abs(refWorldPole.z) > 0.5
          ? new THREE.Vector3(1, 0, 0)
          : new THREE.Vector3(0, 0, 1);
      localPole.copy(worldFallback).applyQuaternion(bindWorldQuat.clone().invert());
      localPole.addScaledVector(localDir, -localPole.dot(localDir));
    }
    localPole.normalize();

    bones.set(b.name, {
      bone: b,
      bindLocalPos: b.position.clone(),
      bindLocalQuat: b.quaternion.clone(),
      bindWorldPos,
      bindWorldQuat,
      mocapLocalQuat: b.quaternion.clone(),
      localDir,
      localPole,
      length,
    });
  }

  const hipsCal = bones.get('Hips')!;
  const spine02Cal = bones.get('Spine02')!;
  const leftUpLeg = bones.get('LeftUpLeg')!;
  const leftLeg = bones.get('LeftLeg')!;
  const leftArm = bones.get('LeftArm')!;
  const leftForeArm = bones.get('LeftForeArm')!;
  const rightArm = bones.get('RightArm')!;
  const rightForeArm = bones.get('RightForeArm')!;
  const leftFoot = bones.get('LeftFoot')!;
  const rightFoot = bones.get('RightFoot')!;
  const leftHand = bones.get('LeftHand')!;
  const rightHand = bones.get('RightHand')!;
  const headCal = bones.get('Head')!;

  root.updateMatrixWorld(true);

  // 1. Calibrated ear canal anchors measured directly from the 1.70m scan head mesh
  headCal.bone.updateWorldMatrix(true, false);
  const leftEarAnchor = new THREE.Object3D();
  const rightEarAnchor = new THREE.Object3D();
  leftEarAnchor.name = 'LeftEarAnchor';
  rightEarAnchor.name = 'RightEarAnchor';
  headCal.bone.add(leftEarAnchor, rightEarAnchor);
  const earY = headCal.bindWorldPos.y + 0.089;
  const earZ = headCal.bindWorldPos.z + 0.048; // ~ -0.018m in world Z (true tragus position)
  leftEarAnchor.position.copy(
    headCal.bone.worldToLocal(new THREE.Vector3(0.091, earY, earZ))
  );
  rightEarAnchor.position.copy(
    headCal.bone.worldToLocal(new THREE.Vector3(-0.080, earY, earZ))
  );

  // 2. Thumb/index pinch anchors on LeftHand & RightHand so held earbuds/case sit in fingers, not inside wrist cuff
  leftHand.bone.updateWorldMatrix(true, false);
  rightHand.bone.updateWorldMatrix(true, false);
  const leftPinchAnchor = new THREE.Object3D();
  const rightPinchAnchor = new THREE.Object3D();
  leftPinchAnchor.name = 'LeftPinchAnchor';
  rightPinchAnchor.name = 'RightPinchAnchor';
  leftHand.bone.add(leftPinchAnchor);
  rightHand.bone.add(rightPinchAnchor);
  leftPinchAnchor.position.copy(
    leftHand.bone.worldToLocal(
      new THREE.Vector3(
        leftHand.bindWorldPos.x + 0.074,
        leftHand.bindWorldPos.y - 0.010,
        leftHand.bindWorldPos.z + 0.014
      )
    )
  );
  rightPinchAnchor.position.copy(
    rightHand.bone.worldToLocal(
      new THREE.Vector3(
        rightHand.bindWorldPos.x - 0.074,
        rightHand.bindWorldPos.y - 0.010,
        rightHand.bindWorldPos.z + 0.014
      )
    )
  );

  // 3. Inner left coat pocket anchor on Spine02 (physically behind CoatFrontL lapel & in front of black t-shirt)
  spine02Cal.bone.updateWorldMatrix(true, false);
  const coatPocketAnchor = new THREE.Object3D();
  coatPocketAnchor.name = 'CoatPocketAnchor';
  spine02Cal.bone.add(coatPocketAnchor);
  coatPocketAnchor.position.copy(
    spine02Cal.bone.worldToLocal(new THREE.Vector3(0.132, 1.022, 0.132))
  );

  // Soft radial contact shadow quads placed dynamically beneath feet
  const shadowTex = createContactShadowTexture();
  const shadowGeo = new THREE.PlaneGeometry(0.36, 0.24);
  shadowGeo.rotateX(-Math.PI / 2);
  const leftShadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const rightShadowMat = leftShadowMat.clone();
  const leftShadow = new THREE.Mesh(shadowGeo, leftShadowMat);
  const rightShadow = new THREE.Mesh(shadowGeo, rightShadowMat);
  leftShadow.renderOrder = 1;
  rightShadow.renderOrder = 1;
  root.add(leftShadow, rightShadow);

  // Optional Bass_Beats AnimationMixer
  let mixer: THREE.AnimationMixer | null = null;
  let bassBeatsAction: THREE.AnimationAction | null = null;
  const bassClip = animations.find((a) => a.name === 'Bass_Beats') ?? animations[0] ?? null;
  if (bassClip) {
    mixer = new THREE.AnimationMixer(gltfScene);
    bassBeatsAction = mixer.clipAction(bassClip);
    bassBeatsAction.loop = THREE.LoopRepeat;
    bassBeatsAction.enabled = false;
  }

  return {
    root,
    modelRoot: gltfScene,
    skinnedMesh: mesh,
    bones,
    heightMeters: targetHeight,
    standingHipHeight: hipsCal.bindWorldPos.y,
    hipsBindOffset: hipsCal.bindWorldPos.clone(),
    ankleHeightOffset,
    ankleBindZ,
    ankleBindX,
    upperLegLen: leftUpLeg.length,
    lowerLegLen: leftLeg.length,
    upperArmLen: Math.max(leftArm.length, rightArm.length),
    lowerArmLen: Math.max(leftForeArm.length, rightForeArm.length),
    leftFootRef: leftFoot.bone,
    rightFootRef: rightFoot.bone,
    leftHandRef: leftHand.bone,
    rightHandRef: rightHand.bone,
    headRef: headCal.bone,
    hipsRef: hipsCal.bone,
    leftEarAnchor,
    rightEarAnchor,
    leftPinchAnchor,
    rightPinchAnchor,
    coatPocketAnchor,
    leftShadow,
    rightShadow,
    mixer,
    bassBeatsAction,
    themeUniforms,
    springs: {
      // Foot springs operate in character-local offsets (lx, ly, lz) so rapid yaw turns never cross legs
      leftFoot: new SpringVec3(ankleBindX, 0, ankleBindZ),
      rightFoot: new SpringVec3(-ankleBindX, 0, ankleBindZ),
      leftHand: new SpringVec3(0.262, 0.86, 0.04),
      rightHand: new SpringVec3(-0.262, 0.86, 0.04),
      lookAt: new SpringVec3(0, 1.55, 2.0),
      headYaw: new SpringScalar(0),
      headPitch: new SpringScalar(0),
      headRoll: new SpringScalar(0),
    },
    coatSprings: {
      prevHipsWorld: new THREE.Vector3(),
      prevYaw: 0,
      initialized: false,
      flareL: new SpringScalar(0.015),
      flareR: new SpringScalar(0.015),
      flareBack: new SpringScalar(0.012),
      sideOpenL: new SpringScalar(0),
    },
  };
}

/**
 * Computes exact bone world quaternion so `calib.localDir` aligns with `worldDir`
 * and `calib.localPole` aligns best with `worldPole`, then writes parent-local quaternion.
 */
export function aimBoneWorld(
  calib: BoneCalib,
  worldDir: THREE.Vector3,
  worldPole: THREE.Vector3
): void {
  const bone = calib.bone;
  const dir = _vA.copy(worldDir);
  if (dir.lengthSq() < 1e-8) return;
  dir.normalize();

  const pole = _vB.copy(worldPole).addScaledVector(dir, -dir.dot(worldPole));
  if (pole.lengthSq() < 1e-6) {
    pole.set(0, 0, 1).addScaledVector(dir, -dir.z);
    if (pole.lengthSq() < 1e-6) pole.set(1, 0, 0);
  }
  pole.normalize();
  const binormW = _vC.crossVectors(dir, pole).normalize();
  _mRot.makeBasis(dir, pole, binormW);

  const localCross = _vD.crossVectors(calib.localDir, calib.localPole).normalize();
  _mBind.makeBasis(calib.localDir, calib.localPole, localCross);
  _mBind.transpose();
  _mRot.multiply(_mBind);

  _qA.setFromRotationMatrix(_mRot);

  if (bone.parent) {
    bone.parent.updateWorldMatrix(true, false);
    bone.parent.getWorldQuaternion(_qParentWorld);
    bone.quaternion.copy(_qParentWorld).invert().multiply(_qA);
  } else {
    bone.quaternion.copy(_qA);
  }
  bone.updateWorldMatrix(false, false);
}

/**
 * Zero-error bind-relative postural rotation in character-local space (+X=Left, +Y=Up, +Z=Fwd).
 * Preserves each bone's exact natural rest curvature when angles are (0, 0, 0).
 */
function applyBindRelativeRotation(
  calib: BoneCalib,
  charQuat: THREE.Quaternion,
  pitch: number,
  yaw: number,
  roll: number
): void {
  _euler.set(pitch, yaw, roll, 'YXZ');
  _qB.setFromEuler(_euler);
  _qA.copy(charQuat).multiply(_qB).multiply(calib.bindWorldQuat);
  if (calib.bone.parent) {
    calib.bone.parent.updateWorldMatrix(true, false);
    calib.bone.parent.getWorldQuaternion(_qParentWorld);
    calib.bone.quaternion.copy(_qParentWorld).invert().multiply(_qA);
  } else {
    calib.bone.quaternion.copy(_qA);
  }
  calib.bone.updateWorldMatrix(false, false);
}

const _ikRoot = new THREE.Vector3();
const _ikToTarget = new THREE.Vector3();
const _ikDir = new THREE.Vector3();
const _ikToPole = new THREE.Vector3();
const _ikJoint = new THREE.Vector3();
const _ikClampedTarget = new THREE.Vector3();
const _ikUpperDir = new THREE.Vector3();
const _ikLowerDir = new THREE.Vector3();
const _ikEffPole = new THREE.Vector3();
const _ikPlaneNormal = new THREE.Vector3();
const _ikUpperPole = new THREE.Vector3();
const _ikLowerPole = new THREE.Vector3();

/**
 * Singularity-free analytical 2-bone IK in world space (hips -> knee -> ankle, shoulder -> elbow -> wrist).
 * Computes the exact bend-plane normal `dirToTarget × effPole` so `bonePole = planeNormal × boneDir`
 * remains smooth and unit-length across the entire 0°..180° flexion range without 90°/180° twist flips.
 */
export function solveTwoBoneIK(
  upper: BoneCalib,
  lower: BoneCalib,
  targetWorldPos: THREE.Vector3,
  poleWorldPos: THREE.Vector3,
  bendInwardSign = 1,
  constrainChain?: (rootWorld: THREE.Vector3, jointWorld: THREE.Vector3, endWorld: THREE.Vector3) => void,
  maxReachRatio = 0.990
): void {
  upper.bone.updateWorldMatrix(true, false);
  upper.bone.getWorldPosition(_ikRoot);

  const l1 = upper.length;
  const l2 = lower.length;
  const minDist = Math.abs(l1 - l2) + 0.018;
  const maxDist = (l1 + l2) * maxReachRatio;

  const solveTriangle = () => {
    _ikToTarget.copy(_ikClampedTarget).sub(_ikRoot);
    let dist = _ikToTarget.length();
    if (dist < 1e-5) {
      _ikToTarget.set(0, -1, 0);
      dist = minDist;
    }
    _ikDir.copy(_ikToTarget).divideScalar(dist);
    dist = clamp(dist, minDist, maxDist);
    _ikClampedTarget.copy(_ikRoot).addScaledVector(_ikDir, dist);

    const cosAngle = clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1);
    const sinAngle = Math.sqrt(Math.max(0, 1 - cosAngle * cosAngle));

    _ikToPole.copy(poleWorldPos).sub(_ikRoot);
    _ikToPole.addScaledVector(_ikDir, -_ikToPole.dot(_ikDir));
    if (_ikToPole.lengthSq() < 1e-6) {
      _ikToPole.set(0, 0, 1).addScaledVector(_ikDir, -_ikDir.z);
      if (_ikToPole.lengthSq() < 1e-6) _ikToPole.set(1, 0, 0);
    }
    _ikToPole.normalize();

    _ikJoint
      .copy(_ikRoot)
      .addScaledVector(_ikDir, cosAngle * l1)
      .addScaledVector(_ikToPole, bendInwardSign * sinAngle * l1);
  };

  _ikClampedTarget.copy(targetWorldPos);
  solveTriangle();

  if (constrainChain) {
    // Up to 3 analytical projection-and-resolve passes guarantee true solved bones clear the torso capsule
    for (let iter = 0; iter < 3; iter++) {
      const prevEndX = _ikClampedTarget.x;
      const prevEndY = _ikClampedTarget.y;
      const prevEndZ = _ikClampedTarget.z;
      constrainChain(_ikRoot, _ikJoint, _ikClampedTarget);
      const endMovedSq =
        (_ikClampedTarget.x - prevEndX) ** 2 +
        (_ikClampedTarget.y - prevEndY) ** 2 +
        (_ikClampedTarget.z - prevEndZ) ** 2;
      if (endMovedSq > 1e-7) {
        solveTriangle();
      } else {
        break;
      }
    }
    constrainChain(_ikRoot, _ikJoint, _ikClampedTarget);
    _ikUpperDir.copy(_ikJoint).sub(_ikRoot);
    if (_ikUpperDir.lengthSq() > 1e-6) {
      _ikJoint.copy(_ikRoot).addScaledVector(_ikUpperDir.normalize(), l1);
    }
  }

  _ikUpperDir.copy(_ikJoint).sub(_ikRoot).normalize();
  _ikLowerDir.copy(_ikClampedTarget).sub(_ikJoint);
  if (_ikLowerDir.lengthSq() < 1e-6) {
    _ikLowerDir.copy(_ikDir);
  } else {
    _ikLowerDir.normalize();
  }

  // Derive smooth effective pole in the actual solved hinge plane so constrained elbows twist naturally
  _ikEffPole.copy(_ikUpperDir).addScaledVector(_ikDir, -_ikUpperDir.dot(_ikDir));
  const bendMag = _ikEffPole.length();
  if (bendMag > 0.08) {
    _ikEffPole.divideScalar(bendMag).multiplyScalar(bendInwardSign);
    if (bendMag < 0.22) {
      const w = (bendMag - 0.08) / 0.14;
      _ikEffPole.lerpVectors(_ikToPole, _ikEffPole, w).normalize();
    }
  } else {
    _ikEffPole.copy(_ikToPole);
  }

  _ikPlaneNormal.crossVectors(_ikDir, _ikEffPole);
  if (_ikPlaneNormal.lengthSq() < 1e-6) {
    _ikPlaneNormal.set(1, 0, 0);
  } else {
    _ikPlaneNormal.normalize();
  }

  _ikUpperPole.crossVectors(_ikPlaneNormal, _ikUpperDir).normalize();
  _ikLowerPole.crossVectors(_ikPlaneNormal, _ikLowerDir).normalize();

  aimBoneWorld(upper, _ikUpperDir, _ikUpperPole);
  aimBoneWorld(lower, _ikLowerDir, _ikLowerPole);
}

/** Reset end-effector springs to natural yaw-aligned standing offsets around a teleported rootPos. */
export function resetSpringsToPose(rig: JeromeRig, rootPos: THREE.Vector3, facingYaw = 0): void {
  const c = Math.cos(facingYaw);
  const s = Math.sin(facingYaw);
  // Foot springs are character-local (lx, ly, lz)
  rig.springs.leftFoot.reset(_vA.set(rig.ankleBindX, 0, rig.ankleBindZ));
  rig.springs.rightFoot.reset(_vA.set(-rig.ankleBindX, 0, rig.ankleBindZ));
  // Hand springs are world-space, rotated by facingYaw
  rig.springs.leftHand.reset(
    _vA.set(rootPos.x + 0.262 * c + 0.04 * s, rootPos.y + 0.86, rootPos.z - 0.262 * s + 0.04 * c)
  );
  rig.springs.rightHand.reset(
    _vA.set(rootPos.x - 0.262 * c + 0.04 * s, rootPos.y + 0.86, rootPos.z + 0.262 * s + 0.04 * c)
  );
  rig.springs.lookAt.reset(_vA.set(rootPos.x + 2.0 * s, rootPos.y + 1.55, rootPos.z + 2.0 * c));
  rig.springs.headYaw.reset(0);
  rig.springs.headPitch.reset(0);
  rig.springs.headRoll.reset(0);
}

/** Reset all bones to calibrated T-pose bind state before layering world-space IK. */
export function resetToBindPose(rig: JeromeRig): void {
  for (const cal of rig.bones.values()) {
    cal.bone.position.copy(cal.bindLocalPos);
    cal.bone.quaternion.copy(cal.bindLocalQuat);
  }
}

const _charQuat = new THREE.Quaternion();
const _kneePoleL = new THREE.Vector3();
const _kneePoleR = new THREE.Vector3();
const _elbowPoleL = new THREE.Vector3();
const _elbowPoleR = new THREE.Vector3();
const _handDir = new THREE.Vector3();
const _clampedHandL = new THREE.Vector3();
const _clampedHandR = new THREE.Vector3();
const _relTorso = new THREE.Vector3();
const _torsoCenter = new THREE.Vector3();
const _segSample = new THREE.Vector3();
const _segPushed = new THREE.Vector3();
const _coatAxis = new THREE.Vector3();
const _coatQ1 = new THREE.Quaternion();
const _coatQ2 = new THREE.Quaternion();
const _coatParentQ = new THREE.Quaternion();
const _coatRestWorldQ = new THREE.Quaternion();
const _coatHipsPos = new THREE.Vector3();
const _vHeadApprox = new THREE.Vector3();
const _relLook = new THREE.Vector3();
const _lHipSocket = new THREE.Vector3();
const _rHipSocket = new THREE.Vector3();
const _lAnkleGoal = new THREE.Vector3();
const _rAnkleGoal = new THREE.Vector3();

/**
 * Drives CoatFrontL, CoatFrontR, and CoatBack with outward-only spring physics reactive to
 * hip bounce, lateral sway, seated thigh lift, and active inner-pocket lapel opening (`coatPocketOpenL`).
 */
function applySubtleCoatFloat(
  rig: JeromeRig,
  hipsWorld: THREE.Vector3,
  charRight: THREE.Vector3,
  charFwd: THREE.Vector3,
  facingYaw: number,
  pelvisDip: number,
  coatPocketOpenL: number,
  dt: number
): void {
  const coatL = rig.bones.get('CoatFrontL');
  const coatR = rig.bones.get('CoatFrontR');
  const coatB = rig.bones.get('CoatBack');
  if (!coatL && !coatR && !coatB) return;

  const cs = rig.coatSprings;
  let velY = 0;
  let velX = 0;
  let velYaw = 0;
  const safeDt = clamp(dt, 1 / 240, 0.05);

  if (!cs.initialized) {
    cs.prevHipsWorld.copy(hipsWorld);
    cs.prevYaw = facingYaw;
    cs.initialized = true;
  } else {
    const dx = hipsWorld.x - cs.prevHipsWorld.x;
    const dy = hipsWorld.y - cs.prevHipsWorld.y;
    const dz = hipsWorld.z - cs.prevHipsWorld.z;
    if (dx * dx + dy * dy + dz * dz < 0.25) {
      velY = dy / safeDt;
      velX = (dx * charRight.x + dz * charRight.z) / safeDt;
      let dYaw = facingYaw - cs.prevYaw;
      if (dYaw > Math.PI) dYaw -= Math.PI * 2;
      if (dYaw < -Math.PI) dYaw += Math.PI * 2;
      velYaw = dYaw / safeDt;
    }
    cs.prevHipsWorld.copy(hipsWorld);
    cs.prevYaw = facingYaw;
  }

  const beatPulse = clamp(rig.themeUniforms.uBeatGlow.value, 0, 1);
  const bounceLift = clamp(Math.abs(velY) * 0.045 + beatPulse * 0.025, 0, 0.085);
  const spinLift = clamp(Math.abs(velYaw) * 0.014, 0, 0.04);
  const swayBias = clamp(velX * 0.032, -0.035, 0.035);
  // Lift front coat hems smoothly over raised thighs when crouching or sitting
  const sitDrape = clamp((-pelvisDip - 0.12) * 0.55, 0, 0.16);
  const pocketOpen = clamp(coatPocketOpenL, 0, 1);

  const targetL = clamp(
    0.014 + bounceLift + spinLift + sitDrape + Math.max(0, -swayBias) + pocketOpen * 0.27,
    0.008,
    0.34
  );
  const targetR = clamp(
    0.014 + bounceLift + spinLift + sitDrape + Math.max(0, swayBias),
    0.008,
    0.22
  );
  const targetB = clamp(0.012 + bounceLift * 0.85 + spinLift * 0.9, 0.006, 0.12);
  const targetSideL = pocketOpen * 0.13;

  const flL = clamp(cs.flareL.step(targetL, safeDt, pocketOpen > 0.02 ? 7.5 : 3.4, 0.68), 0, 0.36);
  const flR = clamp(cs.flareR.step(targetR, safeDt, 3.4, 0.62), 0, 0.24);
  const flB = clamp(cs.flareBack.step(targetB, safeDt, 3.0, 0.64), 0, 0.13);
  const extraSideL = clamp(cs.sideOpenL.step(targetSideL, safeDt, 7.5, 0.72), 0, 0.16);

  const applyOutwardQuat = (cal: BoneCalib | undefined, fwdFlare: number, sideFlare: number) => {
    if (!cal || !cal.bone.parent) return;
    cal.bone.parent.updateWorldMatrix(true, false);
    cal.bone.parent.getWorldQuaternion(_coatParentQ);
    _coatRestWorldQ.copy(_coatParentQ).multiply(cal.bindLocalQuat);

    _coatAxis.copy(charRight).negate();
    _coatQ1.setFromAxisAngle(_coatAxis, fwdFlare);
    _coatQ2.setFromAxisAngle(charFwd, sideFlare);
    _coatQ1.multiply(_coatQ2);

    _coatQ1.multiply(_coatRestWorldQ);
    cal.bone.quaternion.copy(_coatParentQ).invert().multiply(_coatQ1);
    cal.bone.updateWorldMatrix(false, false);
  };

  applyOutwardQuat(coatL, flL, flL * 0.42 + extraSideL);
  applyOutwardQuat(coatR, flR, -flR * 0.42);
  applyOutwardQuat(coatB, -flB, 0);
}

/**
 * Evaluates the exact measured 1.70m scan coat/torso/hip/head outer profile centered on the
 * true garment axis (`hipsWorld + 0.048*charFwd + 0.008*charRight`) and pushes any arm point
 * outside by `sleeveRadius` so hands, wrists, forearms, and elbows never enter the mesh.
 */
function pushPointOutsideBodyEnvelope(
  worldPt: THREE.Vector3,
  hipsWorld: THREE.Vector3,
  charRight: THREE.Vector3,
  charUp: THREE.Vector3,
  charFwd: THREE.Vector3,
  sideSign: 1 | -1,
  sleeveRadius: number,
  out: THREE.Vector3
): boolean {
  out.copy(worldPt);
  // True coat volumetric center sits 4.8cm anterior and 0.8cm left of Hips bone head
  _torsoCenter
    .copy(hipsWorld)
    .addScaledVector(charFwd, 0.048)
    .addScaledVector(charRight, 0.008);

  _relTorso.copy(worldPt).sub(_torsoCenter);
  const ly = _relTorso.dot(charUp);
  // Cover from mid-thighs (-0.36m below hips, Y=0.55m) up to head crown (+0.74m above hips, Y=1.65m)
  if (ly < -0.36 || ly > 0.74) return false;

  const lx = _relTorso.dot(charRight);
  const lz = _relTorso.dot(charFwd);

  let baseRx: number;
  let baseRzFwd: number;
  let baseRzBack: number;

  if (ly < -0.08) {
    // Thighs -> lower ribbed jacket hem (-0.36 .. -0.08, Y=0.55..0.83m)
    const t = clamp((ly + 0.36) / 0.28, 0, 1);
    baseRx = lerp(0.195, 0.236, t);
    baseRzFwd = lerp(0.148, 0.180, t);
    baseRzBack = lerp(0.135, 0.180, t);
  } else if (ly <= 0.18) {
    // Lower jacket waist -> mid-ribcage (-0.08 .. +0.18, Y=0.83..1.09m)
    const t = clamp((ly + 0.08) / 0.26, 0, 1);
    baseRx = lerp(0.236, 0.208, t);
    baseRzFwd = lerp(0.180, 0.175, t);
    baseRzBack = lerp(0.180, 0.170, t);
  } else if (ly <= 0.48) {
    // Elbow / under-armpit ribcage -> collar (+0.18 .. +0.48, Y=1.09..1.39m; true ribcage halfX is 0.16m..0.13m!)
    const t = clamp((ly - 0.18) / 0.30, 0, 1);
    baseRx = lerp(0.208, 0.138, t);
    baseRzFwd = lerp(0.175, 0.125, t);
    baseRzBack = lerp(0.170, 0.135, t);
  } else {
    // Neck & head skull guard (+0.48 .. +0.74, Y=1.39..1.65m)
    baseRx = 0.082;
    baseRzFwd = 0.118;
    baseRzBack = 0.115;
  }

  // Lateral palm margin is slim (2.4cm) when hanging naturally at sides, full (4.8..6.0cm) in front of chest
  const effectiveMarginX = ly > 0.48 ? Math.min(sleeveRadius, 0.024) : Math.min(sleeveRadius, 0.044);
  const effectiveMarginZ = ly > 0.48 ? Math.min(sleeveRadius, 0.024) : sleeveRadius;
  const rx = baseRx + effectiveMarginX;
  const rz = (lz >= 0 ? baseRzFwd : baseRzBack) + effectiveMarginZ;

  const nx = lx / rx;
  const nz = lz / rz;
  const ellSq = nx * nx + nz * nz;
  if (ellSq >= 1.0) return false;

  const ell = Math.sqrt(ellSq);
  let outX: number;
  let outZ: number;
  if (ell < 0.08) {
    outX = sideSign * rx;
    outZ = 0.06;
  } else {
    const scale = 1.0 / ell;
    outX = lx * scale;
    outZ = lz * scale;
  }

  out
    .copy(_torsoCenter)
    .addScaledVector(charRight, outX)
    .addScaledVector(charUp, ly)
    .addScaledVector(charFwd, outZ);
  return true;
}

/**
 * Enforces full-arm capsule clearance across elbow, wrist, AND interior forearm/upper-arm
 * segments so diagonal reaches across the chest swing cleanly AROUND the denim jacket.
 */
function enforceArmChainClearance(
  shoulderWorld: THREE.Vector3,
  elbowWorld: THREE.Vector3,
  wristWorld: THREE.Vector3,
  hipsWorld: THREE.Vector3,
  charRight: THREE.Vector3,
  charUp: THREE.Vector3,
  charFwd: THREE.Vector3,
  sideSign: 1 | -1
): void {
  // 1. Push wrist (2.6cm lateral / 4.6cm anterior) & elbow (4.4cm lateral / 6.2cm anterior) outside true body
  const wrRelZ = _vD.copy(wristWorld).sub(hipsWorld).dot(charFwd);
  const wrMargin = wrRelZ > 0.12 ? 0.046 : 0.026;
  pushPointOutsideBodyEnvelope(
    wristWorld,
    hipsWorld,
    charRight,
    charUp,
    charFwd,
    sideSign,
    wrMargin,
    wristWorld
  );
  pushPointOutsideBodyEnvelope(
    elbowWorld,
    hipsWorld,
    charRight,
    charUp,
    charFwd,
    sideSign,
    0.056,
    elbowWorld
  );

  // 2. Check interior points along the forearm cylinder (t = 0.30, 0.55, 0.78)
  // If the forearm chord cuts diagonally across the coat ribs, bow both elbow & wrist outward!
  for (let pass = 0; pass < 2; pass++) {
    for (const t of [0.32, 0.55, 0.76]) {
      _segSample.lerpVectors(elbowWorld, wristWorld, t);
      if (
        pushPointOutsideBodyEnvelope(
          _segSample,
          hipsWorld,
          charRight,
          charUp,
          charFwd,
          sideSign,
          0.060,
          _segPushed
        )
      ) {
        _vD.copy(_segPushed).sub(_segSample);
        // Distribute pushout to elbow and wrist weighted by proximity along the chord
        elbowWorld.addScaledVector(_vD, (1 - t) * 1.15);
        wristWorld.addScaledVector(_vD, t * 0.95);
      }
    }

    // Also guard mid-lower upper arm (t = 0.65 from shoulder to elbow)
    _segSample.lerpVectors(shoulderWorld, elbowWorld, 0.68);
    if (
      pushPointOutsideBodyEnvelope(
        _segSample,
        hipsWorld,
        charRight,
        charUp,
        charFwd,
        sideSign,
        0.062,
        _segPushed
      )
    ) {
      _vD.copy(_segPushed).sub(_segSample);
      elbowWorld.addScaledVector(_vD, 1.25);
    }
  }

  // Final wrist surface guarantee after chord adjustments
  pushPointOutsideBodyEnvelope(
    wristWorld,
    hipsWorld,
    charRight,
    charUp,
    charFwd,
    sideSign,
    wrMargin,
    wristWorld
  );
}

/**
 * Solves complete body posture in character/world space from high-level behavioral PoseTargets.
 */
export function applyFullBodyPose(
  rig: JeromeRig,
  pose: PoseTargets,
  groundYLeft: number,
  groundYRight: number,
  mocapBlend = 0,
  dt = 1 / 60
): void {
  const hips = rig.bones.get('Hips')!;
  const spine02 = rig.bones.get('Spine02')!;
  const spine01 = rig.bones.get('Spine01')!;
  const spine = rig.bones.get('Spine')!;
  const neck = rig.bones.get('neck')!;
  const head = rig.bones.get('Head')!;
  const lShoulder = rig.bones.get('LeftShoulder')!;
  const rShoulder = rig.bones.get('RightShoulder')!;
  const lUpLeg = rig.bones.get('LeftUpLeg')!;
  const lLeg = rig.bones.get('LeftLeg')!;
  const lFoot = rig.bones.get('LeftFoot')!;
  const lToe = rig.bones.get('LeftToeBase');
  const rUpLeg = rig.bones.get('RightUpLeg')!;
  const rLeg = rig.bones.get('RightLeg')!;
  const rFoot = rig.bones.get('RightFoot')!;
  const rToe = rig.bones.get('RightToeBase');
  const lArm = rig.bones.get('LeftArm')!;
  const lFore = rig.bones.get('LeftForeArm')!;
  const lHand = rig.bones.get('LeftHand')!;
  const rArm = rig.bones.get('RightArm')!;
  const rFore = rig.bones.get('RightForeArm')!;
  const rHand = rig.bones.get('RightHand')!;

  // 1. Place character root on stand anchor + hang rotation if grabbed by collar
  rig.root.position.copy(pose.rootPos);
  _euler.set(pose.hangPitch ?? 0, pose.facingYaw, pose.hangRoll ?? 0, 'YXZ');
  rig.root.quaternion.setFromEuler(_euler);
  rig.root.updateMatrixWorld(true);

  // Capture active Bass_Beats mocap pose before resetToBindPose when blending (0 < mocapBlend <= 1)
  const blendMocap = clamp(mocapBlend, 0, 1);
  const mx = hips.bone.position.x, my = hips.bone.position.y, mz = hips.bone.position.z;
  if (blendMocap > 0.001) {
    for (const cal of rig.bones.values()) {
      cal.mocapLocalQuat.copy(cal.bone.quaternion);
    }

  }

  if (blendMocap >= 0.999 && !pose.lockContacts) {

    rig.root.updateMatrixWorld(true);
    _charQuat.copy(rig.root.quaternion);
    _vCharRight.set(1, 0, 0).applyQuaternion(_charQuat);
    _vCharFwd.set(0, 0, 1).applyQuaternion(_charQuat);
    hips.bone.getWorldPosition(_coatHipsPos);
    applySubtleCoatFloat(
      rig,
      _coatHipsPos,
      _vCharRight,
      _vCharFwd,
      pose.facingYaw,
      pose.pelvisDip,
      pose.coatPocketOpenL ?? 0,
      dt
    );
    const lAnkleM = new THREE.Vector3();
    const rAnkleM = new THREE.Vector3();
    lFoot.bone.getWorldPosition(lAnkleM);
    rFoot.bone.getWorldPosition(rAnkleM);
    const lLiftM = Math.max(0, lAnkleM.y - rig.ankleHeightOffset - groundYLeft);
    const rLiftM = Math.max(0, rAnkleM.y - rig.ankleHeightOffset - groundYRight);
    rig.root.worldToLocal(_vA.set(lAnkleM.x, groundYLeft + 0.004, lAnkleM.z));
    rig.leftShadow.position.copy(_vA);
    (rig.leftShadow.material as THREE.MeshBasicMaterial).opacity = clamp(0.46 * (1 - lLiftM * 1.4), 0, 0.46);
    rig.root.worldToLocal(_vA.set(rAnkleM.x, groundYRight + 0.004, rAnkleM.z));
    rig.rightShadow.position.copy(_vA);
    (rig.rightShadow.material as THREE.MeshBasicMaterial).opacity = clamp(0.46 * (1 - rLiftM * 1.4), 0, 0.46);
    return;
  }

  resetToBindPose(rig);

  _charQuat.copy(rig.root.quaternion);
  _vCharRight.set(1, 0, 0).applyQuaternion(_charQuat);
  _vCharUp.set(0, 1, 0).applyQuaternion(_charQuat);
  _vCharFwd.set(0, 0, 1).applyQuaternion(_charQuat);

  // 2. Drive Hips position via parent worldToLocal
  const effectiveDip =
    pose.pelvisDip < -0.18
      ? clamp(pose.pelvisDip, -0.44, 0.14)
      : clamp(pose.pelvisDip, -0.14, 0.12);
  const desiredHipsWorld = _vA
    .set(
      rig.hipsBindOffset.x + pose.pelvisSwayX,
      rig.hipsBindOffset.y + effectiveDip,
      rig.hipsBindOffset.z + pose.pelvisShiftZ
    )
    .applyQuaternion(_charQuat)
    .add(pose.rootPos);
  if (hips.bone.parent) {
    hips.bone.parent.updateWorldMatrix(true, false);
    hips.bone.position.copy(hips.bone.parent.worldToLocal(desiredHipsWorld));
  } else {
    hips.bone.position.copy(desiredHipsWorld);
  }
  hips.bone.updateWorldMatrix(false, false);

  // 3. Clamp anatomical spine & smoothed head gaze angles, then distribute across Hips -> Spine02 -> Spine01 -> Spine
  const pPitch = clamp(pose.pelvisPitch, -0.22, 0.24);
  const pYaw = clamp(pose.pelvisYaw ?? 0, -0.22, 0.22);
  const pRoll = clamp(pose.pelvisRoll, -0.16, 0.16);
  const tPitch = clamp(pose.torsoPitch, -0.20, 0.28);
  const tYaw = clamp(pose.torsoYaw, -0.36, 0.36);
  const tRoll = clamp(pose.torsoRoll, -0.18, 0.18);

  _vHeadApprox.set(pose.rootPos.x, pose.rootPos.y + 1.52 + effectiveDip, pose.rootPos.z);
  let rawYaw = tYaw * 0.35;
  let rawPitch = -pose.headNodOffset;
  if (pose.lookTarget) {
    _relLook.copy(pose.lookTarget).sub(_vHeadApprox);
    if (_relLook.lengthSq() > 1e-4) {
      const lx = _relLook.dot(_vCharRight);
      const ly = _relLook.dot(_vCharUp);
      const lz = Math.max(0.25, _relLook.dot(_vCharFwd));
      rawYaw = Math.atan2(lx, lz);
      rawPitch = -Math.atan2(ly, Math.hypot(lx, lz)) - pose.headNodOffset;
    }
  }
  const targetHeadYaw = clamp(rawYaw, tYaw - 0.56, tYaw + 0.56);
  const targetHeadPitch = clamp(rawPitch, -0.34, 0.34);
  const targetHeadRoll = clamp(pose.headTiltRoll, -0.20, 0.20);

  const hYaw = rig.springs.headYaw.step(targetHeadYaw, dt, 4.8, 0.88);
  const hPitch = rig.springs.headPitch.step(targetHeadPitch, dt, 4.8, 0.88);
  const hRoll = rig.springs.headRoll.step(targetHeadRoll, dt, 4.8, 0.88);

  applyBindRelativeRotation(hips, _charQuat, pPitch, pYaw + tYaw * 0.12, pRoll);
  applyBindRelativeRotation(
    spine02,
    _charQuat,
    pPitch + tPitch * 0.32,
    lerp(pYaw, tYaw, 0.42),
    pRoll * 0.65 + tRoll * 0.35
  );
  applyBindRelativeRotation(
    spine01,
    _charQuat,
    pPitch + tPitch * 0.66,
    lerp(pYaw, tYaw, 0.74),
    pRoll * 0.30 + tRoll * 0.70
  );
  const spPitch = pPitch + tPitch;
  const spYaw = tYaw + hYaw * 0.10;
  const spRoll = tRoll;
  applyBindRelativeRotation(spine, _charQuat, spPitch, spYaw, spRoll);

  // Natural clavicles: subtle auto-lift when hands reach overhead
  const lHandRelY = pose.leftHandPos.y - desiredHipsWorld.y;
  const rHandRelY = pose.rightHandPos.y - desiredHipsWorld.y;
  const autoShL = clamp((lHandRelY - 0.34) * 0.32, 0, 0.16);
  const autoShR = clamp((rHandRelY - 0.34) * 0.32, 0, 0.16);
  const shL = clamp((pose.leftShoulderLift ?? 0) * 0.42 + autoShL, -0.12, 0.24);
  const shR = clamp((pose.rightShoulderLift ?? 0) * 0.42 + autoShR, -0.12, 0.24);
  applyBindRelativeRotation(lShoulder, _charQuat, spPitch, spYaw, spRoll + shL);
  applyBindRelativeRotation(rShoulder, _charQuat, spPitch, spYaw, spRoll - shR);

  // 4. Anatomical cervical sharing
  applyBindRelativeRotation(
    neck,
    _charQuat,
    lerp(spPitch, hPitch, 0.48),
    lerp(spYaw, hYaw, 0.46),
    lerp(spRoll, hRoll, 0.45)
  );
  applyBindRelativeRotation(
    head,
    _charQuat,
    spPitch * 0.15 + hPitch,
    hYaw,
    spRoll * 0.15 + hRoll
  );

  // 5. Biomechanical Legs Two-Bone IK with heel/ball roll pivot compensation & toe bend
  hips.bone.updateWorldMatrix(true, false);
  const hipWorldPos = new THREE.Vector3();
  hips.bone.getWorldPosition(hipWorldPos);
  lUpLeg.bone.updateWorldMatrix(true, false);
  rUpLeg.bone.updateWorldMatrix(true, false);
  lUpLeg.bone.getWorldPosition(_lHipSocket);
  rUpLeg.bone.getWorldPosition(_rHipSocket);

  if (pose.leftKneePoleLocal) {
    _kneePoleL.copy(pose.leftKneePoleLocal).applyQuaternion(_charQuat).add(hipWorldPos);
  } else {
    _kneePoleL
      .copy(_lHipSocket)
      .addScaledVector(_vCharFwd, 0.90)
      .addScaledVector(_vCharRight, 0.032 + Math.sin(pose.leftFootYaw) * 0.20)
      .addScaledVector(_vCharUp, -0.22);
  }
  if (pose.rightKneePoleLocal) {
    _kneePoleR.copy(pose.rightKneePoleLocal).applyQuaternion(_charQuat).add(hipWorldPos);
  } else {
    _kneePoleR
      .copy(_rHipSocket)
      .addScaledVector(_vCharFwd, 0.90)
      .addScaledVector(_vCharRight, -(0.032 - Math.sin(pose.rightFootYaw) * 0.20))
      .addScaledVector(_vCharUp, -0.22);
  }

  const lFootPitch = clamp(pose.leftFootPitch, -0.50, 0.42);
  const rFootPitch = clamp(pose.rightFootPitch, -0.50, 0.42);
  const lLift = Math.max(0, pose.leftFootPos.y - groundYLeft);
  const rLift = Math.max(0, pose.rightFootPos.y - groundYRight);

  // Compensate ankle joint height when rolling over ball of foot (pitch < 0) or heel (pitch > 0)
  // so shoes never sink below groundY during heel-strike or toe push-off
  const lRollLift =
    lFootPitch < 0
      ? 0.095 * Math.sin(-lFootPitch) * clamp(1 - lLift * 14, 0, 1)
      : 0.044 * Math.sin(lFootPitch) * clamp(1 - lLift * 14, 0, 1);
  const rRollLift =
    rFootPitch < 0
      ? 0.095 * Math.sin(-rFootPitch) * clamp(1 - rLift * 14, 0, 1)
      : 0.044 * Math.sin(rFootPitch) * clamp(1 - rLift * 14, 0, 1);

  _lAnkleGoal
    .copy(pose.leftFootPos)
    .addScaledVector(_vCharUp, rig.ankleHeightOffset + lRollLift);
  _rAnkleGoal
    .copy(pose.rightFootPos)
    .addScaledVector(_vCharUp, rig.ankleHeightOffset + rRollLift);

  // Soft 0.988 maxReachRatio preserves natural standing/walking knee micro-flex (zero 180° knee pop!)
  solveTwoBoneIK(lUpLeg, lLeg, _lAnkleGoal, _kneePoleL, 1, undefined, 0.988);
  solveTwoBoneIK(rUpLeg, rLeg, _rAnkleGoal, _kneePoleR, 1, undefined, 0.988);

  // Orient feet & toes: when pushing off on the ground (footPitch < 0), heel rises while ToeBase stays flat!
  applyBindRelativeRotation(lFoot, _charQuat, -lFootPitch, pose.leftFootYaw, 0);
  applyBindRelativeRotation(rFoot, _charQuat, -rFootPitch, pose.rightFootYaw, 0);
  if (lToe) {
    const lGrounded = clamp(1 - lLift * 16, 0, 1);
    const lToeWorldPitch = lFootPitch < 0 ? lerp(-lFootPitch * 0.85, 0, lGrounded) : -lFootPitch * 0.85;
    applyBindRelativeRotation(lToe, _charQuat, lToeWorldPitch, pose.leftFootYaw, 0);
  }
  if (rToe) {
    const rGrounded = clamp(1 - rLift * 16, 0, 1);
    const rToeWorldPitch = rFootPitch < 0 ? lerp(-rFootPitch * 0.85, 0, rGrounded) : -rFootPitch * 0.85;
    applyBindRelativeRotation(rToe, _charQuat, rToeWorldPitch, pose.rightFootYaw, 0);
  }

  // 6. Arms Two-Bone IK with dynamic outward elbow steering + full-arm capsule anti-clipping
  const lRelHand = _vB.copy(pose.leftHandPos).sub(hipWorldPos);
  const lFwdReach = clamp((lRelHand.dot(_vCharFwd) - 0.08) / 0.20, 0, 1);
  if (pose.leftElbowPoleLocal) {
    _elbowPoleL.copy(pose.leftElbowPoleLocal).applyQuaternion(_charQuat).add(hipWorldPos);
  } else {
    // Swing elbow naturally outward only when hand reaches in front of chest/head; keep slim hang at sides
    _elbowPoleL
      .copy(hipWorldPos)
      .addScaledVector(_vCharFwd, lerp(-0.68, -0.18, lFwdReach))
      .addScaledVector(_vCharRight, lerp(0.28, 0.62, lFwdReach))
      .addScaledVector(_vCharUp, lerp(0.04, 0.14, lFwdReach));
  }

  const rRelHand = _vC.copy(pose.rightHandPos).sub(hipWorldPos);
  const rFwdReach = clamp((rRelHand.dot(_vCharFwd) - 0.08) / 0.20, 0, 1);
  if (pose.rightElbowPoleLocal) {
    _elbowPoleR.copy(pose.rightElbowPoleLocal).applyQuaternion(_charQuat).add(hipWorldPos);
  } else {
    _elbowPoleR
      .copy(hipWorldPos)
      .addScaledVector(_vCharFwd, lerp(-0.68, -0.18, rFwdReach))
      .addScaledVector(_vCharRight, -lerp(0.28, 0.62, rFwdReach))
      .addScaledVector(_vCharUp, lerp(0.04, 0.14, rFwdReach));
  }

  pushPointOutsideBodyEnvelope(
    pose.leftHandPos,
    hipWorldPos,
    _vCharRight,
    _vCharUp,
    _vCharFwd,
    1,
    0.026,
    _clampedHandL
  );
  pushPointOutsideBodyEnvelope(
    pose.rightHandPos,
    hipWorldPos,
    _vCharRight,
    _vCharUp,
    _vCharFwd,
    -1,
    0.026,
    _clampedHandR
  );

  solveTwoBoneIK(
    lArm,
    lFore,
    _clampedHandL,
    _elbowPoleL,
    1,
    (shW, elbW, wrW) => {
      enforceArmChainClearance(shW, elbW, wrW, hipWorldPos, _vCharRight, _vCharUp, _vCharFwd, 1);
    },
    0.992
  );
  solveTwoBoneIK(
    rArm,
    rFore,
    _clampedHandR,
    _elbowPoleR,
    1,
    (shW, elbW, wrW) => {
      enforceArmChainClearance(shW, elbW, wrW, hipWorldPos, _vCharRight, _vCharUp, _vCharFwd, -1);
    },
    0.992
  );

  // Aim wrists smoothly along forearm direction or explicit hand direction
  lFore.bone.updateWorldMatrix(true, false);
  const lForePos = new THREE.Vector3();
  lFore.bone.getWorldPosition(lForePos);
  const lWristPos = new THREE.Vector3();
  lHand.bone.getWorldPosition(lWristPos);
  if (pose.leftHandDir) {
    _handDir.copy(pose.leftHandDir).normalize();
  } else {
    _handDir.copy(lWristPos).sub(lForePos);
    if (_handDir.lengthSq() < 1e-6) _handDir.copy(_vCharFwd);
    else _handDir.normalize();
    // Subtle natural palmar/downward gravity hang so wrists are never board-flat
    _handDir.addScaledVector(_vCharUp, -0.18).addScaledVector(_vCharRight, -0.12).normalize();
  }
  aimBoneWorld(lHand, _handDir, _vCharUp);

  rFore.bone.updateWorldMatrix(true, false);
  const rForePos = new THREE.Vector3();
  rFore.bone.getWorldPosition(rForePos);
  const rWristPos = new THREE.Vector3();
  rHand.bone.getWorldPosition(rWristPos);
  if (pose.rightHandDir) {
    _handDir.copy(pose.rightHandDir).normalize();
  } else {
    _handDir.copy(rWristPos).sub(rForePos);
    if (_handDir.lengthSq() < 1e-6) _handDir.copy(_vCharFwd);
    else _handDir.normalize();
    _handDir.addScaledVector(_vCharUp, -0.18).addScaledVector(_vCharRight, 0.12).normalize();
  }
  aimBoneWorld(rHand, _handDir, _vCharUp);

  // Smoothly slerp procedural IK <-> Bass_Beats mocap during transitions so legs never snap!
  if (blendMocap > 0.001) {
    for (const [bName, cal] of rig.bones.entries()) {
      if (bName === 'CoatFrontL' || bName === 'CoatFrontR' || bName === 'CoatBack') continue;
      cal.bone.quaternion.slerp(cal.mocapLocalQuat, blendMocap);
    }
    hips.bone.position.x = lerp(hips.bone.position.x, mx, blendMocap);
    hips.bone.position.y = lerp(hips.bone.position.y, my, blendMocap);
    hips.bone.position.z = lerp(hips.bone.position.z, mz, blendMocap);
  }

  // Re-pin the hands and feet after the motion layer on real rungs and ledges.
  if (pose.lockContacts && blendMocap > .001) {
    rig.root.updateMatrixWorld(true);
    solveTwoBoneIK(lUpLeg, lLeg, _lAnkleGoal, _kneePoleL, 1, undefined, .988);
    solveTwoBoneIK(rUpLeg, rLeg, _rAnkleGoal, _kneePoleR, 1, undefined, .988);
    solveTwoBoneIK(lArm, lFore, pose.leftHandPos, _elbowPoleL, 1, undefined, .992);
    solveTwoBoneIK(rArm, rFore, pose.rightHandPos, _elbowPoleR, 1, undefined, .992);
  }
  // 6b. Spring-driven jacket hem float + active left coat lapel pocket opening
  applySubtleCoatFloat(
    rig,
    hipWorldPos,
    _vCharRight,
    _vCharFwd,
    pose.facingYaw,
    effectiveDip,
    pose.coatPocketOpenL ?? 0,
    dt
  );

  // 7. Update grounded radial contact shadows beneath both feet
  rig.root.updateMatrixWorld(true);
  const lAnkleWorld = new THREE.Vector3();
  const rAnkleWorld = new THREE.Vector3();
  lFoot.bone.getWorldPosition(lAnkleWorld);
  rFoot.bone.getWorldPosition(rAnkleWorld);

  rig.root.worldToLocal(_vA.set(lAnkleWorld.x, groundYLeft + 0.004, lAnkleWorld.z + 0.03));
  rig.leftShadow.position.copy(_vA);
  const lScale = clamp(1.0 + lLift * 0.85, 0.8, 1.5);
  rig.leftShadow.scale.set(lScale, 1, lScale);
  (rig.leftShadow.material as THREE.MeshBasicMaterial).opacity = clamp(0.46 * (1 - lLift * 1.4), 0, 0.46);

  rig.root.worldToLocal(_vA.set(rAnkleWorld.x, groundYRight + 0.004, rAnkleWorld.z + 0.03));
  rig.rightShadow.position.copy(_vA);
  const rScale = clamp(1.0 + rLift * 0.85, 0.8, 1.5);
  rig.rightShadow.scale.set(rScale, 1, rScale);
  (rig.rightShadow.material as THREE.MeshBasicMaterial).opacity = clamp(0.46 * (1 - rLift * 1.4), 0, 0.46);
}
