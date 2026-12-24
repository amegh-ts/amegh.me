import * as THREE from 'three';
import type {Solid} from '@/engine/core/types';
import {V} from '@/engine/lib/math';

/** where a thread sticks, and which way that wall faces */
export interface End {
  point: THREE.Vector3;
  normal: THREE.Vector3;
}

/* nearest wall, roof or street along a ray; walls are [x, z, width, depth, bottom, top] */
export function trace(ray: THREE.Ray, boxes: Solid[], far = 170) {
  const {origin: o, direction: d} = ray,
    normal = V();
  let best = far;
  for (const [x, z, w, dp, y0, y1] of boxes) {
    const lo = [x - w / 2, y0, z - dp / 2],
      hi = [x + w / 2, y1, z + dp / 2];
    let near = 0,
      out = Infinity,
      axis = -1,
      sign = 0;
    for (let k = 0; k < 3; k++) {
      const ok = o.getComponent(k),
        dk = d.getComponent(k) || 1e-9;
      let a = (lo[k] - ok) / dk,
        b = (hi[k] - ok) / dk;
      if (a > b) [a, b] = [b, a];
      if (a > near) {
        near = a;
        axis = k;
        sign = dk > 0 ? -1 : 1;
      }
      out = Math.min(out, b);
    }
    if (axis >= 0 && near < out && near < best) {
      best = near;
      normal.set(0, 0, 0).setComponent(axis, sign);
    }
  }
  const street = d.y < 0 ? (0.5 - o.y) / d.y : Infinity;
  if (street < best) {
    best = street;
    normal.set(0, 1, 0);
  }
  return best < far ? {point: ray.at(best, V()), normal, distance: best} : null;
}
