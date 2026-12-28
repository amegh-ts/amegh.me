/* between two stops: where he is on the leg, how he leans, which threads carry him */
import {overWater} from '@/engine/city/layout';
import type {Engine} from '@/engine/core/engine';
import {hangs} from '@/engine/core/state';
import {mix} from '@/engine/hero/poseBlend';
import type {Pose} from '@/engine/hero/poses';
import {sprint} from '@/engine/hero/sprint';
import {clamp, lerpAngle, smoothstep as ss, V} from '@/engine/lib/math';
import {HANG_LENGTH} from '@/engine/hero/grounded';
import {wayOf} from './clock';
import {lean} from './lean';
import {HIP, LEAN, RUN} from './leg';
import {makePoseLines} from './poseLine';

/** how far from upright he is drawn on a wall: out from it, but not laid flat along it */
export const RUN_LEAN = (37 * Math.PI) / 180;

/** a smooth run from a to b that starts at rate `da` and ends at rate `db`, over 0 to 1 */
function hermite(a: number, da: number, b: number, db: number, q: number) {
  const q2 = q * q,
    q3 = q2 * q;
  return a * (2 * q3 - 3 * q2 + 1) + da * (q3 - 2 * q2 + q) + b * (3 * q2 - 2 * q3) + db * (q3 - q2);
}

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
      back = dir < 0,
      /* the path is the one he took off on. The poses follow the way it is playing */
      way = wayOf(s),
      o = l.flown(tau, way.back, center, way.turned),
      p = back ? 1 - o.p : o.p,
      seg = back ? 4 - o.seg : o.seg,
      from = back ? leg + 1 : leg,
      to = back ? leg : leg + 1,
      flying = (leg + (back ? 1 : 0)) % 2;
    m.shown = leg + clamp(tau / l.T, 0.001, 0.999);
    m.heading.copy(l.F).multiplyScalar(dir);
    const head = Math.atan2(m.heading.x, m.heading.z),
      nth = (n: number) => (back ? 1 - n : n);
    /** his lean at the moment a thread is caught or let go, and how fast it is changing then */
    const boundary = (n: number, end: boolean) => {
      const t = l.ends[nth(n) * 2 + (end !== back ? 1 : 0)],
        hold = l.anchors[nth(n)];
      l.at(t, spot);
      const angle = lean(spot, hold, m.heading);
      /* a moment further into the swing. A wall run has no line to lean on */
      l.at(t + (end ? -dir : dir) * 0.01, spot);
      const near = lean(spot, hold, m.heading),
        k = l.wall && nth(n) === 0 ? 0 : (end ? 1 : -1) / 0.01;
      return {angle, rate: [(angle[0] - near[0]) * k, (angle[1] - near[1]) * k]};
    };
    const still = {angle: [0, 0], rate: [0, 0]};

    m.yaw = head;
    if (seg % 2) [m.pitch, m.roll] = lean(center, l.anchors[nth((seg - 1) / 2)], m.heading);
    else {
      /* in free fall he turns on at the rate he let go with: tucking speeds it, opening slows it for the catch */
      const n = seg / 2,
        a = n ? boundary(n - 1, true) : still,
        b = n < 2 ? boundary(n, false) : still,
        spin = (n === 1 && !flying) || (n === 2 && flying) ? -Math.PI * 2 : 0,
        /* seconds this stretch of free fall lasts: the same stretch of the path, whichever way it is flown */
        k = back ? 4 - seg : seg,
        long = l.ends[k] - (k ? l.ends[k - 1] : 0);
      /* the last turn of a flight is over with a little to spare, so that he is open again for the ground */
      const done = n === 2 && spin ? 0.85 : 1;
      m.pitch = hermite(a.angle[0], a.rate[0] * long * done, b.angle[0] + spin, b.rate[0] * long, clamp(p / done));
      m.roll = hermite(a.angle[1], a.rate[1] * long, b.angle[1], b.rate[1] * long, p);
      if (n === 0) m.yaw = lerpAngle(stopYaw(from), head, 0.75 + 0.25 * ss(0, 0.3, p));
      if (n === 2) m.yaw = lerpAngle(head, stopYaw(to), ss(0.35, 1, p));
    }

    /* two threads: shot before the catch, taut through the swing, falling away after release */
    const clock = back ? l.T - tau : tau,
      mark = (k: number) => (back ? l.T - l.ends[3 - k] : l.ends[k]);
    poseLine(leg, back)(clock, target);
    for (const n of [0, 1]) {
      const k = nth(n);
      /* on the way home, a swing he never got to has no line */
      if (back !== way.back && (way.high < l.ends[k * 2] || way.low > l.ends[k * 2 + 1])) continue;
      const t0 = mark(n * 2),
        t1 = mark(n * 2 + 1),
        hand = l.sides[k] * dir > 0 ? 'L' : 'R',
        end = l.anchors[k],
        /* a line that hauls him into the air, or holds him back from the fall, stays in his hand all that way. Not
           one to an anchor over water: by then it is far above the picture, a line that goes up into the sky */
        helps = !overWater(end) && (k ? l.pulls[1] > 1 : l.web || l.pulls[0] > 1),
        early = l.web && !k ? l.hauls - 0.1 : 0.1,
        lo = helps && (k === 0) !== back ? early : t0 - 0.24,
        hi = helps && (k === 0) === back ? l.T - Math.max(early, hangs(places[to]) ? 0.3 : 0.1) : t1;
      if (clock <= lo - 0.12 || clock >= hi + 0.5 || (l.wall && k === 0)) continue;
      if (clock <= hi + 0.1) {
        const h = held[hand];
        h.w = Math.max(h.w, ss(lo - 0.12, lo + 0.08, clock) * (1 - ss(hi, hi + 0.1, clock)));
        h.to = end;
        h.sign = 1 - ss(lo + 0.19, lo + 0.31, clock);
      }
      if (clock > hi) threads.use(n, {hand: null, end, f: 1, fall: (clock - hi) / 0.5});
      else if (clock > lo)
        threads.use(n, {hand, end, f: clamp((clock - lo) / 0.18), slack: 1 - ss(lo + 0.16, lo + 0.29, clock)});
    }
    /* the thread he has just hauled himself off with falls behind him */
    if (places[from].stance === 'hang' && back === way.back && clock < 0.6 && !threads.used(1)) {
      const z = places[from].position;
      anchor.set(z[0], z[1] + HIP + HANG_LENGTH, z[2]);
      threads.use(1, {hand: null, end: anchor, f: 1, fall: clock / 0.6});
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
      m.roll += (RUN_LEAN * l.wall!.side * Math.sign(m.heading.z) - m.roll) * m.sprint;
      /* leaning out less than the path allows for, he is drawn that much nearer, so his feet stay on the wall */
      m.center.x -= l.wall!.side * HIP * (Math.sin(LEAN) - Math.sin(RUN_LEAN)) * m.sprint;
      if (Math.abs(m.pitch) > Math.PI) m.pitch += Math.PI * 2;
      m.pitch += (-0.04 - m.pitch) * m.sprint;
      m.yaw = lerpAngle(m.yaw, head, m.sprint);
      mix(target, target, 0, blend);
      mix(blend, sprint((back ? RUN[1] - tau : tau - RUN[0]) * Math.PI * 2 * 1.8), m.sprint, target);
    }
    m.air = ss(0, 1, tau) * ss(0, 1.15, l.T - tau);
    l.at(tau + 0.02, spot);
    m.speed = spot.distanceTo(center) / 0.02;
  };
}
