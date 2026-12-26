/* where the shoulders and hip joints of a pose are, by the same chain as `skeleton.ts`: for checking that a hand or
   foot put on the floor can really get there */
import * as THREE from 'three';
import type {Vec3} from '@/engine/lib/math';
import type {Pose} from '../poses';

export const ARM = 0.64,
  LEG = 0.97;
const turn = ([x, y, z]: Vec3) =>
  new THREE.Quaternion().setFromEuler(
    new THREE.Euler(x * THREE.MathUtils.DEG2RAD, y * THREE.MathUtils.DEG2RAD, z * THREE.MathUtils.DEG2RAD, 'YXZ'),
  );

/** from shoulder to wanted wrist, and from hip joint to wanted ankle */
export function reaches(p: Pose) {
  const hips = new THREE.Vector3(...p.hips),
    hr = turn(p.hr),
    sr = hr.clone().multiply(turn(p.sp)),
    cr = sr.clone().multiply(turn(p.ch)),
    at = (base: THREE.Vector3, q: THREE.Quaternion, x: number, y: number) =>
      new THREE.Vector3(x, y, 0).applyQuaternion(q).add(base),
    chest = at(at(hips, hr, 0, 0.09), sr, 0, 0.17);
  const far = (from: THREE.Vector3, to: Vec3) => from.distanceTo(new THREE.Vector3(...to));
  return {
    lh: far(at(chest, cr, 0.215, 0.215), p.lh),
    rh: far(at(chest, cr, -0.215, 0.215), p.rh),
    lf: far(at(hips, hr, 0.105, -0.03), p.lf),
    rf: far(at(hips, hr, -0.105, -0.03), p.rf),
  };
}
