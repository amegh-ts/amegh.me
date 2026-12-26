/* Places two festivals on the same days must not share (y from the feet at the first stop, r from the tank's axis).
 * Tank rim: y 0, r 1.42 Thrikkarthika lamps; -0.1 Vishu and Onam; -0.16, r 1.66 national bunting; -0.2, r 1.62
 * Christmas bulbs; -0.45 Eid and Bakrid; -0.7, r 1.64 New Year bulbs; Christmas star on a cane at front left.
 * Home roof: star on the eave (Christmas); lamps on sill and step (Deepavali, Thrikkarthika); sweets on a stool left
 * of the door (Deepavali); flag mast behind the house; the stall keeps its own place. */
/* lines across the avenue, from wall to wall, lowest in the middle. They hang about two floors up, far below the
 * first stop's roof and below every flight, and both ends are on the faces of buildings */
import {AVE} from '@/engine/city/layout';
import {v} from './shapes';

/** [z, height] */
export const STREET_LINES = [
  [-52, 13.5],
  [-78, 12.5],
  [-130, 13.5],
];

/** the lines somebody hung something on: the stage fixes a hook to the wall at both ends */
export const hungLines = new Map<string, [number, number]>();

export const streetLine = ([z, y]: number[], i: number) => {
  hungLines.set(`${z},${y}`, [z, y]);
  return [v(-AVE, y + 1.5, z), v(i % 2 ? -2.5 : 2.5, y - 1.4, z), v(AVE, y + 0.5, z)];
};
