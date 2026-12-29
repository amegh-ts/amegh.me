/* what is set down with care: the one thing of each festival that is looked at closely, on the lid of the tank he
 * stands on and by the door at home */
import * as THREE from 'three';
import {NARROW} from '@/engine/lib/props';
import * as make from './models';
import {inFrame} from './props';
import {v} from './shapes';
import {CONTACT, COVER} from './spots';
import type {Stage, Zone} from './stage';

/** a place to lay things out: x to the right, z toward the one who looks. `lift` is the floor's height */
export interface Table {
  key: Zone;
  frame: THREE.Matrix4;
  /** nearer the eye, so worth more points */ near: boolean;
}

/** on the lid of the tank, in front of him and to his side, clear of his feet and of the hatch */
export const onTheLid = (stage: Stage, size = 0.62): Table => ({
  key: COVER,
  frame: inFrame(stage.stopFrame(COVER), NARROW ? -0.98 : -1.0, 0.012, NARROW ? 0.74 : 0.82, 0.25, size),
  near: true,
});

/** on the floor before the house, left of the door */
export const atTheDoor = (stage: Stage, x = -1.3, z = 2.75, size = 1): Table => ({
  key: CONTACT,
  frame: inFrame(stage.houseFrame(), NARROW ? x + 0.95 : x, 0.01, z, 0.12, size),
  near: true,
});

/** puts one thing on it, with the soft shadow under its foot */
export function lay(
  stage: Stage,
  {key, frame}: Table,
  geo: THREE.BufferGeometry,
  x = 0,
  y = 0,
  z = 0,
  turn = 0,
  foot = 0,
) {
  const at = inFrame(frame, x, y, z, turn);
  if (foot) stage.shadow(v(0, 0, 0).applyMatrix4(at), foot * at.getMaxScaleOnAxis());
  stage.fine(key, geo, at);
}

/** the brass lamp, its five wicks burning */
export function brassLamp(stage: Stage, table: Table, x: number, z: number, high = 1.5, y = 0) {
  const {geo, wicks} = make.nilavilakku(high, stage.mobile ? 16 : 30),
    at = inFrame(table.frame, x, y, z),
    k = at.getMaxScaleOnAxis();
  for (const w of wicks) stage.flame(w.clone().applyMatrix4(at), 1.15 * high * k * 0.66 + 0.25, false, true);
  lay(stage, table, geo, x, y, z, 0, y ? 0 : 0.42 * (high / 1.5));
}

/** the kani, laid out for the first look of the new year: the uruli with rice, the golden cucumber, coconut, mangoes,
 * bananas and a jackfruit, the mirror, new cloth, a palm-leaf book, coins, and konna over all of it */
export function kani(stage: Stage, table: Table) {
  const put = (g: THREE.BufferGeometry, x: number, y: number, z: number, turn = 0, foot = 0) =>
      lay(stage, table, g, x, y, z, turn, foot),
    fine = !stage.mobile;
  /* a low wooden seat under it */
  put(make.block(1.75, 0.09, 1.15, 0x5a3422, make.WOOD, 0.03), 0, 0.17, 0, 0, 1.0);
  for (const x of [-0.7, 0.7]) put(make.block(0.1, 0.13, 0.95, 0x4a2a1a, make.WOOD, 0.02), x, 0.065, 0);
  const top = 0.215;
  put(make.uruli(0.56, fine ? 40 : 22), -0.12, top, -0.06, 0.2);
  put(make.heap(0.48, 0.1, 0xfaf4e2, 0xd8b468, fine ? 170 : 50), -0.12, top + 0.13, -0.06);
  put(make.vellari(0.6), -0.1, top + 0.32, 0.17, 0.12);
  put(make.coconutHalf(0.16), -0.42, top + 0.2, 0.02, 0.4);
  put(make.coconutHalf(0.16), 0.2, top + 0.19, 0.2, 1.4);
  put(make.mango(0.105, 0.75), 0.25, top + 0.2, -0.08, 0.3);
  put(make.mango(0.1, 0.45), 0.12, top + 0.22, -0.16, 1.9);
  put(make.bananas(7, 0.34), -0.3, top + 0.2, -0.2, 0.3);
  put(make.mirror(0.92), -0.1, top + 0.16, -0.28, 0);
  put(make.jackfruit(0.2), 0.62, top, -0.3, 0, 0);
  put(make.folded(0.44, 0.3, 5), 0.6, top, 0.16, -0.2);
  put(make.palmBook(0.42), 0.6, top + 0.165, 0.14, -0.3);
  put(make.coins(fine ? 11 : 6), 0.28, top, 0.42, 0.3);
}
