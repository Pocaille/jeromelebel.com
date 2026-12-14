import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { JeromeRig } from './rigSolver';

export type Accessory = 'phone' | 'cup' | 'glow' | null;

// Model in meters, attach in bind space so the scan's wrist/head rolls do not
// rotate the accessories. The skin and all props share a single disposal pass.
export function wardrobe(r: JeromeRig) {
  const dark = new T.MeshStandardMaterial({ color: 0x172130, metalness: .48, roughness: .3 });
  const steel = new T.MeshStandardMaterial({ color: 0xd8e1e5, metalness: .65, roughness: .22 });
  const white = new T.MeshStandardMaterial({ color: 0xfff3d8, roughness: .6 });
  const glass = new T.MeshStandardMaterial({ color: 0x0c1830, metalness: .52, roughness: .16 });
  const screen = new T.MeshBasicMaterial({ color: 0x86ebf6 });
  function attach(bone: T.Object3D, x = 0, y = 0, z = 0) {
    const group = new T.Group();
    group.position.copy(bone.getWorldPosition(new T.Vector3())).add(new T.Vector3(x, y, z));
    bone.attach(group);
    return group;
  }
  function add(parent: T.Object3D, g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0) {
    const obj = new T.Mesh(g, m);
    obj.position.set(x, y, z); parent.add(obj); return obj;
  }
  const box = (x: number, y: number, z: number, r = .004) => new RoundedBoxGeometry(x, y, z, 2, r);
  const watch = attach(r.leftHandRef, -.012);
  add(watch, new T.CylinderGeometry(.039, .039, .032, 16), dark).rotation.z = Math.PI / 2;
  add(watch, new T.CylinderGeometry(.024, .024, .012, 20), steel, 0, .035);
  add(watch, new T.CylinderGeometry(.02, .02, .013, 20), glass, 0, .036);
  add(watch, box(.003, .002, .015), screen, 0, .044, .005);
  const phone = attach(r.rightPinchAnchor);
  add(phone, box(.084, .15, .014, .006), dark);
  add(phone, box(.074, .136, .003), screen, 0, 0, .008);
  add(phone, new T.SphereGeometry(.007, 10, 8), glass, .03, .056, -.007);
  const cup = attach(r.leftPinchAnchor);
  add(cup, new T.CylinderGeometry(.047, .034, .121, 18), white);
  add(cup, new T.CylinderGeometry(.049, .049, .014, 18), dark, 0, .065);
  add(cup, new T.CylinderGeometry(.045, .041, .05, 18), dark);
  const sticks = [r.leftPinchAnchor, r.rightPinchAnchor].map((anchor, i) => {
    const stick = attach(anchor);
    add(stick, new T.CylinderGeometry(.015, .016, .09, 12), dark);
    add(stick, new T.CapsuleGeometry(.014, .222, 4, 10), new T.MeshBasicMaterial({ color: i ? 0x69fdf8 : 0xff64c8 }), 0, .164);
    return stick;
  });
  const q = new T.Quaternion();
  return (item: Accessory, yaw: number) => {
    phone.visible = item === 'phone'; cup.visible = item === 'cup';
    for (const obj of [phone, cup, ...sticks]) {
      if (obj !== phone && obj !== cup) obj.visible = item === 'glow';
      if (!obj.visible) continue;
      obj.quaternion.copy(obj.parent!.getWorldQuaternion(q)).invert();
      obj.rotateY(yaw);
      if (obj === phone) obj.rotateX(-.35);
      if (obj === sticks[0] || obj === sticks[1]) obj.rotateZ(obj === sticks[0] ? -.32 : .32);
    }
  };
}
