import type * as THREE from 'three';
import type {StopPlace} from '@/engine/core/types';
import {V, type Vec3} from '@/engine/lib/math';
import {G, swing, type State} from './pendulum';
import {solve} from './solve';
import {SOLVED} from './solved';

/* Swing trajectories. Each leg is leap, swing, air, swing, landing: free fall joined to pendulums on lines of constant
   length, so position, speed and direction match at every catch and release. The anchors stand off to alternate sides,
   which is what makes him weave. The numbers of the flight are solved so that it ends exactly on the next stop */

/** playback speed of a flight: everything below is in flight seconds */
export const PERIOD = 1.75;
export const HIP = 1.04 * 1.7;
/* how far he leans out from a wall he runs on */
export const LEAN = (66 * Math.PI) / 180;
const TH = Math.PI / 4,
  CLEAR = 7,
  /** how far the line leans sideways at the bottom of a swing */
  TILT = (7 * Math.PI) / 180,
  /** off a web: how high he is when the line starts to haul him forward, and how long that takes */
  RIM = 6.4,
  HAUL = 0.55,
  /** most upward speed his legs give at take-off, more when he springs off a web, and most downward speed they take at
      touchdown */
  LEAP = 13,
  STEEP = 23,
  SINK = 8,
  /** the share of an arc a helping line is at work */
  PULL = 0.55,
  /** the same for the line that takes up the fall off a great drop: more of it, or he drops like a stone and is
      stopped dead */
  HOLD = 0.7,
  /** a leg that climbs or drops this steeply, height for distance, has numbers of its own to start from, and a
      take-off of its own: a harder spring up, or a step off with the line taking up his fall. Without them he is hauled
      up all through a long leap, or thrown high after the second swing and left to fall on to the stop */
  GREAT = 0.15,
  /** the speed he steps off with before a great drop, downward */
  STEP_OFF = -8,
  /** where the solving of such legs starts from: two full swings, picked from a wide search as ones that also clear the
      city and leave room for the cranes. The solving only holds them on the stops */
  CLIMB_FROM = [
    0.09257222, 1.69737537, 1.15439693, 0.97715873, 24.66694682, 0.47580952, 0.94981599, 1.11307639, 25.84078034,
    0.68805328, 38.63502061, 35.60835507,
  ],
  DROP_FROM = [
    -0.13568275, 1.04043593, 1.37989922, 0.58686187, 25.94114676, 0.53375218, 0.58033662, 1.02685143, 26.08264333,
    1.13290663, 32.15947182, 31.29749209,
  ];
/** how far from hanging straight down the line may be: behind its anchor at the catch, ahead of it at the release.
    Further than this he stalls high up on a line that lies almost flat, and its anchor is behind the camera */
export const CATCH = (62 * Math.PI) / 180,
  RELEASE = (55 * Math.PI) / 180;
/* wall: runs along a facade instead of the first swing. x is the facade, y the height, side which way it faces */
export interface Wall {
  x: number;
  y: number;
  side: number;
}
/** how he arrives at a stop: the forward speed he still has there, and the seconds he brakes it in on his feet */
export interface Arrival {
  speed: number;
  brake: number;
  /** he has to come down onto something, so he may not arrive on the way up */
  down: boolean;
  /** an open roof has an edge to clear: this far out from the spot he is still this high above where he comes to rest */
  rim?: {out: number; up: number};
}
/** the front of the roof he lands on is 7 units before the spot; his legs hang below him as he crosses it */
const ROOF_EDGE = {out: 10.5, up: 2.4};

export function arrival(p?: StopPlace): Arrival {
  /* a seat and a ledge have no room for a step: there he brakes almost where he lands */
  if (p?.stance === 'hang') return {speed: 10, brake: 0, down: false};
  if (p?.stance === 'cling') return {speed: 14, brake: 0, down: true};
  if (p?.stance === 'seat') return {speed: 14, brake: 0.1, down: true};
  if (p?.roof?.ledge) return {speed: 16, brake: 0.08, down: true};
  if (p?.roof && p.roof.sink < 1) return {speed: 19, brake: 0.2, down: true, rim: ROOF_EDGE};
  return {speed: 19, brake: 0.2, down: true};
}

const ease = (a: number, b: number, v: number) => {
  const q = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return q * q * (3 - 2 * q);
};
/** how much of the smooth rise from 0 to 1 between a and b has added up by `v` */
const gathered = (a: number, b: number, v: number) => {
  const q = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return (b - a) * (q * q * q - (q * q * q * q) / 2) + Math.max(0, v - b);
};
/** height gained by `q` from a line that pulls smoothly from `from` on for `long` seconds, and adds 1 of speed */
const swell = (q: number, from: number, long: number) => {
  const x = Math.max(0, Math.min(long, q - from));
  return (
    (x * x) / (2 * long) +
    (long * (Math.cos((2 * Math.PI * x) / long) - 1)) / (4 * Math.PI * Math.PI) +
    Math.max(0, q - from - long)
  );
};
/* flight seconds: reaches the wall, leaves the wall */
export const RUN = [1, 2];

/** `web`: a great web hangs across the way right behind the first stop, so he goes over its rim, not through it */
export type Leg = ReturnType<typeof makeLeg>;
export function makeLeg(
  a: Vec3,
  b: Vec3,
  index: number,
  wall?: Wall,
  web = false,
  ends2: [Arrival, Arrival] = [arrival(), arrival()],
  /** the numbers worked out before, so that nothing has to be solved at start. `null` solves */
  known: number[] | null = SOLVED[index] ?? null,
) {
  const A = V(...a),
    B = V(...b),
    flat = V(B.x - A.x, 0, B.z - A.z),
    D = flat.length(),
    F = flat.normalize(),
    left = V(F.z, 0, -F.x),
    climb = B.y - A.y,
    /* 1 a great climb, -1 a great drop, 0 neither */
    great = Math.abs(climb) > D * GREAT ? Math.sign(climb) : 0;
  const chord = D * 0.29,
    R = (D - 2 * chord) / 3,
    L = chord / (2 * Math.sin(TH)),
    v0 = Math.sqrt(R * G),
    fast = Math.sqrt(v0 * v0 + 2 * G * L * (1 - Math.cos(TH))),
    airT = (2 * v0 * Math.sin(TH)) / G;
  const sides = index % 2 ? [1, -1] : [-1, 1],
    long = 5.3;

  /* a pendulum depends only on its line, speed and side, and most trial numbers leave those alone */
  const swings = new Map<string, ReturnType<typeof swing>>();
  const pendulum = (length: number, speed: number, side: number) => {
    const key = `${length} ${speed} ${side}`;
    let made = swings.get(key);
    if (!made) swings.set(key, (made = swing(length, speed, side * TILT, 1.42)));
    return made;
  };

  /** the whole flight for one choice of numbers */
  function fly(p: number[]) {
    const [, t0, c1, r1, u1, t1, c2, r2, u2, t2, L1, L2] = p;
    const one = pendulum(L1, u1, sides[0]),
      two = pendulum(L2, u2, sides[1]),
      catch1 = one(-c1),
      free1 = one(r1),
      catch2 = two(-c2),
      free2 = two(r2);
    const fall = (from: number[], v: number[], t: number) => [
      from[0] + v[0] * t,
      from[1] + v[1] * t - (G * t * t) / 2,
      from[2] + v[2] * t,
    ];
    const off = (from: number[], s: State, k: number) => [from[0] + k * s[0], from[1] + k * s[1], from[2] + k * s[2]];
    /* the leap: its speed at the start is whatever brings him to the first catch. Where that asks more of his legs than
       they give, the line does the rest, and where the fall would end too fast it holds him back */
    const free = catch1[4] + G * t0,
      /* before a great climb he springs as hard as his legs can, before a great drop he only steps off. A leap or a
         last fall of 2 seconds or more is one of the flights the city was built round (`surveyed.ts`), which have to
         stay as they were flown */
      own = t0 < 2 && t2 < 2,
      drop = great < 0 && own,
      vy = Math.min(free, web || (great > 0 && own) ? STEEP : drop ? STEP_OFF : LEAP),
      haul = free - vy,
      brake = Math.max(0, G * t2 - free2[4] - STEEP),
      start = [catch1[3], vy, catch1[5]];
    /* off a web he goes straight up, and only above the rim does the line haul him forward */
    const hauls = web ? (vy - Math.sqrt(Math.max(0, vy * vy - 2 * G * RIM))) / G : 0,
      ran = web ? t0 - hauls - HAUL / 2 : t0;
    /* how much of the leap's pull never turns into height: more where it comes late, to hold a fall */
    const lost = drop ? 1 - HOLD / 2 : PULL / 2,
      C1 = [catch1[3] * ran, (catch1[4] + (G * t0) / 2) * t0 - haul * lost * t0, catch1[5] * ran],
      O1 = off(C1, catch1, -1),
      R1 = off(O1, free1, 1),
      C2 = fall(R1, free1.slice(3), t1),
      O2 = off(C2, catch2, -1),
      R2 = off(O2, free2, 1),
      end = fall(R2, free2.slice(3), t2);
    end[1] += (brake * PULL * t2) / 2;
    return {p, one, two, catch1, free1, catch2, free2, start, haul, brake, drop, hauls, C1, O1, R1, C2, O2, R2, end};
  }

  const errors = (p: number[]) => {
    const f = fly(p),
      [turn, , c1, r1, , t1, c2, r2] = p,
      low = Math.min(f.one(0)[1] + f.O1[1], f.two(0)[1] + f.O2[1]) + A.y + HIP,
      edge = ends2[1].rim;
    /* seconds into the last fall at which he crosses the edge of the roof, and how high he is there */
    let short = 0;
    if (edge) {
      const q = Math.max(0, f.p[9] - edge.out / (ends2[1].speed / PERIOD)),
        y = f.R2[1] + f.free2[4] * q - (G * q * q) / 2 + f.brake * swell(q, f.p[9] * (1 - PULL), f.p[9] * PULL);
      short = Math.max(0, edge.up - (y - f.end[1]));
    }
    return [
      /* free fall between the swings carries the speed over */
      f.free1[3] - f.catch2[3],
      f.free1[4] - G * t1 - f.catch2[4],
      f.free1[5] - f.catch2[5],
      /* and the landing is on the stop */
      f.end[0] - D * Math.cos(turn),
      f.end[1] - climb,
      f.end[2] + D * Math.sin(turn),
      /* slow enough there to stop on it, from either end */
      (Math.hypot(f.free2[3], f.free2[5]) - ends2[1].speed / PERIOD) * 0.5,
      web ? Math.max(0, STEEP - f.start[1]) : (Math.hypot(f.catch1[3], f.catch1[5]) - ends2[0].speed / PERIOD) * 0.5,
      Math.max(0, CLEAR - low),
      /* a roof is met from above, and left upward */
      ends2[1].down ? Math.max(0, f.free2[4] - G * f.p[9] + f.brake + SINK) * 0.2 : 0,
      ends2[0].down ? Math.max(0, SINK - f.start[1]) * 0.2 : 0,
      /* about as long as a flight should be */
      (f.p[1] + c1 + r1 + t1 + c2 + r2 + f.p[9] - long) * 0.4,
      ...(edge ? [short * 0.3] : []),
      /* no swing reaches further round its anchor than a swing looks right */
      ...[f.catch1, f.catch2].map(q => Math.max(0, Math.atan2(-q[0], -q[1]) - CATCH) * 4),
      ...[f.free1, f.free2].map(q => Math.max(0, Math.atan2(q[0], -q[1]) - RELEASE) * 4),
    ];
  };
  /* a climb wants a long leap and a short fall, a drop the other way round. Where the first guess leads nowhere,
     the next one is tried */
  const half = airT * 0.65,
    T2: [number, number] = [0.4, 2.2],
    /* the last fall of a great drop: no longer than this, or he floats down on to the stop */
    LAST: [number, number] = great < 0 ? [T2[0], 1.14] : T2,
    S: [number, number] = [0.15, 1.4],
    U: [number, number] = [v0 * 0.6, fast * 1.7],
    LINE: [number, number] = [L * 0.65, L * 1.5];
  /* how far from ending on the stops, and how well the whole of it does */
  const off2 = (p: number[]) => Math.hypot(...errors(p).slice(0, 8)),
    score = (p: number[]) => Math.hypot(off2(p) * 20, ...errors(p));
  /* the stored numbers are only trusted while they still end on the stops: a stop that has been moved is solved
     here and now, and the test for them fails until they are written again */
  let found: number[] = known && off2(known) < 0.03 ? known : [];
  if (!found.length && great) {
    const tried = solve(
      great > 0 ? CLIMB_FROM : DROP_FROM,
      [0.08, 0.2, 0.15, 0.15, 4, 0.2, 0.15, 0.15, 4, 0.2, 1.5, 1.5],
      [[-0.4, 0.4], T2, [0.1, 1.9], [0.1, 1.9], U, T2, [0.1, 1.9], [0.1, 1.9], U, LAST, [L, L * 2], [L, L * 2]],
      p => errors(p).slice(0, 8),
    );
    if (off2(tried) < 0.03) found = tried;
  }
  if (!found.length)
    for (const [u, l1, l2, tip] of [
      [1, 1, 1, 0],
      [1, 1, 1, 0.3],
      [0.85, 0.85, 1.15, 0.3],
      [1.1, 1.15, 0.85, 0.3],
      [0.85, 1.2, 1.2, 0],
      [1.15, 0.8, 0.8, 0],
    ]) {
      const lean = Math.sign(climb) * tip,
        loose = [0.08, 0.2, 0.15, 0.15, 4, 0.2, 0.15, 0.15, 4, 0.2, 1.5, 1.5],
        bounds: [number, number][] = [[-0.4, 0.4], T2, S, S, U, T2, S, S, U, T2, LINE, LINE],
        eased = solve(
          [
            (sides[0] * 4 * airT) / D,
            web ? 1.3 : airT * (1 + lean),
            half,
            half,
            fast * u,
            airT,
            half,
            half,
            fast * u,
            airT * (1 - lean),
            L * l1,
            L * l2,
          ],
          loose,
          bounds,
          errors,
        ),
        /* the stops and the speeds there come first: the angles give a little where the two pull apart */
        next = off2(eased) < 0.02 ? eased : solve(eased, loose, bounds, p => errors(p).slice(0, 10));
      if (!found.length || score(next) < score(found)) found = next;
      if (score(found) < 1e-4) break;
    }
  swings.clear();
  const f = fly(found),
    [turn, t0, c1, r1, , t1, c2, r2, , t2, L1, L2] = found,
    ends = [t0, t0 + c1 + r1, t0 + c1 + r1 + t1, t0 + c1 + r1 + t1 + c2 + r2, t0 + c1 + r1 + t1 + c2 + r2 + t2],
    T = ends[4],
    ahead = F.clone().multiplyScalar(Math.cos(turn)).addScaledVector(left, Math.sin(turn)),
    across = V(ahead.z, 0, -ahead.x);
  const world = (q: number[], out: THREE.Vector3) =>
    out
      .copy(A)
      .addScaledVector(ahead, q[0])
      .addScaledVector(across, q[2])
      .setY(A.y + HIP + q[1]);

  const local = (t: number) => {
    t = Math.max(0, Math.min(T, t));
    let seg = 0;
    while (seg < 4 && t > ends[seg]) seg++;
    const t0 = seg ? ends[seg - 1] : 0,
      q = t - t0,
      p = q / (ends[seg] - t0);
    let at: number[];
    if (seg === 1 || seg === 3) {
      const s = seg === 1 ? f.one(q - c1) : f.two(q - c2),
        o = seg === 1 ? f.O1 : f.O2;
      at = [o[0] + s[0], o[1] + s[1], o[2] + s[2]];
    } else {
      const from = seg === 0 ? [0, 0, 0] : seg === 2 ? f.R1 : f.R2,
        v = seg === 0 ? f.start : seg === 2 ? f.free1.slice(3) : f.free2.slice(3),
        ran = web && !seg ? gathered(f.hauls, f.hauls + HAUL, q) : q;
      const t = ends[seg] - t0,
        pull = seg === 0 ? f.haul : seg === 4 ? f.brake : 0,
        /* the line hauls early in the leap, and holds him late in the last fall and in the leap before a great drop */
        share = seg === 0 && f.drop ? HOLD : PULL,
        start = seg === 4 || (seg === 0 && f.drop) ? t * (1 - share) : 0;
      at = [
        from[0] + v[0] * ran,
        from[1] + v[1] * q - (G * q * q) / 2 + pull * swell(q, start, t * share),
        from[2] + v[2] * ran,
      ];
    }
    return {seg, p, at};
  };

  const run = V();
  const at = (t: number, out: THREE.Vector3) => {
    const o = local(t);
    world(o.at, out);
    if (wall) {
      const w = ease(0.05, RUN[0], t) * (1 - ease(RUN[1], 3, t)),
        q = (t - RUN[0]) / (RUN[1] - RUN[0]);
      out.x += (wall.x + wall.side * HIP * Math.sin(LEAN) - out.x) * w;
      out.y += (wall.y + 2.4 * Math.sin(Math.PI * Math.max(-0.2, Math.min(1.2, q))) - out.y) * w;
      return {
        seg: o.seg,
        p: o.p,
        wall: ease(RUN[0] - 0.28, RUN[0], t) * (1 - ease(RUN[1], RUN[1] + 0.25, t)),
        near: w,
      };
    }
    return {seg: o.seg, p: o.p, wall: 0, near: 0};
  };

  /* touchdown is a little short of the spot he stands on: the last steps of the way are made on his feet */
  const landing = [0, 1].map(end => {
    const v = end ? f.free2 : f.catch1,
      way = V()
        .addScaledVector(ahead, v[3])
        .addScaledVector(across, v[5])
        .multiplyScalar(end ? 1 : -1),
      speed = web && !end ? 0 : way.length() * PERIOD,
      seconds = end ? t2 : t0,
      brake = ends2[end].brake,
      short = (speed * brake) / 2 / (1 + (PERIOD * brake) / seconds);
    return {way: way.normalize(), short, seconds};
  });
  /** where he is when he flies it, toward the far end or `back`. `turned`: he gave it up that many seconds of path out,
      and is braked short of where he took off as well, without a jump where he turned */
  const flown = (t: number, back: boolean, out: THREE.Vector3, turned = 0) => {
    const o = at(t, out),
      {way, short, seconds} = landing[back ? 0 : 1],
      q = Math.max(0, Math.min(1, ((back ? seconds - t : t - (T - seconds)) as number) / seconds));
    out.addScaledVector(way, -short * q * q);
    if (turned > 0) {
      const home = landing[back ? 1 : 0],
        span = Math.min(home.seconds, turned),
        near = Math.max(0, Math.min(1, (span - (back ? T - t : t)) / span));
      out.addScaledVector(home.way, -home.short * (span / home.seconds) * near * near);
    }
    return o;
  };

  const anchors = [f.O1, f.O2].map(o => world(o, V()));
  /* the line through the catches and releases, which the camera trails */
  const lift =
    [f.C1, f.R1, f.C2, f.R2].reduce((sum, q) => {
      world(q, run);
      return sum + run.y - A.y - HIP - (climb * run.sub(A).dot(F)) / D;
    }, 0) / 4;
  const rail = (t: number, out: THREE.Vector3) => {
    at(t, run);
    const s = run.sub(A).dot(F),
      u = Math.max(0, Math.min(1, s / D));
    return out
      .copy(A)
      .addScaledVector(F, s)
      .setY(A.y + HIP + (climb * s) / D + lift * Math.sin(Math.PI * u));
  };
  /** seconds into the leg when the line off a web starts to haul him, or 0 */
  const hauls = web ? f.hauls : 0;
  /** speed the line adds in the leap and takes off the last fall */
  const pulls = [f.haul, f.brake];
  return {
    found,
    wall,
    web,
    hauls,
    pulls,
    A,
    B,
    F,
    left,
    D,
    T,
    L,
    lines: [L1, L2],
    ends,
    sides,
    anchors,
    at,
    flown,
    rail,
  };
}
