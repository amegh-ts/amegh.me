/* lines he has let go of. Each starts as the line it was, snaps back a little, whips up, falls and swings from its anchor
   on the one rope model, strikes the walls it meets, and thins to nothing while still moving. One pool for the city */
import type * as THREE from 'three';
import {reduced} from '@/app/store';
import type {Solid} from '@/engine/core/types';
import {smoothstep as ss, V} from '@/engine/lib/math';
import {FULL, wind} from '@/engine/sky/wind';
import {makeThread} from '@/engine/lib/thread';
import {POINTS, points as line} from './shape';
import {makeStrand, RADIUS, weak} from './silk';

const MOST = 8,
  /** with this many out, the oldest is seen off early, so that none has to vanish to make room */
  CROWD = 6,
  RUSH = 0.25,
  CALM = 0.4;

export interface Drop {
  /** where it stays stuck */ pin: THREE.Vector3;
  /** its free end, and how fast that moves */ end: THREE.Vector3;
  velocity: THREE.Vector3;
  /** how hard it whips up as it is let go: 1 if not said */ flick?: number;
  /** seconds */ life: number;
  points: number;
  /** times as thick as a held strand it was drawn as it was let go */ wide?: number;
  /** of the wall it is pinned to, facing out */ wall?: THREE.Vector3 | null;
}
export type Loose = ReturnType<typeof make>;

const spline = (p: number, q: number, r: number, z: number, f: number) =>
  q + 0.5 * f * (r - p + f * (2 * p - 5 * q + 4 * r - z + f * (3 * (q - r) + z - p)));

/** a smooth line through the first `count` of `through` */
export function smooth(through: THREE.Vector3[], count: number, out: THREE.Vector3[]) {
  const last = count - 1;
  for (let i = 0; i < out.length; i++) {
    const u = (i / (out.length - 1)) * last,
      k = Math.min(last - 1, Math.floor(u)),
      f = u - k,
      a = through[Math.max(0, k - 1)]!,
      b = through[k]!,
      c = through[k + 1]!,
      d = through[Math.min(last, k + 2)]!;
    out[i]!.set(spline(a.x, b.x, c.x, d.x, f), spline(a.y, b.y, c.y, d.y, f), spline(a.z, b.z, c.z, d.z, f));
  }
  return out;
}

function make(scene: THREE.Scene) {
  const all = Array.from({length: MOST}, () => ({
      strand: makeStrand(scene),
      rope: makeThread(),
      age: 0,
      life: 0,
      /* 1 until it is being seen off, then down to 0 */
      left: 1,
      rushed: false,
      out: false,
      wide: 1,
    })),
    through = line(),
    drawn = line(),
    speed = V(),
    air = V();
  type One = (typeof all)[number];
  let solids: readonly Solid[] = [];

  const strength = (o: One) => (1 - ss(0.45 * o.life, o.life, o.age)) * o.left;
  function end(o: One) {
    o.out = false;
    o.strand.hide();
  }
  function room() {
    let out = 0,
      oldest: One | null = null,
      faintest = all[0]!;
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
    get solids() {
      return solids;
    },
    /** the walls a loose end may strike */
    walls(boxes: readonly Solid[]) {
      solids = boxes;
    },
    spawn({pin, end: tip, velocity, life, points, flick = 1, wide = 1}: Drop) {
      const long = pin.distanceTo(tip);
      if (long < 0.5) return;
      const o = room();
      /* let go, the stretched silk snaps back and flicks its end up */
      speed.copy(velocity).y += Math.min(11, 3 + long * 0.35) * flick;
      o.rope.lay(pin, tip, weak() ? Math.min(points, 10) : 18, false, speed);
      o.rope.rest = long * 0.965;
      o.rope.solids(solids);
      Object.assign(o, {age: 0, life: reduced ? CALM : life * 1.25, left: 1, rushed: false, out: true, wide});
    },
    clear: () => all.forEach(end),
    /** `behind`: him. No loose line is drawn across him */
    update(dt: number, _eye: THREE.Vector3, behind: THREE.Vector3 | null = null) {
      const blown = wind.strength * FULL * 0.4;
      air.set(wind.x * blown, 0, wind.z * blown);
      for (const o of all) {
        if (!o.out) continue;
        o.age += dt;
        if (o.rushed) o.left -= dt / RUSH;
        if (o.age >= o.life || o.left <= 0) {
          end(o);
          continue;
        }
        if (!reduced) o.rope.step(dt, air);
        const {count} = o.rope,
          k = strength(o);
        /* from the free end to the pin, as a held line runs from hand to hold */
        for (let i = 0; i < count; i++) o.rope.read(count - 1 - i, through[i]!);
        smooth(through, count, drawn);
        /* a line that was thickened on screen thins to its own size, not all at once */
        const wide = 1 + (o.wide - 1) * (1 - ss(0, 0.4, o.age));
        o.strand.draw(drawn, RADIUS * (0.45 + 0.55 * k) * wide, s => {
          if (!behind) return k;
          const d = drawn[Math.round(s * (POINTS - 1))]!.distanceTo(behind);
          return k * Math.max(0, Math.min(1, (d - 1.3) / 1.3));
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
