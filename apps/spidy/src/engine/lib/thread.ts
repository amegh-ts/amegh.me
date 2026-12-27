/* the one rope model for every thread that hangs, pulls or falls: a few points under gravity, air drag and wind, held at
   their spacing and stopped by walls. Either end may be pinned to a moving point, and its rest length may be paid out or
   reeled in. Verlet in fixed sub-steps with plain numbers in typed arrays: nothing is made while it runs */
import type * as THREE from 'three';
import type {Solid} from '@/engine/core/types';

export const THREAD_POINTS = 20;
export const THREAD_STEP = 1 / 120;
/** units a second squared; a metre is 1.7 units */
export const THREAD_GRAVITY = 16.7;
const DRAG = 0.45,
  PASSES = 14,
  /** how much of a kink is taken out each sub-step */
  BEND = 0.12,
  /** how far off a wall it lies, and the share of its slide it keeps */
  LIFT = 0.05,
  GRIP = 0.9,
  /** boxes looked at for one thread */
  NEAR = 8;

export interface Air {
  x: number;
  y: number;
  z: number;
}
const STILL: Air = {x: 0, y: 0, z: 0};

export function makeThread() {
  const p = new Float64Array(THREAD_POINTS * 3),
    prev = new Float64Array(THREAD_POINTS * 3),
    /* the two pins: where they were at the last step, and where they are wanted */
    from = new Float64Array(6),
    to = new Float64Array(6),
    near: Solid[] = [];
  let count = 2,
    rest = 1,
    owed = 0,
    head = true,
    tail = false;

  function pin(at: Float64Array, o: number, v: THREE.Vector3) {
    at[o] = v.x;
    at[o + 1] = v.y;
    at[o + 2] = v.z;
  }
  function tighten(i: number, link: number) {
    const a = i * 3,
      b = a + 3,
      x = p[b]! - p[a]!,
      y = p[b + 1]! - p[a + 1]!,
      z = p[b + 2]! - p[a + 2]!,
      d = Math.sqrt(x * x + y * y + z * z);
    if (d < 1e-9) return;
    const wa = i === 0 && head ? 0 : 1,
      wb = i + 1 === count - 1 && tail ? 0 : 1;
    if (wa + wb === 0) return;
    const k = (d - link) / d / (wa + wb);
    p[a] = p[a]! + x * k * wa;
    p[a + 1] = p[a + 1]! + y * k * wa;
    p[a + 2] = p[a + 2]! + z * k * wa;
    p[b] = p[b]! - x * k * wb;
    p[b + 1] = p[b + 1]! - y * k * wb;
    p[b + 2] = p[b + 2]! - z * k * wb;
  }
  /* out of a box by the nearest face, the speed into it lost */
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
      for (let k = 0; k < 3; k++) prev[a + k] = k === axis ? p[a + k]! : p[a + k]! - (p[a + k]! - prev[a + k]!) * GRIP;
    }
  }

  function sub(part: number, wind: Air) {
    const h = THREAD_STEP,
      drag = 1 - Math.exp(-DRAG * h),
      fall = THREAD_GRAVITY * h * h,
      first = head ? 1 : 0,
      last = tail ? count - 1 : count;
    for (let i = first; i < last; i++)
      for (let k = 0; k < 3; k++) {
        const a = i * 3 + k,
          now = p[a]!,
          air = k === 0 ? wind.x : k === 1 ? wind.y : wind.z;
        let v = now - prev[a]!;
        v += (air * h - v) * drag;
        prev[a] = now;
        p[a] = now + v - (k === 1 ? fall : 0);
      }
    for (const [o, i, on] of [
      [0, 0, head],
      [3, count - 1, tail],
    ] as const)
      if (on)
        for (let k = 0; k < 3; k++) {
          prev[i * 3 + k] = p[i * 3 + k]!;
          p[i * 3 + k] = from[o + k]! + (to[o + k]! - from[o + k]!) * part;
        }
    for (let a = 3; a < (count - 1) * 3; a++) {
      const d = ((p[a - 3]! + p[a + 3]!) / 2 - p[a]!) * BEND;
      p[a] = p[a]! + d;
      prev[a] = prev[a]! + d;
    }
    const link = rest / (count - 1);
    /* both ways in turn, so that a correction runs the whole length */
    for (let n = 0; n < PASSES; n++)
      if (n % 2) for (let i = count - 2; i >= 0; i--) tighten(i, link);
      else for (let i = 0; i < count - 1; i++) tighten(i, link);
    if (near.length) for (let i = first; i < last; i++) collide(i * 3);
  }

  return {
    get count() {
      return count;
    },
    get rest() {
      return rest;
    },
    set rest(v: number) {
      rest = Math.max(0.01, v);
    },
    /** lays it straight from `a` to `b`; `vb`: the speed of its far end, shared out along it. `pinB`: both ends held */
    lay(a: THREE.Vector3, b: THREE.Vector3, points: number, pinB: boolean, vb?: THREE.Vector3) {
      count = Math.max(3, Math.min(THREAD_POINTS, points));
      head = true;
      tail = pinB;
      owed = 0;
      near.length = 0;
      pin(from, 0, a);
      pin(to, 0, a);
      pin(from, 3, b);
      pin(to, 3, b);
      const x = b.x - a.x,
        y = b.y - a.y,
        z = b.z - a.z,
        length = Math.sqrt(x * x + y * y + z * z);
      rest = Math.max(0.01, length);
      /* a line driven back at its pin would fold up: only the swing across it is kept */
      const out = vb && length > 1e-6 ? (vb.x * x + vb.y * y + vb.z * z) / (length * length) : 0,
        vx = vb ? vb.x - x * out : 0,
        vy = vb ? vb.y - y * out : 0,
        vz = vb ? vb.z - z * out : 0;
      for (let i = 0; i < count; i++) {
        const f = i / (count - 1),
          o = i * 3;
        p[o] = a.x + x * f;
        p[o + 1] = a.y + y * f;
        p[o + 2] = a.z + z * f;
        prev[o] = p[o]! - vx * f * THREAD_STEP;
        prev[o + 1] = p[o + 1]! - vy * f * THREAD_STEP;
        prev[o + 2] = p[o + 2]! - vz * f * THREAD_STEP;
      }
    },
    /** where the held ends are now */
    hold(a: THREE.Vector3, b?: THREE.Vector3) {
      pin(to, 0, a);
      if (b) pin(to, 3, b);
    },
    /** the boxes it can strike: those near its pin, as far as it reaches */
    solids(boxes: readonly Solid[]) {
      near.length = 0;
      const x = to[0]!,
        z = to[2]!;
      for (const box of boxes) {
        const [bx, bz, w, d] = box as [number, number, number, number];
        if (Math.abs(bx - x) - w / 2 > rest || Math.abs(bz - z) - d / 2 > rest) continue;
        near.push(box);
        if (near.length >= NEAR) break;
      }
    },
    step(dt: number, wind: Air = STILL) {
      owed += Math.min(dt, 0.1);
      const steps = Math.floor((owed + 1e-9) / THREAD_STEP);
      if (!steps) return;
      for (let j = 1; j <= steps; j++) sub(j / steps, wind);
      owed -= steps * THREAD_STEP;
      from.set(to);
    },
    /** draws it toward the straight line between its ends, `k` 0 to 1: a rope under load is straight */
    stiffen(a: THREE.Vector3, b: THREE.Vector3, k: number) {
      if (k <= 0) return;
      for (let i = 0; i < count; i++) {
        const f = i / (count - 1),
          o = i * 3;
        for (let c = 0; c < 3; c++) {
          const on = c === 0 ? a.x + (b.x - a.x) * f : c === 1 ? a.y + (b.y - a.y) * f : a.z + (b.z - a.z) * f;
          p[o + c] = p[o + c]! + (on - p[o + c]!) * k;
          prev[o + c] = prev[o + c]! + (on - prev[o + c]!) * k;
        }
      }
    },
    /** point `i` (0 is the pin), eased between the last two sub-steps */
    read(i: number, into: THREE.Vector3) {
      const a = i * 3,
        t = Math.max(0, Math.min(1, owed / THREAD_STEP));
      return into.set(
        prev[a]! + (p[a]! - prev[a]!) * t,
        prev[a + 1]! + (p[a + 1]! - prev[a + 1]!) * t,
        prev[a + 2]! + (p[a + 2]! - prev[a + 2]!) * t,
      );
    },
  };
}
