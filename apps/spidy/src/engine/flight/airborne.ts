/* between two stops: where he is on the leg, how he leans, which threads carry him */
import type {Engine} from '@/engine/core/engine';
import {hangs} from '@/engine/core/state';
import {mix} from '@/engine/hero/poseBlend';
import type {Pose} from '@/engine/hero/poses';
import {sprint} from '@/engine/hero/sprint';
import {clamp, lerpAngle, smoothstep as ss, UP, V} from '@/engine/lib/math';
import {HANG_LENGTH} from '@/engine/hero/grounded';
import {wayOf, type Way} from './clock';
import {lean} from './lean';
import {makeLoad, pullOf} from './load';
import {HIP, LEAN, PERIOD, RUN} from './leg';
import {flipOf, helps, makePoseLines, tied} from './poseLine';

/** how far from upright he is drawn on a wall: out from it, but not laid flat along it */
export const RUN_LEAN = (37 * Math.PI) / 180;
/** seconds he takes to turn round in the air */
export const TURN = 0.4;

/** seconds of the leap in which he comes round to the way he flies, or all of a shorter one, and the most he turns to
    face a stop, in radians a second */
const ROUND = 0.5,
  FACE = 7.5;

/** a web is shot this many flight seconds before its catch, and is this long on its way: he sees it strike, and it hangs
    slack a moment before his weight comes on it. After a turn over there is only time for a late, quick one */
const EARLY = 0.46,
  LATE = 0.25,
  SHOT = 0.24,
  QUICK = 0.17;
/** seconds before a stop within which what the line has given is taken back, so that he comes down on the spot */
const HOME = 0.22;

/** an angle as its equal within half a turn of 0 */
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** turning back in mid-flight. The path and the way he is drawn go the other way at once; he himself comes round over
    `TURN` seconds, from wherever he is if he changes his mind again, and whatever else jumped with the change of way
    (a flip he was in the middle of) is eased out in the same time */
export function makeTurn() {
  let way: Way | null = null,
    dir = 1,
    since = TURN;
  const last = [0, 0, 0],
    off = [0, 0, 0],
    turn = {
      /** how far round toward the leg's start, 0 to 1 */ u: 0,
      /** the angle about UP from the leg's forward line */ angle: 0,
      /** moves it on one frame. A new flight, and a jump, start out already turned */
      step(now: Way, going: number, dt: number, snap: boolean) {
        const to = going < 0 ? 1 : 0;
        if (snap || now !== way) {
          way = now;
          dir = going;
          turn.u = to;
          since = TURN;
          off.fill(0);
        }
        const changed = dir !== going;
        dir = going;
        since = changed ? 0 : since + dt;
        turn.u += clamp(to - turn.u, -dt / TURN, dt / TURN);
        turn.angle = Math.PI * ss(0, 1, turn.u);
        return changed;
      },
      /** yaw, pitch and roll as he is to be drawn, from what this way of flying asks for. Written back into `at` */
      ease(at: number[], changed: boolean) {
        const left = 1 - ss(0, 1, since / TURN);
        at.forEach((v, i) => {
          if (changed) off[i] = wrap(last[i]! - v);
          at[i] = last[i] = v + off[i]! * left;
        });
        return at;
      },
    };
  return turn;
}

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
    anchor = V(),
    plain = V(),
    tied_ = V(),
    turn = makeTurn(),
    load = makeLoad(),
    drawn = [0, 0, 0];
  /** the flight he is on, and the way he faced when he left the ground */
  let flight: Way | null = null,
    faced0 = 0;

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
      flip = flipOf(l, leg, back);
    m.shown = leg + clamp(tau / l.T, 0.001, 0.999);
    if (way !== flight) {
      flight = way;
      load.reset();
      /* on from exactly where he stood, whatever he was busy with. Put into a flight half way, there is no such place */
      faced0 = !s.snap && Math.abs(tau - (back ? l.T : 0)) < 0.3 ? m.yawBefore : stopYaw(from);
    }
    const changed = turn.step(way, dir, s.dt, s.snap),
      /* his threads and poses change over in the middle of the turn, with the hand that holds the line */
      faced = turn.u > 0.5,
      cos = Math.cos(turn.angle),
      turning = turn.u !== (back ? 1 : 0);
    m.heading.copy(l.F).applyAxisAngle(UP, turn.angle);
    const head = Math.atan2(l.F.x * dir, l.F.z * dir),
      usualLast = !!((leg + (back ? 1 : 0)) % 2),
      nth = (n: number) => (back ? 1 - n : n);
    /** his lean at the moment a thread is caught or let go, and how fast it is changing then */
    const boundary = (n: number, end: boolean, heading: typeof plain) => {
      const t = l.ends[nth(n) * 2 + (end !== back ? 1 : 0)],
        hold = l.anchors[nth(n)];
      l.at(t, spot);
      const angle = lean(spot, hold, heading);
      /* a moment further into the swing. A wall run has no line to lean on */
      l.at(t + (end ? -dir : dir) * 0.01, spot);
      const near = lean(spot, hold, heading),
        k = l.wall && nth(n) === 0 ? 0 : (end ? 1 : -1) / 0.01;
      return {angle, rate: [(angle[0] - near[0]) * k, (angle[1] - near[1]) * k]};
    };
    const still = {angle: [0, 0], rate: [0, 0]};

    /** pitch, roll, and the roll the camera banks with, for a body heading that way */
    const attitude = (heading: typeof plain): [number, number, number] => {
      if (seg % 2) {
        const [x, z] = lean(center, l.anchors[nth((seg - 1) / 2)]!, heading);
        return [x, z, z];
      }
      /* in free fall he turns on at the rate he let go with: tucking speeds it, opening slows it for the catch */
      const n = seg / 2,
        a = n ? boundary(n - 1, true, heading) : still,
        b = n < 2 ? boundary(n, false, heading) : still,
        hung = n === 2 && usualLast && tied(l, back),
        spin = n === flip ? -Math.PI * 2 : 0,
        /* seconds this stretch of free fall lasts: the same stretch of the path, whichever way it is flown */
        k = back ? 4 - seg : seg,
        long = l.ends[k]! - (k ? l.ends[k - 1]! : 0),
        /* a turn is over with a little to spare: before a catch with time to bring the arm up to the line, and at the
           end so that he is open again for the ground. The rest of the way he goes on as the line will take him */
        done = spin ? (n === 2 ? 0.85 : 0.75) : 1,
        on = b.rate[0]! * long,
        pitch =
          hermite(
            a.angle[0]!,
            a.rate[0]! * long * done,
            b.angle[0]! + spin - on * (1 - done),
            on * done,
            clamp(p / done),
          ) +
          on * Math.max(0, p - done),
        roll = hermite(a.angle[1]!, a.rate[1]! * long, b.angle[1]!, b.rate[1]! * long, p);
      if (!hung) return [pitch, roll, roll];
      /* still on his line: he hangs from it, and comes upright for the ground */
      const [x, z] = lean(center, l.anchors[nth(1)]!, heading),
        w = 1 - ss(0.5, 1, p);
      return [x * w, z * w, roll];
    };

    let bank: number;
    [m.pitch, m.roll, bank] = attitude(m.heading);
    /* the camera banks as for the way he is now going: its moves do not wait for him to come round */
    if (turning) bank = attitude(plain.copy(l.F).multiplyScalar(dir))[2];
    m.yaw = head;
    const leap = back ? l.T - l.ends[3]! : l.ends[0]!;
    if (seg === 0) m.yaw = lerpAngle(faced0, head, ss(0, Math.min(1, (ROUND * PERIOD) / leap), p));
    /* round to the stop's own way in the last fall, or from the end of the swing on where that is a long way round */
    const face = stopYaw(to),
      fall = back ? l.ends[0]! : l.T - l.ends[3]!,
      slow = Math.min(fall + 0.45, Math.max(fall * 0.65, (1.5 * PERIOD * Math.abs(wrap(face - head))) / FACE)),
      near = 1 - ss(0, slow, back ? tau : l.T - tau);
    if (seg > 2) m.yaw = lerpAngle(head, face, near);

    /* two threads: shot before the catch, taut through the swing, falling away after release */
    const clock = faced ? l.T - tau : tau,
      toward = faced ? leg : leg + 1,
      mark = (k: number) => (faced ? l.T - l.ends[3 - k]! : l.ends[k]!);
    poseLine(leg, faced)(clock, target);
    let pull = 0,
      carrier: {n: number; end: typeof anchor; side: number} | null = null;
    for (const n of [0, 1]) {
      const k = faced ? 1 - n : n;
      /* on the way home, a swing he never got to has no line */
      if (faced !== way.back && (way.high < l.ends[k * 2]! || way.low > l.ends[k * 2 + 1]!)) continue;
      const t0 = mark(n * 2),
        t1 = mark(n * 2 + 1),
        hand = l.sides[k]! * (faced ? -1 : 1) > 0 ? 'L' : 'R',
        end = l.anchors[k]!,
        /* see `helps` */
        keeps = helps(l, k),
        early = l.web && !k ? l.hauls - 0.1 : 0.1,
        over = flip === n,
        shot = over ? QUICK : SHOT,
        /* never before he has let the last one go */
        lo = keeps && (k === 0) !== faced ? early : Math.max(n ? mark(1) + 0.05 : 0.1, t0 - (over ? LATE : EARLY)),
        hi = keeps && (k === 0) === faced ? l.T - Math.max(early, hangs(places[toward]!) ? 0.3 : 0.1) : t1;
      if (clock <= lo - 0.12 || clock >= hi + 0.5 || (l.wall && k === 0)) continue;
      if (clock <= hi + 0.1) {
        const h = held[hand];
        h.w = Math.max(h.w, ss(lo - 0.12, lo + 0.08, clock) * (1 - ss(hi, hi + 0.1, clock)));
        h.to = end;
        /* the hand closes on it as it strikes */
        h.sign = 1 - ss(lo + shot - 0.02, lo + shot + 0.08, clock);
        /* coming round, the hand that takes the line over is on its way to it before the change */
        if (faced !== back) Object.assign(held[hand === 'L' ? 'R' : 'L'], {w: h.w, to: end, sign: h.sign});
      }
      if (clock > hi) threads.use(n, {hand: null, end, f: 1, fall: (clock - hi) / 0.5});
      else if (clock > lo) {
        const f = clamp((clock - lo) / shot);
        /* only a line that has struck, and is not on its way out of his hand, carries anything */
        if (f === 1 && !s.snap) {
          const now = pullOf((t, out) => l.flown(t, way.back, out, way.turned), tau, s.rate, end);
          if (!carrier || now > pull) carrier = {n, end: tied_.copy(end), side: hand === 'L' ? 1 : -1};
          pull = Math.max(pull, now);
        }
        threads.use(n, {hand, end, f});
      }
    }
    /* the thread he has just hauled himself off with falls behind him */
    const behind = places[faced ? leg + 1 : leg]!;
    if (behind.stance === 'hang' && faced === way.back && clock < 0.6 && !threads.used(1)) {
      const z = behind.position;
      anchor.set(z[0], z[1] + HIP + HANG_LENGTH, z[2]);
      threads.use(1, {hand: null, end: anchor, f: 1, fall: clock / 0.6});
    }
    if (hangs(places[toward]!)) {
      const k = ss(l.T - 0.25, l.T, clock);
      if (k > 0) {
        const z = places[toward]!.position;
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
      const out = RUN_LEAN * l.wall!.side * Math.sign(l.F.z);
      m.roll += (out * cos - m.roll) * m.sprint;
      bank += (out * dir - bank) * m.sprint;
      /* leaning out less than the path allows for, he is drawn that much nearer, so his feet stay on the wall */
      m.center.x -= l.wall!.side * HIP * (Math.sin(LEAN) - Math.sin(RUN_LEAN)) * m.sprint;
      if (Math.abs(m.pitch) > Math.PI) m.pitch += Math.PI * 2;
      m.pitch += (-0.04 - m.pitch) * m.sprint;
      m.yaw = lerpAngle(m.yaw, head, m.sprint);
      mix(target, target, 0, blend);
      mix(blend, sprint((back ? RUN[1] - tau : tau - RUN[0]) * Math.PI * 2 * 1.8), m.sprint, target);
    }
    drawn[0] = m.yaw + turn.angle - (back ? Math.PI : 0);
    drawn[1] = m.pitch;
    drawn[2] = m.roll;
    [m.yaw, m.pitch, m.roll] = turn.ease(drawn, changed) as [number, number, number];
    s.bank = bank * dir;
    m.air = ss(0, 1, tau) * ss(0, 1.15, l.T - tau);
    /* flown, as `center` is: the bare path runs on past the touchdown, which would read as speed */
    l.flown(tau + 0.02, way.back, spot, way.turned);
    m.speed = spot.distanceTo(center) / 0.02;

    /* and last what the line does to him: how far it gives, and how his body swings under his hand */
    if (s.snap) load.reset();
    load.step(s.dt, pull, center, carrier && carrier.end, carrier ? carrier.side : 0);
    if (carrier) threads.used(carrier.n)!.pull = load.pull;
    const ahead = (s.rate < 0 ? tau : l.T - tau) / Math.max(0.1, Math.abs(s.rate)),
      since = (s.rate < 0 ? l.T - tau : tau) / Math.max(0.1, Math.abs(s.rate)),
      free = ss(0, HOME, ahead) * ss(0, 0.15, since) * (1 - m.sprint);
    load.move(center, free);
    m.pitch += load.lag * free;
    m.roll += load.lean * free;
  };
}
