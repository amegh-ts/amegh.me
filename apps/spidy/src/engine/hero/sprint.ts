import {mix} from './poseBlend';
import {POSES, type Pose} from './poses';

const runner = {} as Pose;
/** full sprint, body upright against whatever he runs on. One turn of `a` is two steps */
export function sprint(a: number) {
  const o = mix(POSES.trail, POSES.trail, 0, runner),
    s = Math.sin(a),
    c = Math.cos(a);
  o.hips = [0, 0.93 + 0.05 * Math.cos(a * 2), 0.02];
  o.hr = [14, -10 * c, 0];
  o.sp = [10, 8 * c, 0];
  o.ch = [4, 12 * c, 0];
  o.hd = [-16, -8 * c, 0];
  for (const [foot, knee, toe, n, q] of [
    ['lf', 'lk', 'lfp', 1, 1],
    ['rf', 'rk', 'rfp', -1, -1],
  ] as const) {
    const z = c * q,
      up = Math.max(0, -s * q);
    o[foot] = [n * 0.1, 0.1 + 0.46 * up + 0.1 * Math.max(0, -z), 0.5 * z];
    o[knee] = [n * 0.15, 0.2, 1];
    o[toe] = [z < 0 ? -z * 46 + 20 * up : -z * 14, n * 5];
  }
  for (const [hand, elbow, n, q] of [
    ['lh', 'le', 1, -1],
    ['rh', 're', -1, 1],
  ] as const) {
    const z = c * q;
    o[hand] = [n * (0.34 - 0.1 * Math.max(0, z)), 1.14 + 0.24 * z, 0.06 + 0.42 * z];
    o[elbow] = [n * 0.6, -0.1, -1];
  }
  return o;
}
