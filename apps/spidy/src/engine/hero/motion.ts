import * as THREE from 'three';
import {POSES, type Pose} from '@/engine/hero/poses';

/* what makes him move like a body instead of a machine: curves that flow through poses, joints on springs, feet that step */

/** a pose seen as plain numbers and short lists */
type Channels = Record<string, number | number[]>;
const channels = (p: Pose) => p as unknown as Channels;
const SAMPLE = channels(POSES.coil),
  KEYS = Object.keys(SAMPLE);
/* where every pose channel lives in one flat list of numbers */
const SPAN: Record<string, [number, number]> = {};
let SIZE = 0;
for (const k of KEYS) {
  const v = SAMPLE[k],
    n = typeof v === 'number' ? 1 : v.length;
  SPAN[k] = [SIZE, n];
  SIZE += n;
}
const flat = (p: Pose, out = new Float64Array(SIZE)) => {
  for (const k of KEYS) {
    const [o, n] = SPAN[k],
      v = channels(p)[k];
    if (typeof v === 'number') out[o] = v;
    else for (let i = 0; i < n; i++) out[o + i] = v[i];
  }
  return out;
};
const unflat = (a: Float64Array, out: Pose) => {
  const to = channels(out);
  for (const k of KEYS) {
    const [o, n] = SPAN[k];
    if (typeof SAMPLE[k] === 'number') to[k] = a[o];
    else {
      const v = (to[k] ||= new Array(n)) as number[];
      for (let i = 0; i < n; i++) v[i] = a[o + i];
    }
  }
  return out;
};

/* a curve through timed keys. It keeps moving through a key when the next one lies further the same way, and never overshoots */
const slope = (a: number, b: number) => (a * b <= 0 ? 0 : (2 * a * b) / (a + b));
function curve(t: number, times: number[], at: (i: number) => number, i: number) {
  const n = times.length,
    h = times[i + 1] - times[i],
    y0 = at(i),
    y1 = at(i + 1),
    d = (y1 - y0) / h;
  const before = i > 0 ? (y0 - at(i - 1)) / (times[i] - times[i - 1]) : d,
    after = i < n - 2 ? (at(i + 2) - y1) / (times[i + 2] - times[i + 1]) : d;
  const m0 = slope(before, d) * h,
    m1 = slope(d, after) * h,
    q = Math.max(0, Math.min(1, (t - times[i]) / h)),
    q2 = q * q,
    q3 = q2 * q;
  return y0 * (2 * q3 - 3 * q2 + 1) + m0 * (q3 - 2 * q2 + q) + y1 * (3 * q2 - 2 * q3) + m1 * (q3 - q2);
}
const seek = (times: number[], t: number) => {
  let i = 0;
  while (i < times.length - 2 && t >= times[i + 1]) i++;
  return i;
};

/** timed poses, plus an optional extra number per key such as a body turn */
export function track(list: [number, Pose, number?][]) {
  const times = list.map(k => k[0]),
    rows = list.map(k => flat(k[1])),
    extra = list.map(k => k[2] || 0),
    tmp = new Float64Array(SIZE);
  return (t: number, out: Pose) => {
    const i = seek(times, t);
    for (let c = 0; c < SIZE; c++) tmp[c] = curve(t, times, k => rows[k][c], i);
    unflat(tmp, out);
    return curve(t, times, k => extra[k], i);
  };
}

/* [swings per second, damping]: the hips lead, the chest follows, the head and hands arrive last and settle */
const AIR: Record<string, [number, number]> = {
  hips: [3.8, 0.72],
  hr: [4.2, 0.85],
  sp: [3.7, 0.75],
  ch: [3.2, 0.66],
  hd: [3.3, 0.78],
  lh: [3.3, 0.6],
  rh: [3.5, 0.6],
  le: [4, 1],
  re: [4, 1],
  lf: [3.6, 0.66],
  rf: [3.9, 0.66],
  lk: [4, 1],
  rk: [4, 1],
  lfp: [3.4, 0.62],
  rfp: [3.4, 0.62],
  webL: [8, 1],
  webR: [8, 1],
  clasp: [6, 1],
  claspL: [6, 1],
  soleL: [6, 1],
  soleR: [6, 1],
  palms: [5, 1],
};
export function springs() {
  const x = new Float64Array(SIZE),
    v = new Float64Array(SIZE),
    goal = new Float64Array(SIZE);
  return {
    values: () => x,
    reset(p: Pose) {
      flat(p, x);
      v.fill(0);
    },
    /** a sudden push on one channel, in units per second */
    kick(k: string, i: number, amount: number) {
      v[SPAN[k][0] + i] += amount;
    },
    update(p: Pose, dt: number, quick: number, grounded: boolean, out: Pose) {
      flat(p, goal);
      const steps = Math.max(1, Math.ceil(dt * 150)),
        h = dt / steps;
      for (const k of KEYS) {
        const [o, n] = SPAN[k],
          foot = grounded && (k === 'lf' || k === 'rf'),
          w = (foot ? 7 : AIR[k][0]) * quick * Math.PI * 2,
          z = foot ? 1 : AIR[k][1];
        for (let c = o; c < o + n; c++)
          for (let s = 0; s < steps; s++) {
            /* solved for the end of the step, so it stays calm at any frame rate */
            v[c] = (v[c] + h * w * w * (goal[c] - x[c])) / (1 + 2 * h * z * w + h * h * w * w);
            x[c] += h * v[c];
          }
      }
      return unflat(x, out);
    },
  };
}

/* slow wandering value between -1 and 1 that never visibly repeats */
export const drift = (t: number, seed: number) =>
  (Math.sin(t * 0.61 + seed * 4.1) + Math.sin(t * 0.97 + seed * 7.3) * 0.7 + Math.sin(t * 1.73 + seed * 2.9) * 0.35) /
  2.05;

/** quick looks around with pauses in between, in degrees */
export function glances() {
  let next = 0,
    yaw = 0,
    pitch = 0;
  return (t: number) => {
    if (t > next || next - t > 9) {
      const rest = Math.random() < 0.4;
      yaw = rest ? 0 : (Math.random() - 0.5) * 58;
      pitch = rest ? 0 : (Math.random() - 0.6) * 18;
      next = t + 1.3 + Math.random() * 2.8;
    }
    return [yaw, pitch];
  };
}

/** Feet stay where they were put. When the body has moved too far from one, that foot is lifted and set down again */
export function footing(scale: number) {
  const make = () => ({pos: new THREE.Vector3(), from: new THREE.Vector3(), yaw: 0, yaw0: 0, t: 1, on: 0, air: 0});
  const feet = [make(), make()],
    want = [new THREE.Vector3(), new THREE.Vector3()],
    inv = new THREE.Quaternion(),
    local = new THREE.Vector3();
  const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)),
    D = Math.PI / 180,
    STEP = 0.2,
    STROLL = 0.32;
  let landed = false;
  return {
    /** he has just come down: hold the feet from the first frame */
    touch() {
      landed = true;
    },
    /** the floor under them has moved */
    ride(by: THREE.Vector3) {
      feet.forEach(f => {
        f.pos.add(by);
        f.from.add(by);
      });
    },
    release() {
      feet.forEach(f => {
        f.on = 0;
        f.air = 0;
        f.t = 1;
      });
    },
    /** `target` is the pose he is heading for, `out` the pose about to be drawn */
    update(
      target: Pose,
      out: Pose,
      pos: THREE.Vector3,
      rot: THREE.Quaternion,
      yaw: number,
      dt: number,
      calm = 0,
      air?: (k: 'L' | 'R') => number,
      /** no new steps: he is pushing off */ stay = false,
    ) {
      inv.copy(rot).invert();
      const names = [
        ['lf', 'lfp'],
        ['rf', 'rfp'],
      ] as const;
      const miss = feet.map((f, n) => {
        const p = target[names[n][0]],
          face = yaw + target[names[n][1]][1] * D;
        want[n]
          .set(p[0] * scale, 0, p[2] * scale)
          .applyQuaternion(rot)
          .add(pos);
        if (!f.on) {
          f.pos.copy(want[n]);
          f.yaw = face;
          f.t = 1;
        }
        return Math.hypot(want[n].x - f.pos.x, want[n].z - f.pos.z) / scale + Math.abs(turn(face - f.yaw)) * 0.3;
      });
      if (landed) feet.forEach(f => (f.on = 1));
      landed = false;
      feet.forEach((f, n) => {
        const other = feet[1 - n],
          [foot, toe] = names[n],
          face = yaw + target[toe][1] * D;
        f.on = Math.min(1, f.on + dt / 0.14);
        /* a foot that is meant to be in the air (a kick, a jump) belongs to the pose, not to the floor */
        const h = air?.(n ? 'R' : 'L') ?? 0,
          held = 1 - h;
        /* it leaves from where it stood, and comes down where the pose puts it */
        const leaving = h < 1 && h > f.air;
        f.air = h;
        if (h > 0 && !leaving) {
          f.pos.copy(want[n]);
          f.yaw = face;
          f.t = 1;
        } else if (
          h === 0 &&
          !stay &&
          f.t >= 1 &&
          miss[n] > 0.13 &&
          (miss[n] > 0.6 || other.t > 0.6) &&
          miss[n] >= miss[1 - n] * (other.t < 1 ? 0 : 1)
        ) {
          f.t = 0;
          f.from.copy(f.pos);
          f.yaw0 = f.yaw;
        }
        let lift = 0;
        if (f.t < 1) {
          f.t = Math.min(1, f.t + dt / (STEP + (STROLL - STEP) * calm));
          /* up first, then across, and down on the spot */
          const c = Math.max(0, Math.min(1, (f.t - 0.1) / 0.82)),
            e = c * c * (3 - 2 * c);
          lift = Math.sin(Math.PI * f.t) ** 2 * Math.min(0.13, 0.05 + (f.from.distanceTo(want[n]) / scale) * 0.16);
          f.pos.lerpVectors(f.from, want[n], e);
          f.yaw = f.yaw0 + turn(face - f.yaw0) * e;
        }
        local.copy(f.pos).sub(pos).applyQuaternion(inv).divideScalar(scale);
        const p = out[foot],
          w = f.on * held;
        p[0] += (local.x - p[0]) * w;
        p[2] += (local.z - p[2]) * w;
        p[1] = Math.max(0.085, p[1]) + lift;
        out[toe][1] += (turn(f.yaw - yaw) / D - out[toe][1]) * w;
        out[toe][0] += lift * 190;
      });
    },
  };
}

/** Takes the jump out of a hand-over: when something else begins to say where his feet are (the floor, or the pose
    again), they go there from where they are, at the speed they have, and settle without a jolt */
export function handover(channels: readonly (keyof Pose)[]) {
  const size = channels.length * 3,
    shown = new Float64Array(size),
    speed = new Float64Array(size),
    left = new Float64Array(size),
    push = new Float64Array(size);
  let t = 0,
    /** how quickly it fades, 0 when there is nothing left */ quick = 0,
    known = false;
  return {
    clear() {
      known = false;
      quick = 0;
    },
    /** `over`: seconds the feet take, when they change hands in this picture */
    update(out: Pose, dt: number, over: number | null) {
      if (over !== null && known) {
        t = 0;
        quick = 5 / over;
        channels.forEach((k, n) => {
          for (let i = 0; i < 3; i++) {
            const c = n * 3 + i;
            left[c] = shown[c] - (out[k] as number[])[i]!;
            push[c] = Math.max(-6, Math.min(6, speed[c]!)) + quick * left[c];
          }
        });
      }
      t += dt;
      if (quick * t > 9) quick = 0;
      const now = quick ? Math.exp(-quick * t) : 0;
      channels.forEach((k, n) => {
        const p = out[k] as number[];
        for (let i = 0; i < 3; i++) {
          const c = n * 3 + i;
          if (now) p[i] += (left[c] + push[c] * t) * now;
          speed[c] = known ? (p[i] - shown[c]) / dt : 0;
          shown[c] = p[i];
        }
      });
      known = true;
    },
  };
}
