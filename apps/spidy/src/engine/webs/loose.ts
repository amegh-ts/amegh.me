/* lines he has let go of. Each starts as the line it was, falls and swings as rope, and thins to nothing while still
   moving. One pool for the whole city, so there are never many */
import type * as THREE from 'three';
import {reduced} from '@/app/store';
import {makeLine} from '@/engine/lib/line';
import {smoothstep as ss, V} from '@/engine/lib/math';
import {makeRope, MAX_POINTS} from '@/engine/lib/rope';

const MOST = 10,
  /** with this many out, the oldest is seen off early, so that none has to vanish to make room */
  CROWD = 7,
  /** seconds that takes, and the whole life of one for a visitor who prefers no motion: it only fades */
  RUSH = 0.25,
  CALM = 0.4,
  WIDTH = 0.035;

export interface Drop {
  /** where it stays stuck */ pin: THREE.Vector3;
  /** its free end, and how fast that moves */ end: THREE.Vector3;
  velocity: THREE.Vector3;
  /** seconds */ life: number;
  points: number;
  /** of the wall it is pinned to, facing out */ wall?: THREE.Vector3 | null;
}
export type Loose = ReturnType<typeof make>;

function make(scene: THREE.Scene) {
  const all = Array.from({length: MOST}, () => ({
      line: makeLine(scene, 0xfff6dc, true),
      rope: makeRope(),
      age: 0,
      life: 0,
      /* 1 until it is being seen off, then down to 0 */
      left: 1,
      rushed: false,
      out: false,
    })),
    through = Array.from({length: MAX_POINTS}, () => V());
  type One = (typeof all)[number];

  /* it thins and dims from the moment it is let go */
  const strength = (o: One) => (1 - ss(0, o.life, o.age)) * o.left;

  function end(o: One) {
    o.out = false;
    o.line.hide();
  }

  /** a free one; in a crowd the oldest starts to go */
  function room() {
    let out = 0,
      oldest: One | null = null,
      faintest = all[0];
    for (const o of all) {
      if (!o.out) continue;
      out++;
      if (!o.rushed && (!oldest || o.age > oldest.age)) oldest = o;
      if (strength(o) < strength(faintest)) faintest = o;
    }
    if (out >= CROWD && oldest) oldest.rushed = true;
    return all.find(o => !o.out) ?? faintest;
  }

  return {
    spawn({pin, end: tip, velocity, life, points, wall}: Drop) {
      if (pin.distanceToSquared(tip) < 0.25) return;
      const o = room();
      o.rope.start(pin, tip, velocity, points, wall);
      Object.assign(o, {age: 0, life: reduced ? CALM : life, left: 1, rushed: false, out: true});
    },
    clear: () => all.forEach(end),
    /** `behind`: him. No loose line is drawn across him */
    update(dt: number, eye: THREE.Vector3, behind: THREE.Vector3 | null = null) {
      for (const o of all) {
        if (!o.out) continue;
        o.age += dt;
        if (o.rushed) o.left -= dt / RUSH;
        if (o.age >= o.life || o.left <= 0) {
          end(o);
          continue;
        }
        if (!reduced) o.rope.step(dt);
        const {count} = o.rope,
          k = strength(o);
        /* from the free end to the pin, as a held line runs from hand to hold: the taper stays at the free end */
        for (let i = 0; i < count; i++) o.rope.read(count - 1 - i, through[i]);
        o.line.path(through, count, eye, {
          width: WIDTH * (0.4 + 0.6 * k),
          fade: 0.4 + 0.6 * k,
          alpha: 0.8 * k,
          behind,
        });
      }
    },
  };
}

const pools = new WeakMap<THREE.Scene, Loose>();
export function looseOf(scene: THREE.Scene) {
  let pool = pools.get(scene);
  if (!pool) pools.set(scene, (pool = make(scene)));
  return pool;
}
