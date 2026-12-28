/* over open water nothing rises into the picture beside a web, so for that one swing the camera steps back and
   looks up the line toward what it hangs from. Never so far that he is a speck: the anchor may leave the top */
import type * as THREE from 'three';
import {overWater} from '@/engine/city/layout';
import type {Leg} from '@/engine/flight/leg';
import {rad, smoothstep as ss} from '@/engine/lib/math';

/** flight seconds it takes to step back before the web is shot */
const EASE = 1.0,
  /** flight seconds before the web is let go at which it starts to come in again, and after it by which it is there:
      left until he lets go, it has to come in at a rush */
  EARLY = 1.0,
  LATE = 1.1,
  /** share of half the picture, up and down, that he and the anchor may take: the menu and the captions have the rest */
  FILL = 0.7,
  /** of him, added above the anchor and below his middle */
  SPARE = 2;

/** the furthest it steps back for water, on any screen */
export const MOST = 16;

/** widens the shot of `leg` at `tau`: `look` moves half way to the anchor, or less of the way where `MOST` stops the
    camera short. Returns how much of that is on, 0 to 1, and how far back the camera is to be, seeing `fov` degrees from
    top to bottom */
export function overInlet(leg: Leg, tau: number, center: THREE.Vector3, fov: number, look: THREE.Vector3) {
  for (const n of [0, 1]) {
    const a = leg.anchors[n];
    if ((leg.wall && n === 0) || !overWater(a)) continue;
    const from = leg.ends[n * 2],
      to = leg.ends[n * 2 + 1],
      w = ss(from - EASE, from, tau) * (1 - ss(to - EARLY, to + LATE, tau));
    if (!w) continue;
    const tall = (Math.abs(a.y - center.y) + SPARE * 2) / 2,
      /* the nearer of the two is closer to the lens than what it looks at */
      near = Math.abs((a.x - center.x) * leg.F.x + (a.z - center.z) * leg.F.z) / 2,
      back = tall / (Math.tan(rad(fov / 2)) * FILL) + near,
      /* short of where the whole line fits, looking half way up it would put him at the bottom edge */
      shift = w * Math.min(1, MOST / back);
    look.x += ((a.x + center.x) / 2 - look.x) * shift;
    look.y += ((a.y + center.y) / 2 - look.y) * shift;
    look.z += ((a.z + center.z) / 2 - look.z) * shift;
    return {w, back: Math.min(back, MOST)};
  }
  return {w: 0, back: 0};
}
