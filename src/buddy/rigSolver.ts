import * as THREE from 'three';
import { clamp, SpringVec3 } from './mathSprings';

export type BoneName =
  | 'Hips'
  | 'Spine02'
  | 'Spine01'
  | 'Spine'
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
  /** World-space IK goals */
  leftFootPos: THREE.Vector3;
  rightFootPos: THREE.Vector3;
  leftFootYaw: number;
  rightFootYaw: number;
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
 * Calibrates the Meshy 28-bone skeleton in pure T-pose, normalizes character height to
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
  const ankleHeightOffset = clamp(lFootTmp.y > 0.04 ? lFootTmp.y : 0.11, 0.06, 0.16);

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
    const childBone = childName ? boneByName.get(childName) : b.children[0] as THREE.Bone | undefined;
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

    // Match each bone's calibration pole vector to the exact runtime pole passed to aimBoneWorld()
    const refWorldPole = new THREE.Vector3(0, 0, 1);
    if (
      b.name === 'LeftArm' ||
      b.name === 'LeftForeArm' ||
      b.name === 'RightArm' ||
      b.name === 'RightForeArm'
    ) {
      // Runtime elbow IK pole points posterior (-Z)
      refWorldPole.set(0, 0, -1);
    } else if (
      b.name === 'LeftFoot' ||
      b.name === 'RightFoot' ||
      b.name === 'LeftToeBase' ||
      b.name === 'RightToeBase' ||
      b.name === 'LeftHand' ||
      b.name === 'RightHand'
    ) {
      // Runtime ankle/wrist orientation aligns dorsal surface with +Y
      refWorldPole.set(0, 1, 0);
    }

    const localPole = refWorldPole
      .clone()
      .applyQuaternion(bindWorldQuat.clone().invert());
    localPole.addScaledVector(localDir, -localPole.dot(localDir));
    if (localPole.lengthSq() < 1e-4) {
      const worldFallback = Math.abs(refWorldPole.z) > 0.5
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
      localDir,
      localPole,
      length,
    });
  }

  const hipsCal = bones.get('Hips')!;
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

  // Optional Bass_Beats AnimationMixer (stripped of position tracks if needed when overlaid)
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
    leftShadow,
    rightShadow,
    mixer,
    bassBeatsAction,
    themeUniforms,
    springs: {
      leftFoot: new SpringVec3(leftFoot.bindWorldPos.x, 0, leftFoot.bindWorldPos.z),
      rightFoot: new SpringVec3(rightFoot.bindWorldPos.x, 0, rightFoot.bindWorldPos.z),
      leftHand: new SpringVec3(leftHand.bindWorldPos.x, leftHand.bindWorldPos.y, leftHand.bindWorldPos.z),
      rightHand: new SpringVec3(rightHand.bindWorldPos.x, rightHand.bindWorldPos.y, rightHand.bindWorldPos.z),
      lookAt: new SpringVec3(0, 1.55, 2.0),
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

  // Build orthonormal world basis (X=dir, Y=poleOrtho, Z=cross)
  const pole = _vB.copy(worldPole).addScaledVector(dir, -dir.dot(worldPole));
  if (pole.lengthSq() < 1e-6) {
    pole.set(0, 0, 1).addScaledVector(dir, -dir.z);
    if (pole.lengthSq() < 1e-6) pole.set(1, 0, 0);
  }
  pole.normalize();
  const binormW = _vC.crossVectors(dir, pole).normalize();
  _mRot.makeBasis(dir, pole, binormW);

  // Build orthonormal bone-local basis (X=localDir, Y=localPole, Z=cross)
  const localCross = _vD.crossVectors(calib.localDir, calib.localPole).normalize();
  _mBind.makeBasis(calib.localDir, calib.localPole, localCross);
  _mBind.transpose(); // inverse of orthonormal matrix
  _mRot.multiply(_mBind);

  // targetWorldQuat = quaternion that maps local frame -> desired world frame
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
 * Analytical 2-bone IK in world space (hips -> knee -> ankle, shoulder -> elbow -> wrist).
 * Immune to rolled FBX bind axes because each bone aims cleanly at the solved joint position.
 */
export function solveTwoBoneIK(
  upper: BoneCalib,
  lower: BoneCalib,
  targetWorldPos: THREE.Vector3,
  poleWorldPos: THREE.Vector3,
  bendInwardSign = 1
): void {
  upper.bone.updateWorldMatrix(true, false);
  const rootPos = new THREE.Vector3();
  upper.bone.getWorldPosition(rootPos);

  const l1 = upper.length;
  const l2 = lower.length;
  const minDist = Math.abs(l1 - l2) + 0.015;
  const maxDist = (l1 + l2) * 0.992;

  const toTarget = targetWorldPos.clone().sub(rootPos);
  let dist = toTarget.length();
  if (dist < 1e-5) {
    toTarget.set(0, -1, 0);
    dist = minDist;
  }
  const dirToTarget = toTarget.clone().divideScalar(dist);
  dist = clamp(dist, minDist, maxDist);

  // Law of cosines for interior bend angle at upper root
  const cosAngle = clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1);
  const sinAngle = Math.sqrt(Math.max(0, 1 - cosAngle * cosAngle));

  // Plane defined by root->target and pole vector
  const toPole = poleWorldPos.clone().sub(rootPos);
  toPole.addScaledVector(dirToTarget, -toPole.dot(dirToTarget));
  if (toPole.lengthSq() < 1e-6) {
    toPole.set(0, 0, 1).addScaledVector(dirToTarget, -dirToTarget.z);
    if (toPole.lengthSq() < 1e-6) toPole.set(1, 0, 0);
  }
  toPole.normalize();

  const jointPos = rootPos
    .clone()
    .addScaledVector(dirToTarget, cosAngle * l1)
    .addScaledVector(toPole, bendInwardSign * sinAngle * l1);

  const upperDir = jointPos.clone().sub(rootPos).normalize();
  const clampedTarget = rootPos.clone().addScaledVector(dirToTarget, dist);
  const lowerDir = clampedTarget.clone().sub(jointPos).normalize();

  aimBoneWorld(upper, upperDir, toPole);
  aimBoneWorld(lower, lowerDir, toPole);
}

/** Reset end-effector world springs to standing offsets around a teleported rootPos. */
export function resetSpringsToPose(rig: JeromeRig, rootPos: THREE.Vector3): void {
  rig.springs.leftFoot.reset(_vA.set(rootPos.x + 0.14, rootPos.y, rootPos.z + 0.03));
  rig.springs.rightFoot.reset(_vA.set(rootPos.x - 0.14, rootPos.y, rootPos.z - 0.02));
  rig.springs.leftHand.reset(_vA.set(rootPos.x + 0.22, rootPos.y + 0.84, rootPos.z + 0.05));
  rig.springs.rightHand.reset(_vA.set(rootPos.x - 0.22, rootPos.y + 0.84, rootPos.z + 0.05));
  rig.springs.lookAt.reset(_vA.set(rootPos.x, rootPos.y + 1.55, rootPos.z + 2.0));
}

/** Reset all bones to calibrated T-pose bind state before layering world-space IK. */
export function resetToBindPose(rig: JeromeRig): void {
  for (const cal of rig.bones.values()) {
    cal.bone.position.copy(cal.bindLocalPos);
    cal.bone.quaternion.copy(cal.bindLocalQuat);
  }
}

const _pelvisPos = new THREE.Vector3();
const _charQuat = new THREE.Quaternion();
const _kneePoleL = new THREE.Vector3();
const _kneePoleR = new THREE.Vector3();
const _elbowPoleL = new THREE.Vector3();
const _elbowPoleR = new THREE.Vector3();
const _footDirL = new THREE.Vector3();
const _footDirR = new THREE.Vector3();
const _handDir = new THREE.Vector3();

/**
 * Solves complete body posture in character/world space from high-level behavioral PoseTargets.
 */
export function applyFullBodyPose(
  rig: JeromeRig,
  pose: PoseTargets,
  groundYLeft: number,
  groundYRight: number,
  mocapBlend = 0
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
  const rUpLeg = rig.bones.get('RightUpLeg')!;
  const rLeg = rig.bones.get('RightLeg')!;
  const rFoot = rig.bones.get('RightFoot')!;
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

  if (mocapBlend > 0.5) {
    // Bass_Beats mocap clip drives bone orientations via AnimationMixer; pin horizontal hips on perch
    hips.bone.position.x = hips.bindLocalPos.x;
    hips.bone.position.z = hips.bindLocalPos.z;
    rig.root.updateMatrixWorld(true);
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

  if (mocapBlend <= 0.99) {
    resetToBindPose(rig);
  }

  _charQuat.copy(rig.root.quaternion);
  _vCharRight.set(1, 0, 0).applyQuaternion(_charQuat);
  _vCharUp.set(0, 1, 0).applyQuaternion(_charQuat);
  _vCharFwd.set(0, 0, 1).applyQuaternion(_charQuat);

  // 2. Drive Hips position via parent worldToLocal (immune to Armature scale/rotations)
  const desiredHipsWorld = _vA
    .set(
      rig.hipsBindOffset.x + pose.pelvisSwayX,
      rig.hipsBindOffset.y + pose.pelvisDip,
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

  // Orient Hips cleanly relative to root world frame
  _euler.set(pose.pelvisPitch, 0, pose.pelvisRoll, 'YXZ');
  _qB.setFromEuler(_euler).premultiply(_charQuat);
  // Blend hips aim with upward spine direction while preserving bind twist
  _vA.set(0, 1, 0).applyQuaternion(_qB);
  _vB.set(0, 0, 1).applyQuaternion(_qB);
  aimBoneWorld(hips, _vA, _vB);

  // 3. Distribute torso bend upward through inverted hierarchy: Spine02 -> Spine01 -> Spine
  const segs = [spine02, spine01, spine] as const;
  const weights = [0.34, 0.36, 0.30];
  for (let i = 0; i < segs.length; i++) {
    const w = (i + 1) * 0.34;
    const tPitch = pose.pelvisPitch + pose.torsoPitch * (weights[0] + (i >= 1 ? weights[1] : 0) + (i >= 2 ? weights[2] : 0));
    const tYaw = pose.torsoYaw * w;
    const tRoll = pose.pelvisRoll * 0.4 + pose.torsoRoll * w;
    _euler.set(tPitch, tYaw, tRoll, 'YXZ');
    _qB.setFromEuler(_euler).premultiply(_charQuat);
    _vA.set(0, 1, 0).applyQuaternion(_qB);
    _vB.set(0, 0, 1).applyQuaternion(_qB);
    aimBoneWorld(segs[i], _vA, _vB);
  }

  // Shoulder shrugs / posture lift
  if (pose.leftShoulderLift) {
    const sh = clamp(pose.leftShoulderLift, -0.4, 0.55);
    _vA.copy(_vCharRight).addScaledVector(_vCharUp, sh).normalize();
    aimBoneWorld(lShoulder, _vA, _vCharFwd);
  }
  if (pose.rightShoulderLift) {
    const sh = clamp(pose.rightShoulderLift, -0.4, 0.55);
    _vA.copy(_vCharRight).negate().addScaledVector(_vCharUp, sh).normalize();
    aimBoneWorld(rShoulder, _vA, _vCharFwd);
  }

  // 4. Neck & Head look-at
  head.bone.updateWorldMatrix(true, false);
  head.bone.getWorldPosition(_pelvisPos);
  let desiredLookDir = _vCharFwd.clone();
  if (pose.lookTarget) {
    const toTarget = pose.lookTarget.clone().sub(_pelvisPos);
    if (toTarget.lengthSq() > 1e-4) {
      desiredLookDir = toTarget.normalize();
    }
  }
  // Constrain head yaw/pitch within comfortable human anatomical range
  const fwdDot = clamp(desiredLookDir.dot(_vCharFwd), 0.2, 1);
  const rightDot = clamp(desiredLookDir.dot(_vCharRight), -0.68, 0.68);
  const upDot = clamp(desiredLookDir.dot(_vCharUp) + pose.headNodOffset, -0.52, 0.55);

  const clampedHeadFwd = _vCharFwd
    .clone()
    .multiplyScalar(fwdDot)
    .addScaledVector(_vCharRight, rightDot)
    .addScaledVector(_vCharUp, upDot)
    .normalize();

  const headUp = _vCharUp
    .clone()
    .addScaledVector(_vCharRight, clamp(pose.headTiltRoll, -0.5, 0.5))
    .normalize();
  const neckDir = _vCharUp
    .clone()
    .addScaledVector(clampedHeadFwd, 0.25)
    .normalize();
  aimBoneWorld(neck, neckDir, clampedHeadFwd);
  aimBoneWorld(head, headUp, clampedHeadFwd);

  // 5. Legs Two-Bone IK (knees always point naturally forward + slightly outward)
  hips.bone.updateWorldMatrix(true, false);
  const hipWorldPos = new THREE.Vector3();
  hips.bone.getWorldPosition(hipWorldPos);

  if (pose.leftKneePoleLocal) {
    _kneePoleL.copy(pose.leftKneePoleLocal).applyQuaternion(_charQuat).add(hipWorldPos);
  } else {
    _kneePoleL
      .copy(hipWorldPos)
      .addScaledVector(_vCharFwd, 0.8)
      .addScaledVector(_vCharRight, 0.22)
      .addScaledVector(_vCharUp, -0.32);
  }
  if (pose.rightKneePoleLocal) {
    _kneePoleR.copy(pose.rightKneePoleLocal).applyQuaternion(_charQuat).add(hipWorldPos);
  } else {
    _kneePoleR
      .copy(hipWorldPos)
      .addScaledVector(_vCharFwd, 0.8)
      .addScaledVector(_vCharRight, -0.22)
      .addScaledVector(_vCharUp, -0.32);
  }

  // Target ankle joints at sole position + ankleHeightOffset along character up
  const lAnkleGoal = pose.leftFootPos.clone().addScaledVector(_vCharUp, rig.ankleHeightOffset);
  const rAnkleGoal = pose.rightFootPos.clone().addScaledVector(_vCharUp, rig.ankleHeightOffset);
  solveTwoBoneIK(lUpLeg, lLeg, lAnkleGoal, _kneePoleL, 1);
  solveTwoBoneIK(rUpLeg, rLeg, rAnkleGoal, _kneePoleR, 1);

  // Foot sole orientation (points forward along character yaw + individual foot pitch/yaw)
  const cosL = Math.cos(pose.leftFootYaw);
  const sinL = Math.sin(pose.leftFootYaw);
  _footDirL
    .copy(_vCharFwd)
    .multiplyScalar(cosL)
    .addScaledVector(_vCharRight, sinL)
    .addScaledVector(_vCharUp, pose.leftFootPitch - 0.16)
    .normalize();
  aimBoneWorld(lFoot, _footDirL, _vCharUp);

  const cosR = Math.cos(pose.rightFootYaw);
  const sinR = Math.sin(pose.rightFootYaw);
  _footDirR
    .copy(_vCharFwd)
    .multiplyScalar(cosR)
    .addScaledVector(_vCharRight, sinR)
    .addScaledVector(_vCharUp, pose.rightFootPitch - 0.16)
    .normalize();
  aimBoneWorld(rFoot, _footDirR, _vCharUp);

  // 6. Arms Two-Bone IK (elbows naturally behind + slightly outside torso)
  if (pose.leftElbowPoleLocal) {
    _elbowPoleL.copy(pose.leftElbowPoleLocal).applyQuaternion(_charQuat).add(hipWorldPos);
  } else {
    _elbowPoleL
      .copy(hipWorldPos)
      .addScaledVector(_vCharFwd, -0.65)
      .addScaledVector(_vCharRight, 0.52)
      .addScaledVector(_vCharUp, 0.12);
  }
  if (pose.rightElbowPoleLocal) {
    _elbowPoleR.copy(pose.rightElbowPoleLocal).applyQuaternion(_charQuat).add(hipWorldPos);
  } else {
    _elbowPoleR
      .copy(hipWorldPos)
      .addScaledVector(_vCharFwd, -0.65)
      .addScaledVector(_vCharRight, -0.52)
      .addScaledVector(_vCharUp, 0.12);
  }

  solveTwoBoneIK(lArm, lFore, pose.leftHandPos, _elbowPoleL, 1);
  solveTwoBoneIK(rArm, rFore, pose.rightHandPos, _elbowPoleR, 1);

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
  }
  aimBoneWorld(rHand, _handDir, _vCharUp);

  // 7. Update grounded radial contact shadows beneath both feet
  rig.root.updateMatrixWorld(true);
  const lAnkleWorld = new THREE.Vector3();
  const rAnkleWorld = new THREE.Vector3();
  lFoot.bone.getWorldPosition(lAnkleWorld);
  rFoot.bone.getWorldPosition(rAnkleWorld);

  const lLift = Math.max(0, pose.leftFootPos.y - groundYLeft);
  const rLift = Math.max(0, pose.rightFootPos.y - groundYRight);

  rig.root.worldToLocal(_vA.set(lAnkleWorld.x, groundYLeft + 0.004, lAnkleWorld.z));
  rig.leftShadow.position.copy(_vA);
  const lScale = clamp(1.0 + lLift * 0.85, 0.8, 1.5);
  rig.leftShadow.scale.set(lScale, 1, lScale);
  (rig.leftShadow.material as THREE.MeshBasicMaterial).opacity = clamp(0.46 * (1 - lLift * 1.4), 0, 0.46);

  rig.root.worldToLocal(_vA.set(rAnkleWorld.x, groundYRight + 0.004, rAnkleWorld.z));
  rig.rightShadow.position.copy(_vA);
  const rScale = clamp(1.0 + rLift * 0.85, 0.8, 1.5);
  rig.rightShadow.scale.set(rScale, 1, rScale);
  (rig.rightShadow.material as THREE.MeshBasicMaterial).opacity = clamp(0.46 * (1 - rLift * 1.4), 0, 0.46);
}
