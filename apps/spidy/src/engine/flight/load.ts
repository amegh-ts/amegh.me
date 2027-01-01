/* what the line does to him. It is a line of constant length, as the path has it: it does not give, and he does not bob on
   it. How hard it pulls is read off the path itself: whatever bends his way other than gravity must come through the
   line. That pull swings his body under the hand that holds on, once, and draws him out straight along the line */
import type * as THREE from 'three';
import {clamp, V} from '@/engine/lib/math';
import {G} from './pendulum';

/** no pull is felt beyond this, units a second squared: about what the lowest point of the hardest swing asks */
const MOST = 250,
  /** his feet lag behind his hands: as a weight this far below them, and how fast that dies */
  BELOW = 2.2,
  CALM = 0.6,
  /** in free fall there is no pull to line him up; he does it himself, slowly */
  SELF = 30,
  /** a catch throws his legs on ahead, a release snaps them after him: radians a second */
  CATCH = 3.2,
  LET_GO = 1.3,
  STEP = 1 / 240;

const a = V(),
  b = V(),
  c = V();

/** the pull along the line from `at` to `end`, units a second squared, at `t` seconds of a path played at `rate`: path
    seconds a second. `path` writes where he is */
export function pullOf(
  path: (t: number, out: THREE.Vector3) => unknown,
  t: number,
  rate: number,
  end: THREE.Vector3,
  h = 0.007,
) {
  path(t - h, a);
  path(t, b);
  path(t + h, c);
  /* the way he is bent, less what gravity does to anybody */
  a
    .add(c)
    .addScaledVector(b, -2)
    .divideScalar(h * h).y += G;
  c.subVectors(end, b).normalize();
  return clamp(a.dot(c) * rate * rate, 0, MOST);
}

export function makeLoad() {
  let u = 0,
    vu = 0,
    w = 0,
    vw = 0,
    pulled = 0,
    owed = 0;
  return {
    /** how far his body is off the line, radians: forward, and sideways */
    get lag() {
      return u;
    },
    get lean() {
      return w;
    },
    reset() {
      u = vu = w = vw = pulled = owed = 0;
    },
    /** `pull` along the line, or 0 where none holds him. `side`: 1 with it in his left hand, -1 in his right */
    step(dt: number, pull: number, side: number) {
      if (pulled < 12 && pull > 40) {
        vu -= CATCH;
        vw += CATCH * 0.35 * side;
      } else if (pulled > 40 && pull < 12) vu -= LET_GO;
      pulled = pull;
      owed += Math.min(dt, 0.1);
      const long = Math.sqrt(Math.max(SELF, pull / BELOW));
      for (; owed > STEP - 1e-9; owed -= STEP) {
        vu += STEP * (-long * long * u - 2 * CALM * long * vu);
        u += STEP * vu;
        vw += STEP * (-long * long * w - 2 * CALM * long * vw);
        w += STEP * vw;
      }
    },
  };
}
export type Load = ReturnType<typeof makeLoad>;
