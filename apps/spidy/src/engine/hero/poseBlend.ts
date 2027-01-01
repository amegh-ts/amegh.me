import type {Vec3} from '@/engine/lib/math';
import {POSES, REST_POSE, type Pose, type PoseName} from './poses';

/* in-between poses and mirrored ones */
const KEYS = Object.keys(REST_POSE) as (keyof Pose)[];
/* hands travel around the shoulder in an arc, never straight through the body */
const joint = (p: Pose, s: number): Vec3 => {
  const a = ((p.hr[0] + p.sp[0] * 0.8 + p.ch[0] * 0.5) * Math.PI) / 180;
  return [p.hips[0] + s * 0.2, p.hips[1] + 0.48 * Math.cos(a), p.hips[2] + 0.48 * Math.sin(a)];
};
function swingArm(a: Vec3, b: Vec3, A: Pose, B: Pose, t: number, s: number, out: Vec3) {
  const p = joint(A, s),
    q = joint(B, s),
    u = a.map((v, i) => v - p[i]),
    w = b.map((v, i) => v - q[i]),
    lu = Math.hypot(...u),
    lw = Math.hypot(...w);
  if ((u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) / (lu * lw) < -0.6) return;
  const d = u.map((v, i) => (v / lu) * (1 - t) + (w[i] / lw) * t),
    l = Math.hypot(...d),
    r = lu + (lw - lu) * t;
  for (let i = 0; i < 3; i++) out[i] = p[i] + (q[i] - p[i]) * t + (d[i] / l) * r;
}
export function mix(a: Pose, b: Pose, t: number, out: Pose = {} as Pose): Pose {
  for (const k of KEYS) {
    const x = a[k],
      y = b[k],
      /* keys hold a number or a short list; the same key has the same shape in every pose */
      to = out as unknown as Record<string, number | number[]>;
    if (typeof x === 'number') to[k] = x + ((y as number) - x) * t;
    else {
      const o = (to[k] ||= new Array(x.length)) as number[],
        z = y as number[];
      for (let i = 0; i < x.length; i++) o[i] = x[i] + (z[i] - x[i]) * t;
    }
  }
  if (t > 0 && t < 1 && a !== out && b !== out) {
    swingArm(a.lh, b.lh, a, b, t, 1, out.lh);
    swingArm(a.rh, b.rh, a, b, t, -1, out.rh);
  }
  return out;
}

const flip = ([x, y, z]: Vec3): Vec3 => [-x, y, z];
/* swap left and right */
export function mirror(p: Pose, out: Pose = {} as Pose): Pose {
  for (const [a, b] of [
    ['lh', 'rh'],
    ['le', 're'],
    ['lf', 'rf'],
    ['lk', 'rk'],
  ] as const) {
    out[a] = flip(p[b]);
    out[b] = flip(p[a]);
  }
  out.lfp = [p.rfp[0], -p.rfp[1]];
  out.rfp = [p.lfp[0], -p.lfp[1]];
  out.hips = flip(p.hips);
  for (const k of ['hr', 'sp', 'ch', 'hd'] as const) out[k] = [p[k][0], -p[k][1], -p[k][2]];
  out.webL = p.webR;
  out.webR = p.webL;
  out.clasp = p.clasp;
  out.claspL = p.claspL;
  out.soleL = p.soleR;
  out.soleR = p.soleL;
  out.palms = p.palms;
  return out;
}

/** every pose for the other hand */
export const MIRRORED = Object.fromEntries(Object.entries(POSES).map(([name, pose]) => [name, mirror(pose)])) as Record<
  PoseName,
  Pose
>;
