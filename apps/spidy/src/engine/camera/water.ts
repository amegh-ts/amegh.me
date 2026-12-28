/* over open water nothing rises into the picture beside a web, so for that one swing the camera steps back far enough to
   take in what the web hangs from */
import type * as THREE from 'three';
import {overWater} from '@/engine/city/layout';
import type {Leg} from '@/engine/flight/leg';
import {rad, smoothstep as ss} from '@/engine/lib/math';

/** flight seconds it takes to step back before the web is shot, and to come in again after it is let go */
const EASE = 0.65,
  /** share of half the picture, up and down, that he and the anchor may take: the menu and the captions have the rest */
  FILL = 0.7,
  /** of him, added above the anchor and below his middle */
  SPARE = 2;

/** widens the shot of `leg` at `tau`: `look` moves half way to the anchor. Returns how much of that is on, 0 to 1, and
    how far back the camera has to be for it, seeing `fov` degrees from top to bottom */
export function overInlet(leg: Leg, tau: number, center: THREE.Vector3, fov: number, look: THREE.Vector3) {
  for (const n of [0, 1]) {
    const a = leg.anchors[n];
    if ((leg.wall && n === 0) || !overWater(a)) continue;
    const from = leg.ends[n * 2],
      to = leg.ends[n * 2 + 1],
      w = ss(from - EASE, from, tau) * (1 - ss(to, to + EASE, tau));
    if (!w) continue;
    const tall = (Math.abs(a.y - center.y) + SPARE * 2) / 2,
      /* the nearer of the two is closer to the lens than what it looks at */
      near = Math.abs((a.x - center.x) * leg.F.x + (a.z - center.z) * leg.F.z) / 2;
    look.x += ((a.x + center.x) / 2 - look.x) * w;
    look.y += ((a.y + center.y) / 2 - look.y) * w;
    look.z += ((a.z + center.z) / 2 - look.z) * w;
    return {w, back: tall / (Math.tan(rad(fov / 2)) * FILL) + near};
  }
  return {w: 0, back: 0};
}
