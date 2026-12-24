/* between two stops: where he is on the leg, how he leans, which threads carry him */
import type {Engine} from '@/engine/core/engine';
import {hangs} from '@/engine/core/state';
import {mix} from '@/engine/hero/poseBlend';
import type {Pose} from '@/engine/hero/poses';
import {sprint} from '@/engine/hero/sprint';
import {clamp, lerpAngle, smoothstep as ss, V} from '@/engine/lib/math';
import {HANG_LENGTH} from '@/engine/hero/grounded';
import {lean} from './lean';
import {HIP, LEAN, RUN} from './leg';
import {makePoseLines} from './poseLine';

export function makeAirborne(e: Engine) {
  const {trip: s, motion: m, legs, places, threads, stopYaw} = e,
    poseLine = makePoseLines(legs, places),
    blend = {} as Pose,
    spot = V(),
    anchor = V();

  return () => {
    const {leg, tau, dir} = s,
      {target, held, center} = m,
      l = legs[leg],
      o = l.at(tau, center),
      back = dir < 0,
      p = back ? 1 - o.p : o.p,
      seg = back ? 4 - o.seg : o.seg,
      from = back ? leg + 1 : leg,
      to = back ? leg : leg + 1,
      flying = (leg + (back ? 1 : 0)) % 2;
    m.shown = leg + clamp(tau / l.T, 0.001, 0.999);
    m.heading.copy(l.F).multiplyScalar(dir);
    const head = Math.atan2(m.heading.x, m.heading.z),
      nth = (n: number) => (back ? 1 - n : n);
    /** his lean at the moment a thread is caught or let go */
    const boundary = (n: number, end: boolean) => {
      l.at(l.ends[nth(n) * 2 + (end !== back ? 1 : 0)], spot);
      return lean(spot, l.anchors[nth(n)], m.heading);
    };

    m.yaw = head;
    if (seg % 2) [m.pitch, m.roll] = lean(center, l.anchors[nth((seg - 1) / 2)], m.heading);
    else {
      const n = seg / 2,
        a = n ? boundary(n - 1, true) : [0, 0],
        b = n < 2 ? boundary(n, false) : [0, 0],
        spin = (n === 1 && !flying) || (n === 2 && flying) ? -Math.PI * 2 : 0,
        q = ss(0, spin ? 0.8 : 1, p) * 0.6 + clamp(p / (spin ? 0.8 : 1)) * 0.4;
      m.pitch = a[0] + (b[0] + spin - a[0]) * q;
      m.roll = a[1] + (b[1] - a[1]) * ss(0, 1, p);
      if (n === 1 && !spin) m.yaw += Math.PI * 2 * ss(0.08, 0.74, p);
      if (n === 0) m.yaw = lerpAngle(stopYaw(from), head, 0.75 + 0.25 * ss(0, 0.3, p));
      if (n === 2) m.yaw = lerpAngle(head, stopYaw(to), ss(0.35, 1, p));
    }

    /* two threads: shot before the catch, taut through the swing, falling away after release */
    const clock = back ? l.T - tau : tau,
      mark = (k: number) => (back ? l.T - l.ends[3 - k] : l.ends[k]);
    poseLine(leg, back)(clock, target);
    for (const n of [0, 1]) {
      const t0 = mark(n * 2),
        t1 = mark(n * 2 + 1),
        hand = l.sides[nth(n)] * dir > 0 ? 'L' : 'R',
        end = l.anchors[nth(n)];
      if (clock <= t0 - 0.34 || clock >= t1 + 0.5 || (l.wall && nth(n) === 0)) continue;
      if (clock <= t1 + 0.1) {
        const h = held[hand];
        h.w = Math.max(h.w, ss(t0 - 0.36, t0 - 0.16, clock) * (1 - ss(t1, t1 + 0.1, clock)));
        h.to = end;
        h.sign = 1 - ss(t0 - 0.05, t0 + 0.07, clock);
      }
      if (clock > t1) threads.use(n, {hand: null, end, f: 1, fall: (clock - t1) / 0.5});
      else if (clock > t0 - 0.24)
        threads.use(n, {hand, end, f: clamp((clock - t0 + 0.24) / 0.18), slack: 1 - ss(t0 - 0.08, t0 + 0.05, clock)});
    }
    if (hangs(places[to])) {
      const k = ss(l.T - 0.25, l.T, clock);
      if (k > 0) {
        const z = places[to].position;
        held.R.w = Math.max(held.R.w, k);
        held.R.to = anchor.set(z[0], z[1] + HIP + HANG_LENGTH, z[2]);
        const first = threads.used(0);
        if (!first || first.fall) threads.use(0, {hand: 'R', end: anchor, f: k});
      }
    }

    m.hug = o.near;
    if (o.wall > 0) {
      m.sprint = o.wall;
      /* body stands out from the wall, feet on it; two and a half strides along it */
      m.roll += (LEAN * l.wall!.side * Math.sign(m.heading.z) - m.roll) * m.sprint;
      if (Math.abs(m.pitch) > Math.PI) m.pitch += Math.PI * 2;
      m.pitch += (-0.04 - m.pitch) * m.sprint;
      m.yaw = lerpAngle(m.yaw, head, m.sprint);
      mix(target, target, 0, blend);
      mix(blend, sprint((back ? RUN[1] - tau : tau - RUN[0]) * Math.PI * 2 * 2.5), m.sprint, target);
    }
    m.air = ss(0, 1, tau) * ss(0, 1.15, l.T - tau);
    l.at(tau + 0.02, spot);
    m.speed = spot.distanceTo(center) / 0.02;
  };
}
