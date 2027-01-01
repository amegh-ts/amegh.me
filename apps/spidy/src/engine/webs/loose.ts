/* lines he has let go of: they sink and trail from where they are stuck, strike the walls they meet, and thin to nothing
   while still moving. One pool for the city */
import type * as THREE from 'three';
import {reduced} from '@/app/store';
import type {Solid} from '@/engine/core/types';
import {smoothstep as ss, V} from '@/engine/lib/math';
import {FULL, wind} from '@/engine/sky/wind';
import {makeDrift} from './drift';
import {POINTS, points as line} from './shape';
import {RADIUS, weak} from './silk';
import {makeSkein, type Skein} from './skein';
import type {Fall} from './held';

const MOST = 8,
  /** with this many out, the oldest is seen off early, so that none has to vanish to make room */
  CROWD = 6,
  RUSH = 0.25,
  CALM = 0.4;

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
      strand: makeSkein(scene),
      line: makeDrift(),
      look: {splay: 1, normal: null} as Skein,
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
    /** a line straight from `hand`, which was `moving`, to `tip`. `stuck`: that end holds, on a wall facing `normal` */
    add(
      hand: THREE.Vector3,
      tip: THREE.Vector3,
      moving: THREE.Vector3,
      stuck: boolean,
      normal: THREE.Vector3 | null,
      {life, walls, wide = 1}: Fall,
    ) {
      const o = room();
      o.line.let(hand, tip, moving, stuck, weak());
      o.line.solids(walls ?? solids);
      o.look.splay = stuck ? 1 : 0;
      o.look.normal = normal;
      Object.assign(o, {age: 0, life: reduced ? CALM : life, left: 1, rushed: false, out: true, wide});
    },
    clear: () => all.forEach(end),
    /** `behind`: him. No loose line is drawn across him, nor right before the camera at `eye` */
    update(dt: number, eye: THREE.Vector3, behind: THREE.Vector3 | null = null) {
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
        if (!reduced) o.line.step(dt, air);
        const {count} = o.line,
          k = strength(o);
        for (let i = 0; i < count; i++) o.line.read(i, through[i]!);
        smooth(through, count, drawn);
        /* a line that was thickened on screen thins to its own size, not all at once */
        const wide = 1 + (o.wide - 1) * (1 - ss(0, 0.4, o.age));
        o.strand.draw(
          drawn,
          RADIUS * (0.45 + 0.55 * k) * wide,
          s => {
            const at = drawn[Math.round(s * (POINTS - 1))]!,
              seen = k * ss(5, 11, at.distanceTo(eye));
            return behind ? seen * Math.max(0, Math.min(1, (at.distanceTo(behind) - 1.3) / 1.3)) : seen;
          },
          o.look,
        );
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
