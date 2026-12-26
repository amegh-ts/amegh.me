import type * as THREE from 'three';
import type {StopPlace} from '@/engine/core/types';
import {arrival, makeLeg, type Leg} from '@/engine/flight/leg';
import {SURVEYED} from './surveyed';
import {rad, V} from '@/engine/lib/math';

/* Big-city avenue: a grid of lots along z, tall on both sides, with room cut out for flights and cameras */
export const AVE = 14,
  BLOCK = 82,
  LOT = 14,
  Z0 = 90,
  NB = 13,
  GY = 0.5,
  INLET = [-320, -238],
  SHORE_X = -62;
const BANDS = [
  [14, 30],
  [30, 46],
  [60, 76],
  [76, 92],
  [106, 122],
  [122, 138],
];

/** an anchor out over the inlet, between the city's two shores */
export const overWater = (a: {x: number; z: number}) => a.x < 0 && a.z > INLET[0] && a.z < INLET[1];

/** one building plot */
export interface Lot {
  x: number;
  z: number;
  w: number;
  d: number;
  /** highest its roof may be */ cap: number;
  /** stands right at the avenue */ front: boolean;
  side: number;
  /** index of the stop on its roof, or -1 */ own: number;
  /** how far from the avenue, 0 is the front row */ b: number;
  /** height of the roof, and of the setbacks below it, once built */ h?: number;
  steps?: [number, number];
}

export function plan(places: StopPlace[], legs: Leg[], mobile: boolean) {
  /* points of every flight; roofs stay clear of them */
  const path: THREE.Vector3[] = [];
  for (const [n, {wall, web}] of legs.entries()) {
    const [a, b] = [places[n], places[n + 1]],
      l = makeLeg(a.position, b.position, n, wall, web, [arrival(a), arrival(b)], SURVEYED[n]);
    for (let i = 0; i <= 120; i++) {
      const p = V();
      if (l.at((l.T * i) / 120, p).near < 0.02) path.push(p);
    }
  }
  const lots: Lot[] = [];
  for (let k = 0; k < NB; k++)
    for (let j = 0; j < 5; j++)
      for (const side of [-1, 1])
        for (let b = 0; b < (side < 0 ? 2 : mobile ? 4 : 6); b++) {
          const z = Z0 - k * BLOCK - LOT / 2 - j * LOT,
            [x0, x1] = BANDS[b],
            x = (side * (x0 + x1)) / 2,
            w = x1 - x0;
          if (side < 0 && z < INLET[1] && z > INLET[0]) continue;
          let cap = 999,
            own = -1;
          places.forEach((s, i) => {
            const [sx, sy, sz] = s.position;
            if (s.roof && Math.abs(sx - x) < w / 2 && Math.abs(sz - z) < LOT / 2) {
              own = i;
              return;
            }
            const ux = Math.sin(rad(s.azimuth)),
              uz = Math.cos(rad(s.azimuth));
            for (const cx of [-w / 2, 0, w / 2])
              for (const cz of [-7, 0, 7]) {
                const dx = x + cx - sx,
                  dz = z + cz - sz,
                  t = dx * ux + dz * uz,
                  off = Math.abs(dx * uz - dz * ux);
                if (t > -5 && t < 30 && off < 9) cap = Math.min(cap, sy - 4.5);
                else if (t <= -5 && t > -34 && off < 5 - t * 0.34) cap = Math.min(cap, sy - 2.5 - (s.cutBehind ?? 0));
              }
          });
          for (const p of path)
            if (Math.abs(p.x - x) < w / 2 + 5 && p.z > z - LOT / 2 - 7 && p.z < z + LOT / 2 + 7)
              cap = Math.min(cap, p.y - 6.5);
          lots.push({x, z, w, d: LOT, cap: Math.max(3, cap), front: b === 0, side, own, b});
        }
  return lots;
}
