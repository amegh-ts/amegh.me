/* props more than one festival uses, and the places they are tied to */
import * as THREE from 'three';
import {NARROW} from '@/engine/lib/props';
import {v} from './shapes';
import {CONTACT, COVER, roofOf} from './spots';
import type {Stage} from './stage';

/** where the stall stands on the home roof, in the stop's own frame */
export const STALL_AT: [number, number, number] = NARROW ? [-1.55, -0.5, 1.6] : [-2.3, -0.5, 1.9];

export const BAMBOO = 0xb08a4a,
  WOOD = 0x5a3324,
  BRASS = 0xf0b436;

/** turns and places a prop inside a frame */
export const inFrame = (frame: THREE.Matrix4, x: number, y: number, z: number, turn = 0, size = 1) =>
  frame
    .clone()
    .multiply(
      new THREE.Matrix4().compose(
        v(x, y, z),
        new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), turn),
        v(size, size, size),
      ),
    );

export const points = (frame: THREE.Matrix4, ...list: number[][]) =>
  list.map(([x, y, z]) => v(x, y, z).applyMatrix4(frame));

/** around the front of the water tower's rim */
export const tankRim = (stage: Stage, y: number, r: number, n = 8) => {
  const frame = stage.stopFrame(COVER);
  return Array.from({length: n + 1}, (_, i) => {
    const a = -2.1 + (i * 4.2) / n;
    return v(Math.sin(a) * r, y, Math.cos(a) * r).applyMatrix4(frame);
  });
};

/* the lines across the avenue live in street.ts */
export {STREET_LINES, streetLine} from './street';

/** the eave of the house at the contact stop, and the frame round its door, in the house's own frame */
export const EAVE = [-3.1, -1.55, 0, 1.55, 3.1].map(x => [x, 3.53, 2.19]);
export const DOOR = [
  [0.02, 0.35, 1.78],
  [0.02, 2.98, 1.78],
  [1.88, 2.98, 1.78],
  [1.88, 0.35, 1.78],
];

/** the low wall round the home roof on the avenue side, just outside it */
export function homeWall(stage: Stage) {
  const r = roofOf(stage, CONTACT),
    x = r.street - r.side * 0.45;
  return Array.from({length: 6}, (_, i) => v(x, r.wall - 0.02, r.off + 0.3 + i * 2.6));
}
