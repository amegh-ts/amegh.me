import type * as THREE from 'three';
import {clamp, smoothstep, type Vec3} from '@/engine/lib/math';

/** eases through points set at given seconds; holds the first before and the last after */
export function keys(points: [at: number, point: Vec3][]) {
  return (time: number, out: THREE.Vector3) => {
    let i = 0;
    while (i < points.length - 2 && time > points[i + 1][0]) i++;
    const [t0, a] = points[i],
      [t1, b] = points[Math.min(i + 1, points.length - 1)],
      k = t1 > t0 ? smoothstep(0, 1, clamp((time - t0) / (t1 - t0))) : 1;
    return out.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);
  };
}
