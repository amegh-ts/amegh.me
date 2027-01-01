/* a line nobody holds any more. Silk weighs next to nothing: the air stops it almost at once, so it does not whip or
   spring back but stays about where it was, sinks at a steady crawl, trails under what it is stuck to and curls a little
   in the draught. Its length never changes.

   Every point goes the way the air lets it, then all links are set back to their length together (one tridiagonal system
   per pass). Plain numbers in typed arrays: nothing is made while it runs */
import type * as THREE from 'three';
import type {Solid} from '@/engine/core/types';

export const DRIFT_POINTS = 24;
/** units a second it sinks at, once the air carries it */
export const SINK = 5;
const STEP = 1 / 120,
  /** how fast the air takes away whatever speed it had, a second */
  AIR = 7,
  /** units a second the draught moves it with, this way here and that way there */
  DRAUGHT = 1.8,
  /** how far neighbours go along with each other, a second */
  HUSH = 60,
  /** how far off a wall it lies, and the share of its slide it keeps each step */
  LIFT = 0.05,
  GRIP = 0.95,
  /** boxes looked at for one line */
  NEAR = 8,
  FASTEST = 70;

export interface Air {
  x: number;
  y: number;
  z: number;
}
const STILL: Air = {x: 0, y: 0, z: 0};

/** point 0 is the end he held, the last one the end that sticks */
export function makeDrift() {
  const N = DRIFT_POINTS,
    p = new Float64Array(N * 3),
    was = new Float64Array(N * 3),
    v = new Float64Array(N * 3),
    /* the links: direction, how far too long, and the solver's own row */
    way = new Float64Array(N * 3),
    over = new Float64Array(N),
    pull = new Float64Array(N),
    row = new Float64Array(N),
    near: Solid[] = [];
  let count = 2,
    link = 1,
    owed = 0,
    clock = 0,
    seed = 0,
    stuck = true;

  function solve() {
    const last = count - 1;
    for (let i = 0; i < last; i++) {
      const a = i * 3,
        x = p[a + 3]! - p[a]!,
        y = p[a + 4]! - p[a + 1]!,
        z = p[a + 5]! - p[a + 2]!,
        d = Math.sqrt(x * x + y * y + z * z) || 1e-9;
      way[a] = x / d;
      way[a + 1] = y / d;
      way[a + 2] = z / d;
      over[i] = d - link;
    }
    const tip = stuck ? 0 : 1;
    let before = 0;
    for (let i = 0; i < last; i++) {
      const a = i * 3,
        self = 1 + (i + 1 < last ? 1 : tip),
        up = i + 1 < last ? -(way[a]! * way[a + 3]! + way[a + 1]! * way[a + 4]! + way[a + 2]! * way[a + 5]!) : 0,
        down = i ? -(way[a]! * way[a - 3]! + way[a + 1]! * way[a - 2]! + way[a + 2]! * way[a - 1]!) : 0,
        m = self - down * (i ? row[i - 1]! : 0) + 1e-6;
      row[i] = up / m;
      before = (over[i]! - down * before) / m;
      pull[i] = before;
    }
    for (let i = last - 2; i >= 0; i--) pull[i] = pull[i]! - row[i]! * pull[i + 1]!;
    for (let i = 0; i < last; i++) {
      const a = i * 3,
        k = pull[i]!,
        kb = k * (i + 1 < last ? 1 : tip);
      for (let c = 0; c < 3; c++) {
        p[a + c] = p[a + c]! + way[a + c]! * k;
        p[a + 3 + c] = p[a + 3 + c]! - way[a + c]! * kb;
      }
    }
  }

  /** out of a box by the nearest face, the speed into it lost */
  function collide(a: number) {
    for (const box of near) {
      const [x, z, w, d, y0, y1] = box as [number, number, number, number, number, number];
      const dx = p[a]! - x,
        dz = p[a + 2]! - z,
        px = w / 2 + LIFT - Math.abs(dx),
        pz = d / 2 + LIFT - Math.abs(dz),
        py = y1 + LIFT - p[a + 1]!;
      if (px <= 1e-9 || pz <= 1e-9 || py <= 1e-9 || p[a + 1]! < y0) continue;
      const axis = px < pz && px < py ? 0 : pz < py ? 2 : 1;
      if (axis === 0) p[a] = x + Math.sign(dx || 1) * (w / 2 + LIFT);
      else if (axis === 2) p[a + 2] = z + Math.sign(dz || 1) * (d / 2 + LIFT);
      else p[a + 1] = y1 + LIFT;
      for (let k = 0; k < 3; k++) was[a + k] = k === axis ? p[a + k]! : p[a + k]! - (p[a + k]! - was[a + k]!) * GRIP;
    }
  }

  function sub(wind: Air) {
    const end = stuck ? count - 1 : count,
      slowed = 1 - Math.exp(-AIR * STEP),
      hush = HUSH * STEP;
    clock += STEP;
    for (let i = 1; i < count - 1; i++)
      for (let o = i * 3; o < i * 3 + 3; o++) v[o] = v[o]! + ((v[o - 3]! + v[o + 3]!) / 2 - v[o]!) * hush;
    was.set(p);
    for (let i = 0; i < end; i++) {
      const a = i * 3,
        q = i * link * 0.42 + seed;
      let x = v[a]! + (wind.x + DRAUGHT * Math.sin(q + clock * 1.7) - v[a]!) * slowed,
        y = v[a + 1]! + (wind.y - SINK + DRAUGHT * 0.5 * Math.sin(q * 1.3 + clock * 1.1) - v[a + 1]!) * slowed,
        z = v[a + 2]! + (wind.z + DRAUGHT * Math.cos(q * 0.8 - clock * 1.4) - v[a + 2]!) * slowed;
      const speed = Math.sqrt(x * x + y * y + z * z),
        cut = speed > FASTEST ? FASTEST / speed : 1;
      p[a] = p[a]! + (x *= cut) * STEP;
      p[a + 1] = p[a + 1]! + (y *= cut) * STEP;
      p[a + 2] = p[a + 2]! + (z *= cut) * STEP;
    }
    solve();
    solve();
    if (near.length) for (let i = 0; i < end; i++) collide(i * 3);
    for (let o = 0; o < count * 3; o++) v[o] = (p[o]! - was[o]!) / STEP;
  }

  return {
    get count() {
      return count;
    },
    /** let go of just now: straight from `a`, where his hand was and how it was `moving`, to `b`. `holds`: that end is
        stuck. `coarse`: fewer points, for phones */
    let(a: THREE.Vector3, b: THREE.Vector3, moving: THREE.Vector3, holds: boolean, coarse = false) {
      count = coarse ? 14 : N;
      owed = clock = 0;
      seed += 1.9;
      stuck = holds;
      near.length = 0;
      link = Math.max(0.02, a.distanceTo(b) / (count - 1));
      for (let i = 0; i < count; i++) {
        const f = i / (count - 1),
          o = i * 3,
          /* it turned about its stuck end with him. One that never struck is still on its way as a whole */
          k = holds ? 1 - f : 1;
        p[o] = was[o] = a.x + (b.x - a.x) * f;
        p[o + 1] = was[o + 1] = a.y + (b.y - a.y) * f;
        p[o + 2] = was[o + 2] = a.z + (b.z - a.z) * f;
        v[o] = moving.x * k;
        v[o + 1] = moving.y * k;
        v[o + 2] = moving.z * k;
      }
    },
    /** the boxes it can strike: those near its far end, as far as it reaches */
    solids(boxes: readonly Solid[]) {
      near.length = 0;
      const o = (count - 1) * 3,
        x = p[o]!,
        z = p[o + 2]!,
        long = link * (count - 1);
      for (const box of boxes) {
        const [bx, bz, w, d] = box as [number, number, number, number];
        if (Math.abs(bx - x) - w / 2 > long || Math.abs(bz - z) - d / 2 > long) continue;
        near.push(box);
        if (near.length >= NEAR) break;
      }
    },
    step(dt: number, wind: Air = STILL) {
      owed += Math.min(dt, 0.1);
      for (; owed > STEP - 1e-9; owed -= STEP) sub(wind);
    },
    /** point `i`, eased between the last two steps, so shown one step late */
    read(i: number, into: THREE.Vector3) {
      const a = i * 3,
        t = Math.max(0, Math.min(1, owed / STEP));
      return into.set(
        was[a]! + (p[a]! - was[a]!) * t,
        was[a + 1]! + (p[a + 1]! - was[a + 1]!) * t,
        was[a + 2]! + (p[a + 2]! - was[a + 2]!) * t,
      );
    },
  };
}
export type Drift = ReturnType<typeof makeDrift>;
