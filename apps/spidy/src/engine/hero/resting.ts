/* what he does while he waits: breath, weight moving from foot to foot, a look around, a wave */
import {reduced} from '@/app/store';
import type {Engine} from '@/engine/core/engine';
import {hangs} from '@/engine/core/state';
import {smoothstep as ss, type Vec3} from '@/engine/lib/math';
import {drift, glances} from './motion';
import {mix} from './poseBlend';
import {POSES, type Pose} from './poses';

export const push = (v: number[], x = 0, y = 0, z = 0) => {
  v[0] += x;
  v[1] += y;
  v[2] += z;
};
const pull = (v: number[], to: Vec3, w: number) => v.map((n, i) => n + (to[i] - n) * w) as Vec3;

export function makeResting(e: Engine) {
  const {trip: s, motion: m, places, scenes} = e;
  const glance = glances();

  /** never quite still */
  function alive(i: number, p: Pose, amount: number) {
    if (!amount) return;
    const {time, pointer} = s,
      a = drift(time, 1),
      b = drift(time, 2),
      c = drift(time, 3),
      seated = places[i].stance === 'seat',
      cling = places[i].stance === 'cling',
      hang = hangs(places[i]) && !cling,
      breath = Math.sin(time * 1.9) * amount;
    /* on a web hands and feet stay where they grip, only the body moves between them */
    const x = a * (hang ? 0.01 : seated ? 0.012 : 0.034) * amount,
      y = (-Math.abs(a) * 0.012 + breath * 0.006) * amount,
      z = b * 0.02 * amount;
    push(p.hips, x, y, z);
    push(p.hr, b * 1.8 * amount, c * 2.4 * amount, -a * 2.2 * amount);
    push(p.sp, 0, -c * 1.4 * amount, a * 1.6 * amount);
    push(p.ch, b * 1.4 * amount, a * 2.6 * amount, a * 1.2 * amount);
    /* free hands ride along with the chest; hands on the ground stay */
    for (const [k, q] of [
      ['lh', 4],
      ['rh', 5],
    ] as const)
      if (!cling && p[k][1] > 0.2)
        push(
          p[k],
          x * 1.2 + drift(time, q) * 0.014 * amount,
          y * 1.6 + breath * 0.007,
          z * 1.4 + drift(time, q + 3) * 0.018 * amount,
        );
    if (!hang && !scenes[i].performer?.active) {
      const [gy, gp] = glance(time),
        w = amount * (1 - Math.min(0.7, Math.hypot(pointer.sx, pointer.sy) * 0.5));
      p.hd[1] += gy * w * 0.8;
      p.hd[0] += gp * w;
      p.ch[1] += gy * w * 0.16;
    }
    /* legs that hang swing on their own */
    if (seated) {
      p.lf[2] += Math.sin(time * 1.7) * 0.075 * amount;
      p.lf[0] += c * 0.02;
      p.lfp[0] += Math.cos(time * 1.7) * 9 * amount;
    }
    if (hang) {
      const l = Math.sin(time * 1.15),
        q = Math.sin(time * 1.15 - 0.9);
      push(p.lf, c * 0.02, q * 0.03, l * 0.06);
      push(p.rf, c * 0.02, -l * 0.03, -q * 0.06);
      p.lfp[0] += q * 8;
      p.rfp[0] -= l * 8;
      p.hd[1] += glance(time)[0] * 0.35;
    }
  }

  /** the stop's own pose. Returns how far a performer turns his body, in degrees */
  function stopPose(i: number, out: Pose) {
    const {since, time} = s,
      place = places[i],
      performer = scenes[i].performer,
      first = POSES[place.pose],
      p = mix(first, first, 0, out);
    if (reduced) return 0;
    let turn = 0;
    if (place.threadPlay && place.rest) {
      /* he soon stands up and pulls a thread tight between his fists. From then on he stays on his feet:
         everything he does here begins and ends standing */
      m.taut = ss(2, 3, since);
      if (m.taut > 0) mix(first, POSES[place.rest], m.taut, p);
      /* the yo-yo comes home: left hand open and down, right one gives it a pull, eyes on it */
      const k = ss(0, 1, m.letGo) * m.taut;
      p.lh = pull(p.lh, [0.4, 0.98, 0.2], k);
      p.le = pull(p.le, [0.9, -0.2, -0.7], k);
      p.webL *= 1 - k;
      p.hd[1] -= 20 * k;
      p.hd[0] += 7 * k;
      p.rh[1] += 0.09 * m.tug;
      p.ch[2] -= 2 * m.tug;
    } else if (place.rest) {
      const q = Math.max(0, since - (place.waves ? 4.5 : 0)) % 10.5,
        k = ss(3.4, 4.5, q) * (1 - ss(8, 9.2, q));
      if (k > 0) mix(first, POSES[place.rest], k, p);
    }
    if (performer) turn = performer.pose(p);
    if (place.waves) {
      const w = ss(2, 2.6, since) * (1 - ss(4.4, 5.1, since)),
        wag = Math.sin(time * 9);
      p.rh = pull(p.rh, [-0.6 + wag * 0.11, 1.3 - Math.abs(wag) * 0.03, 0.12], w);
      p.re = pull(p.re, [-1, -0.4, -0.2], w);
      p.ch[2] += (4 + wag * 1.5) * w;
      p.hd[2] += 6 * w;
    }
    e.idle.apply(i, p);
    alive(
      i,
      p,
      (performer ? (performer.active ? 0.35 : 0.8) : ss(0.7, 1.8, since)) * (1 - 0.5 * s.act) * (1 - e.idle.still),
    );
    return turn;
  }
  return stopPose;
}
