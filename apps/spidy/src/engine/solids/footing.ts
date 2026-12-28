/* what he stands on, for a stop that does not say: its ledge, or the solid right under his feet */
import type {Solid, StopPlace} from '@/engine/core/types';
import {box, type Shape} from './shapes';

export function footing({position: [x, y, z], stance, roof}: StopPlace, solids: readonly Solid[] = []): Shape[] {
  if (stance !== 'stand' && stance !== 'seat') return [];
  /* the roof's ledge block, its top at his feet */
  if (roof?.ledge) return [box(x, y - 0.25, z, 2.6, 0.5, 2.6, {seat: true})];
  return solids
    .filter(([a, b, w, d, , top]) => Math.abs(x - a!) < w! / 2 && Math.abs(z - b!) < d! / 2 && Math.abs(top! - y) < 0.1)
    .map(([a, b, w, d, bottom, top]) => box(a!, (bottom! + top!) / 2, b!, w!, top! - bottom!, d!, {seat: true}));
}
