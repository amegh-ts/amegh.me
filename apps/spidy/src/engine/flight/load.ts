/* what the line does to him. The path is a weight on a line of constant length; a real one gives. How hard it pulls is
   read off the path itself: whatever bends his way other than gravity must come through the line. That pull stretches
   it, so he drops deeper into a catch and is sprung back out; it swings his body under the hand that holds on; and it is
   the same number that draws the web taut or leaves it slack */
import type * as THREE from 'three';
import {clamp, V} from '@/engine/lib/math';
import {G} from './pendulum';

/** how stiff the line is, as the speed he bobs on it, radians a second, and how fast that dies */
const BOB = 17,
  DIE = 0.3,
  /** no pull is felt beyond this, units a second squared: about what the lowest point of the hardest swing asks */
  MOST = 250,
  /** his feet lag behind his hands: as a weight this far below them, and how fast that dies */
  BELOW = 2.2,
  CALM = 0.26,
  /** in free fall there is no pull to line him up; he does it himself, slowly */
  SELF = 30,
  /** a catch throws his legs on ahead, a release snaps them after him: radians a second */
  CATCH = 2.5,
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
  let x = 0,
    vx = 0,
    u = 0,
    vu = 0,
    w = 0,
    vw = 0,
    pulled = 0,
    owed = 0;
  const way = V(0, 1, 0);

  const load = {
    /** how far the line gives, units */
    get give() {
      return x;
    },
    /** what the line carries now: the pull with the bob of his weight on it, units a second squared */
    get pull() {
      return Math.max(0, x * BOB * BOB);
    },
    /** how far his body is off the line, radians: forward, and sideways */
    get lag() {
      return u;
    },
    get lean() {
      return w;
    },
    reset() {
      x = vx = u = vu = w = vw = pulled = owed = 0;
    },
    /** `pull` along the line to `end`, or 0 where none holds him. `side`: 1 with it in his left hand, -1 in his right */
    step(dt: number, pull: number, at: THREE.Vector3, end: THREE.Vector3 | null, side: number) {
      if (end) way.subVectors(end, at).normalize();
      if (pulled < 12 && pull > 40) {
        vu -= CATCH;
        vw += CATCH * 0.35 * side;
      } else if (pulled > 40 && pull < 12) vu -= LET_GO;
      pulled = pull;
      owed += Math.min(dt, 0.1);
      const long = Math.sqrt(Math.max(SELF, pull / BELOW));
      for (; owed > STEP - 1e-9; owed -= STEP) {
        vx += STEP * (pull - BOB * BOB * x - 2 * DIE * BOB * vx);
        x += STEP * vx;
        vu += STEP * (-long * long * u - 2 * CALM * long * vu);
        u += STEP * vu;
        vw += STEP * (-long * long * w - 2 * CALM * long * vw);
        w += STEP * vw;
      }
    },
    /** moves him by what the line gives. `share`: none of it is left where he has to be exactly on his spot */
    move(center: THREE.Vector3, share: number) {
      center.addScaledVector(way, -x * share);
    },
  };
  return load;
}
export type Load = ReturnType<typeof makeLoad>;
