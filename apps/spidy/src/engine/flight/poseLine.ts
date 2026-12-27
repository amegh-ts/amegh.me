/* one unbroken line of poses for a whole flight, from push-off to touchdown */
import {overWater} from '@/engine/city/layout';
import {hangs} from '@/engine/core/state';
import type {StopPlace} from '@/engine/core/types';
import {track} from '@/engine/hero/motion';
import {MIRRORED} from '@/engine/hero/poseBlend';
import {POSES, type Pose, type PoseName} from '@/engine/hero/poses';
import {PERIOD, type Leg} from './leg';

/** swing `k`'s line hauls him into the air, or holds him back from the fall: it stays in his hand all that way. Not
    one to an anchor over water: by then it is far above the picture, a line that goes up into the sky. A wall run has
    no line */
export const helps = (l: Leg, k: number) =>
  !overWater(l.anchors[k]!) && !(l.wall && k === 0) && (k ? l.pulls[1]! > 1 : l.web || l.pulls[0]! > 1);
/** the last line of the flight is held all the way to the ground: tied to it he cannot flip in that fall */
export const tied = (l: Leg, back: boolean) => helps(l, back ? 0 : 1);

/** seconds a turn over needs to be seen as one: in less he only spins */
const FLIP = 0.4;
/** the stretch of free fall he turns over in, as flown: 0 the leap, 1 between the swings, 2 the last fall, or null.
    Flights take turns between the last two. Where that one is too short for it, the longest that leaves his hands free */
export function flipOf(l: Leg, n: number, back: boolean) {
  const usual = (n + (back ? 1 : 0)) % 2 ? 2 : 1,
    long = [l.ends[0]!, l.ends[2]! - l.ends[1]!, l.T - l.ends[3]!].map(t => t / PERIOD);
  if (back) long.reverse();
  if (usual === 2 && tied(l, back)) return null;
  if (long[usual]! >= FLIP) return usual;
  if (helps(l, back ? 1 : 0)) long[0] = 0;
  if (tied(l, back)) long[2] = 0;
  return long.indexOf(Math.max(...long));
}

export function makePoseLines(legs: Leg[], places: StopPlace[]) {
  const made: Record<string, ReturnType<typeof track>> = {};
  /** `back`: flown from the far end to the near one */
  return (n: number, back: boolean) => (made[n + (back ? 'b' : 'f')] ||= line(legs[n], n, back, places));
}

function line(l: Leg, n: number, back: boolean, places: StopPlace[]) {
  const d = back ? -1 : 1,
    m = [0, 1, 2, 3].map(k => (back ? l.T - l.ends[3 - k] : l.ends[k])),
    flip = flipOf(l, n, back),
    hanging = hangs(places[back ? n : n + 1]),
    keys: [number, Pose][] = [];
  const left = [0, 1].map(q => l.sides[back ? 1 - q : q] * d > 0),
    add = (t: number, name: PoseName, mirrored = false) => keys.push([t, (mirrored ? MIRRORED : POSES)[name]]);
  const swing = (q: number) => {
    const a = m[q * 2],
      b = m[q * 2 + 1] - a;
    add(a, 'catch', left[q]);
    add(a + b * 0.3, 'trail', left[q]);
    add(a + b * 0.58, 'low', left[q]);
    add(a + b * 0.9, 'kick', left[q]);
  };
  /* a run along a wall takes the place of one swing */
  const runs = (q: number) => !!l.wall && (back ? 1 - q : q) === 0;
  const air = m[2] - m[1],
    fall = l.T - m[3];
  add(0, 'leap', left[0]);
  if (flip === 0) {
    add(m[0] * 0.26, 'tuck');
    add(m[0] * 0.5, 'tuck');
    add(m[0] * 0.74, 'sprawl', left[0]);
  } else add(m[0] * 0.5, 'sprawl', left[0]);
  if (!runs(0)) swing(0);
  add(m[1] + air * 0.12, 'fling', left[0]);
  if (flip === 1) {
    add(m[1] + air * 0.34, 'tuck');
    add(m[1] + air * 0.58, 'tuck');
  } else {
    add(m[1] + air * 0.34, 'sprawl', left[0]);
    add(m[1] + air * 0.6, 'sprawl', left[0]);
  }
  if (runs(1)) add(m[2], 'trail');
  else swing(1);
  add(m[3] + fall * 0.12, 'fling', left[1]);
  if (flip === 2) {
    add(m[3] + fall * 0.34, 'tuck');
    add(m[3] + fall * 0.56, 'tuck');
  } else add(m[3] + fall * 0.45, 'sprawl', hanging ? false : left[1]);
  if (hanging) add(l.T, 'catch');
  else {
    add(m[3] + fall * 0.82, 'drop');
    add(l.T, 'touch');
  }
  return track(keys);
}
