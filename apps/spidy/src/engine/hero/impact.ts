/* what a touchdown or a catch does to a body: it goes on the way it was going, and is brought to rest by legs, thread
   or web. Everything here is worked out from his velocity at that moment, the same at any frame rate */
import type * as THREE from 'three';
import {PERIOD} from '@/engine/flight/leg';
import {G} from '@/engine/flight/pendulum';
import {smoothstep as ss, V} from '@/engine/lib/math';

/** deepest his legs let him sink, in world units, and the longest the run-out of a landing may take */
const DEEPEST = 1.05,
  SLOWEST = 0.3,
  /** downward speeds in units a second: up to the first the knees take it all, from the second he needs a hand down */
  EASY = 25,
  HARD = 38;

/** a landing on his feet, `t` seconds after touchdown at `down` units a second. `sink` is how far below the resting
    height his body is, `depth` the lowest it gets, `rise` how much of the way up he has made, `hard` 0 to 1 how much
    of a three-point landing it is, `end` when it is over */
export function squat(down: number, t: number) {
  const hard = ss(EASY, HARD, down),
    knees = Math.min(0.5, down * 0.022),
    depth = knees + (DEEPEST - knees) * hard,
    /* an even brake from the speed he has to a standstill */
    brake = down > 0.01 ? (2 * depth) / down : 0,
    from = brake + 0.02 + 0.06 * hard,
    up = 0.18 + 0.22 * hard,
    rise = ss(from, from + up, t),
    sink = t < brake ? down * t * (1 - t / (2 * brake)) : depth * (1 - rise);
  return {sink, depth, rise, hard, end: from + up};
}

/** how much of the way from the touchdown spot to the resting spot is still to go, 1 to 0 */
export function runOut(far: number, speed: number, t: number) {
  if (far < 1e-3 || speed < 1e-3) return 0;
  const long = Math.min(SLOWEST, (2 * far) / speed);
  return t < long ? (1 - t / long) ** 2 : 0;
}

const STEP = 1 / 240,
  /** gravity as fast as the flights are played */
  PLAYED = G * PERIOD * PERIOD;
/** what a thread carries while he hangs still, and what every unit it gives adds, units a second squared */
export const WEIGHT = PLAYED,
  SPRING = 144;

/** caught on a thread (a pendulum that also stretches) or on a web (which gives every way). Run in fixed steps from the
    moment of the catch */
export function makeCatch(length: number) {
  const hit = V(),
    way = V();
  /* angle of the thread and its speed, then how far it has given and how fast: onward, and up */
  let now = [0, 0, 0, 0, 0, 0],
    before = now,
    t = 0,
    thread = true;
  const step = ([a, w, x, vx, y, vy]: number[]) => {
    const w2 = w + STEP * (-(PLAYED / length) * Math.sin(a) - 1.5 * w),
      vx2 = vx + STEP * (-144 * x - 19 * vx),
      vy2 = vy + STEP * (-SPRING * y - (thread ? 14.4 : 17) * vy);
    return [a + STEP * w2, w2, x + STEP * vx2, vx2, y + STEP * vy2, vy2];
  };

  return (velocity: THREE.Vector3, hanging: boolean, since: number) => {
    if (!velocity.equals(hit) || hanging !== thread || since < t - 2 * STEP) {
      hit.copy(velocity);
      thread = hanging;
      way.set(velocity.x, 0, velocity.z);
      const along = way.length();
      way.normalize();
      now = before = [0, hanging ? along / length : 0, 0, hanging ? 0 : along, 0, velocity.y];
      t = 0;
    }
    while (t < since) {
      before = now;
      now = step(now);
      t += STEP;
    }
    const q = 1 - Math.min(1, (t - since) / STEP),
      mixed = now.map((v, i) => before[i] + (v - before[i]) * q);
    return {way, angle: mixed[0], along: mixed[2], down: mixed[4]};
  };
}
