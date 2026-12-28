/* the physics of one web line, the same from the moment it leaves his wrist until it has fallen away: a row of points
   with weight, joined by silk that gives a little under load and folds freely. Slack it bellies, blown back by
   the air it is dragged through; loaded it is drawn straight and hums; let go, what it was stretched by flings it back.

   The pull in all its links is solved together (one tridiagonal system per step), so the load runs the whole length at
   once and the line is as stiff as silk, not as rubber. Plain numbers in typed arrays: nothing is made while it runs */
import type * as THREE from 'three';
import type {Solid} from '@/engine/core/types';

export const CORD_POINTS = 24;
/** seconds of one step: a load is a sharp thing, and a coarse step would round it off */
export const CORD_STEP = 1 / 480;
/** units a second squared. A city unit is 0.59 m, and he flies at about twice life's pace */
export const CORD_GRAVITY = 34;
/** how far silk is stretched by the hardest pull he puts on it */
export const GIVE = 0.02;
/** speed of a wave along a line under that pull, units a second, and with it how stiff the silk is for its weight */
const WAVE = 250,
  STIFF = (WAVE * WAVE) / GIVE,
  /** air: what holds a thread back across its length, by the square of its speed, and along it */
  ACROSS = 0.16,
  ALONG = 0.012,
  /** how fast neighbours lose their speed against each other, a second: kills the hum, not the swing */
  HUSH = 26,
  /** how unwilling it is to fold */
  BEND = 260,
  /** how far off a wall it lies, and the share of its slide it keeps each step */
  LIFT = 0.05,
  GRIP = 0.985,
  /** boxes looked at for one line */
  NEAR = 8,
  FASTEST = 260;

export interface Air {
  x: number;
  y: number;
  z: number;
}
const STILL: Air = {x: 0, y: 0, z: 0};

/** point 0 is the end in his hand, the last one the end that sticks */
export function makeCord() {
  const N = CORD_POINTS,
    p = new Float64Array(N * 3),
    was = new Float64Array(N * 3),
    v = new Float64Array(N * 3),
    /* both ends: where they were at the last frame, where they are wanted now */
    from = new Float64Array(6),
    to = new Float64Array(6),
    /* the links: direction, how far too long, the pull found, and the solver's own row */
    way = new Float64Array(N * 3),
    over = new Float64Array(N),
    pull = new Float64Array(N),
    row = new Float64Array(N),
    near: Solid[] = [];
  let count = 2,
    rest = 1,
    goal = 1,
    owed = 0,
    step_ = CORD_STEP,
    hand = true,
    tip = true;

  const put = (at: Float64Array, o: number, q: THREE.Vector3) => {
    at[o] = q.x;
    at[o + 1] = q.y;
    at[o + 2] = q.z;
  };

  /** all pulls at once. A link holds its length both ways: one that may shorten freely crumples without end, and the
      line never settles. What is too long folds between the points instead */
  function solve(link: number, h: number) {
    const last = count - 1,
      /* every point weighs what its stretch of line does */
      w = 1 / link,
      give = link / STIFF / (h * h),
      wh = hand ? 0 : 2 * w,
      wt = tip ? 0 : 2 * w;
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
    let before = 0;
    for (let i = 0; i < last; i++) {
      const a = i * 3,
        self = (i ? w : wh) + (i + 1 < last ? w : wt) + give,
        up = i + 1 < last ? -w * (way[a]! * way[a + 3]! + way[a + 1]! * way[a + 4]! + way[a + 2]! * way[a + 5]!) : 0,
        down = i > 0 ? -w * (way[a]! * way[a - 3]! + way[a + 1]! * way[a - 2]! + way[a + 2]! * way[a - 1]!) : 0,
        m = self - down * (i > 0 ? row[i - 1]! : 0);
      row[i] = up / m;
      before = (over[i]! - down * before) / m;
      pull[i] = before;
    }
    for (let i = last - 2; i >= 0; i--) pull[i] = pull[i]! - row[i]! * pull[i + 1]!;
    for (let i = 0; i < last; i++) {
      const a = i * 3,
        k = pull[i]!,
        ka = k * (i ? w : wh),
        kb = k * (i + 1 < last ? w : wt);
      for (let c = 0; c < 3; c++) {
        p[a + c] = p[a + c]! + way[a + c]! * ka;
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

  /** `part`: how much of this frame's way the ends have made */
  function sub(h: number, part: number, wind: Air) {
    const last = count - 1,
      link = Math.max(0.02, (rest + (goal - rest) * part) / last),
      first = hand ? 1 : 0,
      end = tip ? last : count,
      hush = Math.min(0.45, HUSH * h);
    /* a second pass over the speeds: neighbours calm each other */
    for (let i = Math.max(1, first); i < Math.min(last, end); i++) {
      const a = i * 3;
      for (let c = 0; c < 3; c++) {
        const o = a + c;
        v[o] = v[o]! + ((v[o - 3]! + v[o + 3]!) / 2 - v[o]!) * hush + ((p[o - 3]! + p[o + 3]!) / 2 - p[o]!) * BEND * h;
      }
    }
    for (let i = first; i < end; i++) {
      const a = i * 3,
        l = Math.max(0, i - 1) * 3,
        r = Math.min(last, i + 1) * 3;
      let tx = p[r]! - p[l]!,
        ty = p[r + 1]! - p[l + 1]!,
        tz = p[r + 2]! - p[l + 2]!;
      const n = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1;
      tx /= n;
      ty /= n;
      tz /= n;
      /* the air past it, split into what runs along the thread and what strikes it broadside */
      const ax = wind.x - v[a]!,
        ay = wind.y - v[a + 1]!,
        az = wind.z - v[a + 2]!,
        on = ax * tx + ay * ty + az * tz,
        cx = ax - tx * on,
        cy = ay - ty * on,
        cz = az - tz * on,
        broad = Math.sqrt(cx * cx + cy * cy + cz * cz),
        k = (ACROSS * broad * h) / (1 + ACROSS * broad * h),
        j = (ALONG * Math.abs(on) * h) / (1 + ALONG * Math.abs(on) * h);
      let x = v[a]! + cx * k + tx * on * j,
        y = v[a + 1]! + cy * k + ty * on * j - CORD_GRAVITY * h,
        z = v[a + 2]! + cz * k + tz * on * j;
      const speed = Math.sqrt(x * x + y * y + z * z);
      if (speed > FASTEST) {
        const cut = FASTEST / speed;
        x *= cut;
        y *= cut;
        z *= cut;
      }
      was[a] = p[a]!;
      was[a + 1] = p[a + 1]!;
      was[a + 2] = p[a + 2]!;
      p[a] = p[a]! + x * h;
      p[a + 1] = p[a + 1]! + y * h;
      p[a + 2] = p[a + 2]! + z * h;
    }
    for (let e = 0; e < 2; e++) {
      if (!(e ? tip : hand)) continue;
      const a = e ? last * 3 : 0;
      for (let c = 0; c < 3; c++) {
        was[a + c] = p[a + c]!;
        p[a + c] = from[e * 3 + c]! + (to[e * 3 + c]! - from[e * 3 + c]!) * part;
      }
    }
    solve(link, h);
    if (near.length) for (let i = first; i < end; i++) collide(i * 3);
    for (let o = 0; o < count * 3; o++) v[o] = (p[o]! - was[o]!) / h;
  }

  return {
    get count() {
      return count;
    },
    /** its length with no load on it. A new one is reached over the next frame */
    get rest() {
      return goal;
    },
    set rest(n: number) {
      goal = Math.max(0.05, n);
    },
    /** lies straight from `a` to `b`, both held. `coarse`: fewer points and steps, for phones. `stir`: units a second
        of side to side it starts with, as a web that comes spinning off a wrist does */
    lay(a: THREE.Vector3, b: THREE.Vector3, coarse = false, stir = 0, seed = 0) {
      count = coarse ? 14 : N;
      step_ = coarse ? CORD_STEP * 2 : CORD_STEP;
      hand = tip = true;
      owed = 0;
      near.length = 0;
      put(from, 0, a);
      put(from, 3, b);
      to.set(from);
      const x = b.x - a.x,
        y = b.y - a.y,
        z = b.z - a.z,
        long = Math.sqrt(x * x + y * y + z * z);
      rest = goal = Math.max(0.05, long);
      for (let i = 0; i < count; i++) {
        const f = i / (count - 1),
          o = i * 3,
          s = stir * Math.sin(Math.PI * Math.min(1, f * 1.15)),
          q = f * 11 + seed;
        p[o] = was[o] = a.x + x * f;
        p[o + 1] = was[o + 1] = a.y + y * f;
        p[o + 2] = was[o + 2] = a.z + z * f;
        v[o] = s * Math.sin(q);
        v[o + 1] = s * Math.sin(q * 1.37 + 2);
        v[o + 2] = s * Math.cos(q * 0.9);
      }
    },
    /** where the held ends are to be at the end of the next frame */
    hold(a: THREE.Vector3, b?: THREE.Vector3) {
      put(to, 0, a);
      if (b) put(to, 3, b);
    },
    /** nothing holds this end any more. It goes on with the speed it has, and with `flick` units a second of the twist
        his fingers gave it */
    free(end: 'hand' | 'tip', flick = 0) {
      for (let i = 0; flick && i < count - 1; i++) {
        const f = i / (count - 1),
          s = flick * (1 - f) ** 2;
        v[i * 3] = v[i * 3]! + s * Math.sin(f * 13);
        v[i * 3 + 1] = v[i * 3 + 1]! + s * 0.5 * Math.cos(f * 9);
        v[i * 3 + 2] = v[i * 3 + 2]! + s * Math.cos(f * 13);
      }
      if (end === 'hand') hand = false;
      else tip = false;
      rest = goal;
    },
    /** the boxes it can strike: those near its far end, as far as it reaches */
    solids(boxes: readonly Solid[]) {
      near.length = 0;
      const o = (count - 1) * 3,
        x = p[o]!,
        z = p[o + 2]!;
      for (const box of boxes) {
        const [bx, bz, w, d] = box as [number, number, number, number];
        if (Math.abs(bx - x) - w / 2 > goal || Math.abs(bz - z) - d / 2 > goal) continue;
        near.push(box);
        if (near.length >= NEAR) break;
      }
    },
    step(dt: number, wind: Air = STILL) {
      owed += Math.min(dt, 0.1);
      const steps = Math.floor((owed + 1e-9) / step_);
      if (!steps) return;
      for (let j = 1; j <= steps; j++) sub(step_, j / steps, wind);
      owed -= steps * step_;
      from.set(to);
      rest = goal;
    },
    /** point `i`, eased between the last two steps */
    read(i: number, into: THREE.Vector3) {
      const a = i * 3,
        /* a held end is where the hand is */
        t = (i === 0 && hand) || (i === count - 1 && tip) ? 1 : Math.max(0, Math.min(1, owed / step_)) || 1;
      return into.set(
        was[a]! + (p[a]! - was[a]!) * t,
        was[a + 1]! + (p[a + 1]! - was[a + 1]!) * t,
        was[a + 2]! + (p[a + 2]! - was[a + 2]!) * t,
      );
    },
  };
}
export type Cord = ReturnType<typeof makeCord>;
