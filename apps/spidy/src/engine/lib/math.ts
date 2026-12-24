import * as THREE from 'three';

export type Vec3 = [number, number, number];

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const rad = (degrees: number) => (degrees * Math.PI) / 180;
export const deg = (radians: number) => (radians * 180) / Math.PI;
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** eases from 0 at `a` to 1 at `b` */
export const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** the short way round between two angles, in radians */
export const lerpAngle = (a: number, b: number, t: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
export const UP = Object.freeze(V(0, 1, 0)) as THREE.Vector3;
