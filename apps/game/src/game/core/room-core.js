// room-core.js
// Shared between the browser client and the Cloudflare Durable Object.
// Holds the world layout (so client prediction and server checks agree)
// and the authoritative room logic (players, chat, coins, guestbook, scores).
// The world itself (the real map, the places, collision) is in world.js.

import { WORLD, SPAWN, PLAYER_R, ZONES, STANDS, STALLS, PATHS, ROAD_GRAPH, BUS_ROUTE, BUS_STOPS_DEF, ZONE_RADIUS, TEMPLE_GROUND, ATM, CHASE_ROAD, GRAVES, GRAVEYARD, hash01, blocked, randomWalkable, roadRoute } from './world.js';
export * from './world.js';

export const COIN_R = 11;
export const SPEED = 230; // px per second
export const MAX_COINS = 40;
export const COLORS = ['#f97316', '#22c55e', '#3b82f6', '#e11d48', '#a855f7', '#eab308', '#14b8a6', '#f1f5f9'];
// Avatar looks: skin tone, hair style and hair colour are picked by index.
export const SKINS = ['#f2d1b3', '#e0ac85', '#c68642', '#a16a3f', '#7a4a2a', '#5a3720'];
export const HAIR_STYLES = ['short', 'long', 'bun', 'curly', 'cap'];
export const HAIR_COLORS = ['#1b1512', '#3b2416', '#6b3f1f', '#a8571f', '#8a8a8a', '#c9a227'];
export const EMOTES = ['👋', '😂', '🔥', '❤️', '👏', '🤯'];
// Area of interest: players further than this (half width / half height) get position updates once a second.
export const AOI = { x: 2000, y: 1300 };

// Ghosts in the churchyard: a few seconds to half a minute of one, every so often, more likely at night and in fog or rain.
// A pure function of the clock, so everyone who is looking sees the same one. bias is 0 (day) to 1 (deep night).
export const GHOST = { slot: 36 };
export function ghostsAt(nowMs, bias = 0) {
  const t = nowMs / 1000, n0 = Math.floor(t / GHOST.slot), out = [];
  for (let n = n0 - 1; n <= n0; n++) {
    if (hash01(n, 11) > 0.12 + 0.8 * Math.max(0, Math.min(1, bias))) continue;
    const born = n * GHOST.slot + hash01(n, 12) * (GHOST.slot - 4), life = 16 + hash01(n, 13) * 10, age = t - born;
    if (age < 0 || age > life) continue;
    const g = GRAVES[Math.floor(hash01(n, 14) * GRAVES.length)];
    out.push({ id: n, x: g.x, y: g.y, p: age / life, kind: Math.floor(hash01(n, 15) * 3), seed: hash01(n, 16) });
  }
  return out;
}

// ---- public bus ---------------------------------------------------------------------
// Two buses run a line along the roads, back and forth, pausing at every stop. Their position is a pure function
// of the clock, so the server and every client agree without sending positions.
export const BUS_STOPS = BUS_STOPS_DEF.map((b) => ({ ...b }));
export const BUS = { count: 2, speed: 240, dwell: 12, layover: 80 }; // px per second, seconds at each stop

const ROUTE_SEGS = BUS_ROUTE.slice(1).map((p, i) => Math.hypot(p[0] - BUS_ROUTE[i][0], p[1] - BUS_ROUTE[i][1]));
const ROUTE_LEN = ROUTE_SEGS.reduce((a, b) => a + b, 0);
// distance of each stop along the route
const STOP_S = BUS_STOPS.map((st) => {
  let best = 0, bd = 1e9, acc = 0;
  BUS_ROUTE.slice(1).forEach((p, i) => {
    const q = BUS_ROUTE[i], seg = ROUTE_SEGS[i], t = Math.max(0, Math.min(1, ((st.x - q[0]) * (p[0] - q[0]) + (st.y - q[1]) * (p[1] - q[1])) / (seg * seg)));
    const d = Math.hypot(st.x - (q[0] + (p[0] - q[0]) * t), st.y - (q[1] + (p[1] - q[1]) * t));
    if (d < bd) { bd = d; best = acc + t * seg; }
    acc += seg;
  });
  return best;
});
export function routePoint(dist) {
  let d = Math.max(0, Math.min(ROUTE_LEN, dist));
  for (let i = 0; i < ROUTE_SEGS.length; i++) {
    if (d <= ROUTE_SEGS[i] || i === ROUTE_SEGS.length - 1) {
      const a = BUS_ROUTE[i], b = BUS_ROUTE[i + 1], f = d / ROUTE_SEGS[i];
      return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, ang: Math.atan2(b[1] - a[1], b[0] - a[0]) };
    }
    d -= ROUTE_SEGS[i];
  }
}
const ONE_WAY = BUS_STOPS.length * BUS.dwell + BUS.layover + (STOP_S[STOP_S.length - 1] - STOP_S[0]) / BUS.speed;
export const BUS_CYCLE = ONE_WAY * 2;
const ORDER_F = [...BUS_STOPS.keys()], ORDER_R = [...BUS_STOPS.keys()].reverse();
const U_ARRIVE = ONE_WAY - BUS.dwell - BUS.layover; // trip time at which the bus reaches the last stop

// ---- Road works on the bus route (PWD) ----------------------------------------------------------
// Every few minutes a work crew turns up at a random spot on the bus route between two stops, digs or patches potholes for
// 30-70 seconds and leaves. A bus that comes to it waits short of the barricade until the crew has gone, then carries on; the
// late arrival is absorbed by the long layover at the end of the line, so the timetable is back to normal on the next trip.
// Auto-rickshaws take their own way through and are not held up. Works are a pure function of the clock, like everything else.
export const ROADWORK = { slot: 300, chance: 0.7, minDur: 30, maxDur: 70, gap: 150 };
const WORK_SEGS = [];
for (let i = 0; i < BUS_STOPS.length - 1; i++) if (Math.abs(STOP_S[i + 1] - STOP_S[i]) >= 520) WORK_SEGS.push(i);
export function roadworkSlot(n) {
  if (!WORK_SEGS.length || hash01(n, 1) > ROADWORK.chance) return null;
  const i = WORK_SEGS[Math.floor(hash01(n, 2) * WORK_SEGS.length)], f = 0.3 + 0.4 * hash01(n, 3);
  const s = STOP_S[i] + (STOP_S[i + 1] - STOP_S[i]) * f, dur = ROADWORK.minDur + (ROADWORK.maxDur - ROADWORK.minDur) * hash01(n, 4);
  const w0 = n * ROADWORK.slot + 5 + hash01(n, 5) * (ROADWORK.slot - dur - 10), p = routePoint(s);
  return { n, seg: i, s, dir: Math.sign(STOP_S[i + 1] - STOP_S[i]), w0, w1: w0 + dur, x: p.x, y: p.y, ang: p.ang, kind: ['dig', 'patch', 'leak'][Math.floor(hash01(n, 6) * 3)] };
}
// Works to draw at a time (ms), including a few seconds either side for the crew to arrive and pack up.
export function activeRoadworks(nowMs, lead = 8) {
  const t = nowMs / 1000, n = Math.floor(t / ROADWORK.slot), out = [];
  for (let m = n - 1; m <= n + 1; m++) { const w = roadworkSlot(m); if (w && t >= w.w0 - lead && t <= w.w1 + lead) out.push(w); }
  return out;
}
// How far into a trip (s) a bus travelling fwd (or back) is when it reaches route distance sB, between stops seg and seg + 1.
function tripTimeAt(fwd, seg, sB) {
  const n = BUS_STOPS.length, order = fwd ? ORDER_F : ORDER_R;
  let t = 0;
  for (let k = 0; k < n - 1; k++) {
    t += BUS.dwell;
    const a = STOP_S[order[k]], b = STOP_S[order[k + 1]];
    if (Math.min(order[k], order[k + 1]) === seg) return t + Math.abs(sB - a) / BUS.speed;
    t += Math.abs(b - a) / BUS.speed;
  }
  return null;
}
// The bus as the timetable has it at trip time u (seconds into a one-way trip).
function tripState(fwd, u) {
  const n = BUS_STOPS.length, order = fwd ? ORDER_F : ORDER_R;
  let t = u;
  for (let k = 0; k < n; k++) {
    const idx = order[k], dw = BUS.dwell + (k === n - 1 ? BUS.layover : 0);
    if (t < dw) { const p = routePoint(STOP_S[idx]); return { x: p.x, y: p.y, ang: fwd ? p.ang : p.ang + Math.PI, state: 'dwell', stop: idx, fwd, next: order[k + 1] ?? idx }; }
    t -= dw;
    if (k < n - 1) {
      const nx = order[k + 1], dist = Math.abs(STOP_S[nx] - STOP_S[idx]), time = dist / BUS.speed;
      if (t < time) { const s = STOP_S[idx] + Math.sign(STOP_S[nx] - STOP_S[idx]) * t * BUS.speed, p = routePoint(s); return { x: p.x, y: p.y, ang: fwd ? p.ang : p.ang + Math.PI, state: 'move', stop: -1, fwd, next: nx }; }
      t -= time;
    }
  }
  const p = routePoint(STOP_S[order[n - 1]]);
  return { x: p.x, y: p.y, ang: fwd ? p.ang : p.ang + Math.PI, state: 'dwell', stop: order[n - 1], fwd, next: order[n - 1] };
}

// Where bus i is at a time (ms): { x, y, ang, state: 'dwell' | 'move' | 'hold', stop (index, while dwelling), fwd, next }.
// 'hold' means it is standing in the road, held up by works.
export function busState(nowMs, i) {
  const real = nowMs / 1000, shift = (i * BUS_CYCLE) / BUS.count, m = Math.floor((real + shift) / ONE_WAY);
  const R0 = m * ONE_WAY - shift, fwd = ((m % 2) + 2) % 2 === 0, el = real - R0; // el: seconds since this trip began on the clock
  // the works this trip meets, in the order the bus reaches them
  const hits = [];
  for (let k = Math.floor(R0 / ROADWORK.slot) - 1, k1 = Math.floor((R0 + ONE_WAY + BUS.layover) / ROADWORK.slot) + 1; k <= k1; k++) {
    const w = roadworkSlot(k); if (!w) continue;
    const u = tripTimeAt(fwd, w.seg, fwd ? w.s - w.dir * ROADWORK.gap : w.s + w.dir * ROADWORK.gap);
    if (u != null) hits.push({ w, u });
  }
  hits.sort((a, b) => a.u - b.u);
  let late = 0;
  for (const { w, u } of hits) {
    const at = R0 + u + late; // when the bus gets there, running late by what it has waited so far
    if (at < w.w0 || at >= w.w1) continue;
    const wait = Math.min(w.w1 - at, BUS.layover - late);
    if (wait <= 0) continue;
    if (real < at) break;
    if (real < at + wait) return { ...tripState(fwd, u), state: 'hold' };
    late += wait;
  }
  let u = el - late;
  if (u >= U_ARRIVE) u = el; // it has arrived: the lateness is taken out of the layover
  return tripState(fwd, Math.min(u, ONE_WAY - 1e-6));
}

// The stop whose bus is standing within reach of a point (so walking up to the bus itself works, not only to the shelter).
export const BUS_REACH = 120;
export function busStopNear(x, y, nowMs) {
  for (let b = 0; b < BUS.count; b++) {
    const st = busState(nowMs, b);
    if (st.state === 'dwell' && Math.hypot(st.x - x, st.y - y) < BUS_REACH) return ZONES.find((z) => z.id === BUS_STOPS[st.stop].id) || null;
  }
  return null;
}

// Upcoming buses at a stop, soonest first: [{ bus, inMs, dwelling, towards }].
export function busSchedule(nowMs, stopIdx) {
  const out = [];
  for (let b = 0; b < BUS.count; b++) {
    for (let dt = 0; dt <= BUS_CYCLE * 1000; dt += 500) {
      const st = busState(nowMs + dt, b);
      if (st.state === 'dwell' && st.stop === stopIdx) {
        const end = st.fwd ? BUS_STOPS.length - 1 : 0;
        out.push({ bus: b, inMs: dt, dwelling: dt === 0, towards: stopIdx === end ? BUS_STOPS[st.fwd ? 0 : BUS_STOPS.length - 1].name : BUS_STOPS[end].name, fwd: st.fwd });
        break;
      }
    }
  }
  return out.sort((a, b) => a.inMs - b.inMs);
}

// When bus b, boarded at nowMs, next stands at stop dest (ms), or null if it is not ahead of it.
export function busArrival(nowMs, b, dest) {
  const here = busState(nowMs, b);
  if (here.state !== 'dwell') return null;
  if (here.fwd ? dest <= here.stop : dest >= here.stop) return null;
  for (let dt = 500; dt <= ONE_WAY * 1000; dt += 250) {
    const st = busState(nowMs + dt, b);
    if (st.state === 'dwell' && st.stop === dest && st.fwd === here.fwd) return nowMs + dt;
  }
  return null;
}

// ---- Pooram at Thali Temple --------------------------------------------------------------------
// Every 15 minutes, for 5 minutes, the temple road in front of Thali Temple becomes a pooram: three caparisoned elephants and a
// melam of drummers walk in, take their places facing each other (the umbrella exchange, kudamattam, happens between them) and
// walk out again at the end. Like the buses, positions are a pure function of the clock, so every browser agrees.
export const POORAM = { period: 900, duration: 300, enter: 60, from: TEMPLE_GROUND.x + 30, to: TEMPLE_GROUND.x + 760, y: TEMPLE_GROUND.y + 71 };
const TGX = TEMPLE_GROUND.x; // everything of the pooram is placed relative to the temple ground
// Timed events run on the clock; an admin can shift the clock for one of them to start it now or stop it. Everyone gets the shifts.
export const SIM = { pooramShift: 0, chaseShift: 0, pooramHold: 0 };
export function pooramState(nowMs, force = false) {
  const t = (nowMs - SIM.pooramShift) / 1000, phase = ((t % POORAM.period) + POORAM.period) % POORAM.period;
  const active = force || phase < POORAM.duration;
  const into = force ? ((t % POORAM.duration) + POORAM.duration) % POORAM.duration : phase;
  return { active, into, nextInMs: active ? 0 : (POORAM.period - phase) * 1000 };
}
// Everyone in the pooram: where they stand (x, row = sideways offset on the road), which way they face, and where they come in from.
// where the melam stands (the middle of its arcs) and the three arcs: radius from that point, half-width in degrees, how many, what they play
export const MELAM_C = { x: TGX + 390, y: TEMPLE_GROUND.y + 171 };
export const MELAM_ARCS = [{ r: 140, span: 24, n: 4, inst: 'kombu' }, { r: 100, span: 40, n: 4, inst: 'chenda' }, { r: 64, span: 50, n: 4, inst: 'chenda' }];
export const POORAM_CAST = [
  { kind: 'flag', x: TGX + 26, row: -44, dir: 1, k: 0, west: true, go: 0.9, sx: TGX - 50, sy: POORAM.y - 63 },
  { kind: 'flag', x: TGX + 754, row: 44, dir: -1, k: 1, west: false, go: 0.9, sx: TGX + 830, sy: POORAM.y + 65 },
  // two teams face each other across the ground, as at the big Kerala poorams: two elephants a side, tightly lined
  { kind: 'elephant', x: TGX + 100, row: 58, dir: 1, k: 0, west: true, go: 0.5 },
  { kind: 'elephant', x: TGX + 220, row: -58, dir: 1, k: 1, west: true, go: 0 },
  { kind: 'elephant', x: TGX + 680, row: 58, dir: -1, k: 2, west: false, go: 0.5 },
  { kind: 'elephant', x: TGX + 560, row: -58, dir: -1, k: 0, west: false, go: 0 },
  // the melam stands between the two teams in three arcs round one centre, everyone facing in towards it: the kombu horns at the back,
  // then two ranks of chenda players, the front rank (nearest the centre) being the lead players
  ...melamCast(),
];
// The melam walks in along two lanes of the road (the players whose place is on the north side take the north lane, the rest the south
// lane), one after another in each lane, so nobody crosses anybody else.
function melamCast() {
  const out = [], count = [0, 0];
  MELAM_ARCS.forEach((arc, ai) => {
    for (let j = 0; j < arc.n; j++) {
      const th = arc.n === 1 ? 0 : (-arc.span + (2 * arc.span * j) / (arc.n - 1)) * (Math.PI / 180);
      const x = MELAM_C.x + arc.r * Math.sin(th), y = MELAM_C.y - arc.r * Math.cos(th), lane = y < POORAM.y + 10 ? 0 : 1;
      out.push({ kind: 'drummer', inst: arc.inst, x: Math.round(x), row: Math.round(y - POORAM.y), dir: 1, face: Math.atan2(MELAM_C.y - y, MELAM_C.x - x), k: ai * 4 + j, west: true, go: 0.5 + count[lane]++ * 0.024, sx: TGX + 80, sy: POORAM.y + (lane ? 14 : -14) });
    }
  });
  return out;
}
// Where one of them is at `into` seconds: walking in, standing in place, or walking out.
// The teams come along the temple road: the west team from the west end, the east team from the east end, each walking straight to their
// place along the road, one after another (`go` is when, as a fraction of the walk-in, a member sets off). Until a member sets off they are
// not there at all (hidden). Walking out is the same in reverse.
const ROAD_W = [TGX - 70, POORAM.y], ROAD_E = [TGX + 990, POORAM.y]; // where the teams join the temple road, a short way off either end of the ground
export function pooramAt(into, m) {
  const f0 = into < POORAM.enter ? into / POORAM.enter : into > POORAM.duration - POORAM.enter ? (POORAM.duration - into) / POORAM.enter : 1;
  const f = Math.max(0, Math.min(1, f0)), walking = f > 0.0005 && f < 0.9995, entering = into < POORAM.enter;
  const base = m.west ? ROAD_W : ROAD_E, from = [m.sx ?? base[0], m.sy ?? base[1]], to = [m.x, POORAM.y + m.row];
  // a steady pace each (elephants stately, people brisker), so the gaps they set off with are the gaps they keep
  const go = m.go ?? 0, len = Math.hypot(to[0] - from[0], to[1] - from[1]), walk = Math.min(1 - go, len / ((m.kind === 'elephant' ? 8 : 24) * POORAM.enter));
  const p = Math.max(0, Math.min(1, (f - go) / (walk || 1))), pe = m.kind === 'elephant' ? p * p * (3 - 2 * p) : p;
  const x = from[0] + (to[0] - from[0]) * pe, y = from[1] + (to[1] - from[1]) * pe;
  let ang = Math.atan2(to[1] - from[1], to[0] - from[0]); if (!entering) ang += Math.PI; // walking out, back the way they came
  const hidden = f < 0.9995 && p <= 0.0005, moving = f < 0.9995 && p > 0.0005;
  return {
    x, y, moving, hidden, ang,
    dir: moving ? (Math.cos(ang) >= 0 ? 1 : -1) : m.dir,
    face: moving || m.face === undefined ? undefined : m.face, // standing members turn to face their centre
  };
}

// ---- ATM robbery chase (a cartoon event) -------------------------------------------------------------
// Every 5 minutes a thief grabs the cash at the Finance App ATM and runs down the roads. Police chase him; if a
// player gets to him first and catches him they earn coins. Positions are a pure function of the clock, so the only thing the
// server remembers is whether (and when) the thief was caught.
export const CHASE = { period: 300, offset: 120, alarm: 6, thiefSpeed: 185, policeSpeed: 170, hold: 14, reward: 10, catchRange: 90 };
const CHASE_SEGS = CHASE_ROAD.slice(1).map((p, i) => Math.hypot(p[0] - CHASE_ROAD[i][0], p[1] - CHASE_ROAD[i][1]));
const CHASE_LEN = CHASE_SEGS.reduce((a, b) => a + b, 0);
export function walkRoad(dist) {
  let d = Math.max(0, Math.min(CHASE_LEN, dist));
  for (let i = 0; i < CHASE_SEGS.length; i++) {
    if (d <= CHASE_SEGS[i] || i === CHASE_SEGS.length - 1) {
      const a = CHASE_ROAD[i], b = CHASE_ROAD[i + 1], f = d / CHASE_SEGS[i];
      return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, dir: b[0] >= a[0] ? 1 : -1, ang: Math.atan2(b[1] - a[1], b[0] - a[0]) };
    }
    d -= CHASE_SEGS[i];
  }
}
export function chaseState(nowMs) {
  const per = CHASE.period * 1000, rel = nowMs - CHASE.offset * 1000 - SIM.chaseShift, id = Math.floor(rel / per), t = (rel - id * per) / 1000;
  return { id, t };
}
// Where everyone is. caughtT is the time (seconds into the event) a player caught him, or null.
export function chaseActors(t, caughtT) {
  const arrive = CHASE.alarm + CHASE_LEN / CHASE.thiefSpeed;
  const end = caughtT != null ? caughtT : arrive;
  const phase = t < CHASE.alarm ? 'alarm' : t < end ? 'run' : t < end + CHASE.hold ? 'held' : 'idle';
  const run = Math.max(0, (Math.min(t, end) - CHASE.alarm) * CHASE.thiefSpeed);
  const thief = { ...walkRoad(run) }; // from the ATM, out to the road, then along the real roads to the plaza
  const police = [0].map((k) => { // one jeep, kept well back from the bicycle
    const s = Math.max(0, Math.min((t - (CHASE.alarm - 5)) * CHASE.policeSpeed - k * 110, run - 260 - k * 110));
    return { ...walkRoad(s) };
  });
  return { phase, thief, police, arrive, state: caughtT != null ? 'caught' : phase === 'held' ? 'arrested' : phase };
}

// ---- road routing: auto-rickshaw rides follow the real roads ----
export function routeBetween(a, b) { return roadRoute(a, b); }
export const RIDE_SPEED = 900; // px per second, average over the ride
export function rideSeconds(path) {
  let len = 0;
  for (let i = 1; i < path.length; i++) len += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
  return Math.max(1.8, Math.min(6, len / RIDE_SPEED));
}

// Distance from a point to the edge of a zone's footprint (0 when inside).
function rectDist(x, y, z) {
  const dx = Math.max(z.x - x, 0, x - (z.x + z.w)), dy = Math.max(z.y - y, 0, y - (z.y + z.h));
  return Math.hypot(dx, dy);
}

// Anything you stand close to can be used: near the building itself or near its door.
export function zoneAt(x, y) {
  let best = null, bd = ZONE_RADIUS;
  for (const z of ZONES) {
    const d = Math.min(rectDist(x, y, z), Math.hypot(x - z.door[0], y - z.door[1]));
    if (d < bd) { bd = d; best = z; }
  }
  return best;
}

function near(p, x, y) {
  return Math.abs(p.x - x) < AOI.x && Math.abs(p.y - y) < AOI.y;
}

// ---- weather -------------------------------------------------------------------
export const WEATHER_KINDS = ['clear', 'cloudy', 'rain', 'storm', 'fog'];
export const DEFAULT_WEATHER = { kind: 'clear', rain: 0, cloud: 0, temp: null };

// Maps an Open-Meteo "current" block (WMO weather_code, precipitation in mm, cloud_cover %) to our small set.
export function weatherFromOpenMeteo(cur) {
  const code = Number(cur?.weather_code), mm = Number(cur?.precipitation) || 0, cloud = Number(cur?.cloud_cover) || 0;
  const temp = Number.isFinite(Number(cur?.temperature_2m)) ? Math.round(Number(cur.temperature_2m)) : null;
  const level = mm >= 2 ? 3 : mm >= 0.5 ? 2 : 1;
  let kind = 'clear', rain = 0;
  if ([95, 96, 99].includes(code)) { kind = 'storm'; rain = 3; }
  else if ([45, 48].includes(code)) kind = 'fog';
  else if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || mm > 0.1) { kind = 'rain'; rain = level; }
  else if (code === 3 || cloud >= 70) kind = 'cloudy';
  return { kind, rain, cloud: Math.max(0, Math.min(100, Math.round(cloud))), temp };
}

function cleanWeather(w) {
  const kind = WEATHER_KINDS.includes(w?.kind) ? w.kind : 'clear';
  const rain = kind === 'rain' ? Math.max(1, Math.min(3, Math.round(Number(w.rain) || 1))) : kind === 'storm' ? 3 : 0;
  const cloud = Math.max(0, Math.min(100, Math.round(Number(w?.cloud) || 0)));
  const temp = Number.isFinite(Number(w?.temp)) && w?.temp !== null ? Math.round(Number(w.temp)) : null;
  return { kind, rain, cloud, temp };
}

export function cleanText(s, max) {
  return String(s ?? '')
    .replace(/[\u0000-\u001f\u007f​-‏‪-‮]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

export function memoryStorage() {
  const m = new Map();
  return { get: async (k) => m.get(k), put: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); } };
}

// A returning player is recognised by a random device ID the browser keeps (no password). The Worker stores only a hash of it.
export const DEVICE_RE = /^[0-9a-f]{32,64}$/;

// ---------------------------------------------------------------------------
// Authoritative room. Transport-agnostic: each connection is { send(obj), close() }.
// ---------------------------------------------------------------------------
// ---- Shops and boosts --------------------------------------------------------------------------
// Coins are spent here. Every shop sells a few things to eat or wear, and each gives a short boost.
export const BUFFS = {
  speed: { label: 'Quick feet', hint: 'Walk 35% faster', mul: 1.35 },
  magnet: { label: 'Coin magnet', hint: 'Grab coins from further away', reach: 130 },
  double: { label: 'Double coins', hint: 'Every coin counts twice' },
};
export const STALL_NAMES = ['Halwa', 'Bakery', 'Cloth', 'Spices', 'Halwa', 'Banana chips', 'Pathiri', 'Fruit', 'Biryani', 'Halwa', 'Sulaimani', 'Cloth', 'Sweets', 'Bakery', 'Halwa', 'Chips'];
const it = (id, name, price, buff, secs, text) => ({ id, name, price, buff, secs, text });
export const SHOPS = {
  chai: { label: 'Sulaimani Kada', items: [it('sulaimani', 'Sulaimani chai', 3, 'speed', 90, 'Lemon, mint and a pinch of salt'), it('pazham', 'Pazhampori', 4, 'magnet', 90, 'Banana fritter, hot from the pan'), it('unnak', 'Unnakkaya', 5, 'double', 45, 'Sweet plantain with coconut')] },
  tnt: { label: 'T nd T', items: [it('shawaya', 'Shawaya plate', 8, 'speed', 120, 'Charcoal grilled, with khubz'), it('alfaham', 'Alfaham', 12, 'magnet', 150, 'Whole grilled chicken, mayo and all'), it('mojito', 'Mint mojito', 5, 'double', 60, 'Cold, with plenty of ice')] },
  foodstreet: { label: 'Kozhikode food street', items: [it('biryani', 'Kozhikode biryani', 10, 'double', 120, 'Short-grain rice, slow dum'), it('pathiri', 'Pathiri and chicken', 6, 'speed', 75, 'Rice flatbread, spicy curry'), it('mutta', 'Muttamala', 4, 'magnet', 60, 'Sweet egg threads')] },
  Halwa: { label: 'Halwa stall', items: [it('halwa', 'Kozhikode halwa', 6, 'double', 60, 'Chewy, sweet, nearly black')] },
  Bakery: { label: 'Bakery', items: [it('puff', 'Egg puff', 4, 'magnet', 60, 'Flaky and hot')] },
  Cloth: { label: 'Cloth stall', items: [it('mundu', 'Kasavu mundu', 15, 'double', 180, 'Cream cotton with a gold border')] },
  Spices: { label: 'Spice stall', items: [it('pepper', 'Black pepper pouch', 6, 'double', 60, 'Malabar pepper, freshly sorted')] },
  'Banana chips': { label: 'Banana chips', items: [it('chips', 'Banana chips', 3, 'magnet', 60, 'Fried in coconut oil')] },
  Chips: { label: 'Banana chips', items: [it('chips', 'Banana chips', 3, 'magnet', 60, 'Fried in coconut oil')] },
  Pathiri: { label: 'Pathiri stall', items: [it('pathiri2', 'Pathiri', 5, 'speed', 75, 'Soft rice flatbread')] },
  Fruit: { label: 'Fruit stall', items: [it('juice', 'Sugarcane juice', 3, 'speed', 45, 'Pressed while you wait')] },
  Biryani: { label: 'Biryani stall', items: [it('biryani2', 'Biryani', 10, 'double', 120, 'Short-grain rice, slow dum')] },
  Sweets: { label: 'Sweet stall', items: [it('sweet', 'Kozhikode sweets', 5, 'double', 45, 'A box of mixed mithai')] },
  Sulaimani: { label: 'Sulaimani stall', items: [it('sulaimani2', 'Sulaimani chai', 3, 'speed', 90, 'Lemon, mint and a pinch of salt')] },
};
const SHOP_ZONES = ['chai', 'tnt', 'foodstreet'];
// Which shop is the point (x, y) standing at? A building's zone, or the front of a market stall.
export function shopAt(x, y) {
  const z = zoneAt(x, y);
  if (z && SHOP_ZONES.includes(z.id)) return { id: z.id, label: SHOPS[z.id].label, items: SHOPS[z.id].items };
  for (const s of STALLS) {
    if (x > s.x - 30 && x < s.x + s.w + 30 && y > s.y - 40 && y < s.y + s.h + 70) {
      const name = STALL_NAMES[s.i % STALL_NAMES.length];
      return { id: 'stall' + s.i, label: SHOPS[name].label, items: SHOPS[name].items };
    }
  }
  return null;
}
export function buffActive(p, k, now) { return (p.buffs?.[k] || 0) > now; }

// The address a rate limit is kept for: an IPv4 address as it is, an IPv6 address by its /64 (one household or one host can hold
// billions of them), and one shared bucket when the Worker gave none, never a value the client chose.
export function rateKey(ip) {
  const a = String(ip || '').trim().toLowerCase();
  if (!a) return 'noip';
  if (!a.includes(':')) return a;
  const [head, tail = ''] = a.split('::'), h = head ? head.split(':') : [], t = tail ? tail.split(':') : [];
  const full = a.includes('::') ? [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill('0'), ...t] : h;
  return full.slice(0, 4).map((g) => g.padStart(4, '0')).join(':') + '::/64';
}

// What an admin may change for the whole room, with the limits the server enforces.
export const SETTING_DEFAULTS = { pooram: false, double: false, ghosts: false, work: null, hour: null, priceMul: 1, coinEvery: 1200, maxCoins: 40, goldChance: 0.08, pooramShift: 0, chaseShift: 0 };
const SETTING_RULES = {
  pooram: (v) => !!v, double: (v) => !!v, ghosts: (v) => !!v,
  work: (v) => (['dig', 'patch', 'leak'].includes(v) ? v : null),
  hour: (v) => (v === null || v === '' ? null : Math.max(0, Math.min(23.99, Number(v)) || 0)),
  priceMul: (v) => Math.max(0.1, Math.min(10, Number(v) || 1)),
  coinEvery: (v) => Math.max(250, Math.min(30000, Math.round(Number(v)) || 1200)),
  maxCoins: (v) => Math.max(0, Math.min(150, Math.round(Number(v)) || 40)),
  goldChance: (v) => Math.max(0, Math.min(1, Number(v) || 0)),
};
export function applySim(st) { SIM.pooramShift = Number(st?.pooramShift) || 0; SIM.chaseShift = Number(st?.chaseShift) || 0; }

export class RoomCore {
  constructor(storage, opts = {}) {
    this.storage = storage || memoryStorage();
    this.now = opts.now || (() => Date.now());
    this.filterText = opts.filterText || ((t) => t);
    this.players = new Map();
    this.coins = new Map();
    this.guestbook = [];
    this.leaderboard = [];
    this.seq = 0;
    this.coinSeq = 0;
    this.lastCoinAt = 0;
    this.lbDirty = false;
    this.lbSavedAt = 0;
    this.tickN = 0;
    this.weather = { ...DEFAULT_WEATHER };
    this.chase = { id: -1, tc: null, by: null };
    this.adminToken = String(opts.adminToken || '');
    this.adminOpen = !!opts.adminOpen; // demo mode only: there is nothing to protect
    this.settings = { ...SETTING_DEFAULTS };
    this.audit = [];
    this.adminTries = new Map();
    this.mutes = new Map(); // device or address -> until (ms)
    this.weatherLock = 0;
  }

  setWeather(w, force = false) {
    if (!force && this.weatherLock > this.now()) return;
    const n = cleanWeather(w);
    if (JSON.stringify(n) === JSON.stringify(this.weather)) return;
    this.weather = n;
    this.broadcast({ t: 'weather', w: n });
  }

  async load() {
    this.guestbook = (await this.storage.get('guestbook')) || [];
    this.leaderboard = (await this.storage.get('leaderboard')) || [];
    this.settings = { ...SETTING_DEFAULTS, ...((await this.storage.get('settings')) || {}) };
    applySim(this.settings);
    this.audit = (await this.storage.get('audit')) || [];
  }

  online() {
    let n = 0;
    for (const p of this.players.values()) if (p.joined) n++;
    return n;
  }

  connect(conn, meta = {}) {
    const id = 'p' + (++this.seq).toString(36) + Math.random().toString(36).slice(2, 6);
    this.players.set(id, {
      id, conn, ip: String(meta.ip || '').slice(0, 64), joined: false, x: SPAWN.x, y: SPAWN.y, d: Math.PI / 2, name: '', color: 0, skin: 1, hair: 0, hc: 0, gear: 0, score: 0, wallet: 0, buffs: {},
      budget: 120, lastMoveAt: 0, lastChat: -Infinity, lastEmote: -Infinity, lastSign: -Infinity, travelUntil: 0, joining: false, device: null, visits: 1, firstAt: 0, profDirty: false, profSavedAt: 0,
      bucket: 0, bucketAt: 0, dirty: false, farDirty: false,
    });
    return id;
  }

  disconnect(id) {
    const p = this.players.get(id);
    if (!p) return;
    if (p.device && p.joined) this.saveProfile(p, this.now());
    this.players.delete(id);
    if (p.joined) {
      this.broadcast({ t: 'leave', id });
      this.broadcast({ t: 'sys', text: `${p.name} left` });
    }
  }

  pub(p) {
    return { id: p.id, name: p.name, color: p.color, k: [p.skin, p.hair, p.hc], g: p.gear, bf: Object.keys(p.buffs || {}).filter((k) => p.buffs[k] > this.now()), x: Math.round(p.x), y: Math.round(p.y), d: +p.d.toFixed(2), score: p.score };
  }

  broadcast(msg, exceptId) {
    for (const p of this.players.values()) {
      if (p.joined && p.id !== exceptId) p.conn.send(msg);
    }
  }

  // Send only to players whose view could include (x, y).
  broadcastNear(msg, x, y) {
    for (const p of this.players.values()) {
      if (p.joined && near(p, x, y)) p.conn.send(msg);
    }
  }

  handle(id, msg) {
    const p = this.players.get(id);
    if (!p || !msg || typeof msg.t !== 'string') return;
    const now = this.now();
    if (now - p.bucketAt > 1000) { p.bucketAt = now; p.bucket = 0; }
    if (++p.bucket > 60) { try { p.conn.close(); } catch {} this.disconnect(id); return; }

    if (!p.joined) {
      if (msg.t === 'hello' && !p.joining) { p.joining = true; this.join(p, msg, now); }
      return;
    }
    switch (msg.t) {
      case 'm': return this.move(p, msg, now);
      case 'chat': return this.chat(p, msg, now);
      case 'emote': return this.emote(p, msg, now);
      case 'grab': return this.grab(p, msg);
      case 'forget': return this.forget(p);
      case 'catch': return this.catchThief(p, now);
      case 'sign': return this.sign(p, msg, now);
      case 'travel': return this.travel(p, msg, now);
      case 'gear': return this.setGear(p, msg);
      case 'board': return this.board(p, msg, now);
      case 'buy': return this.buy(p, msg, now);
      case 'admin': return this.admin(p, msg, now);
      case 'ping': return p.conn.send({ t: 'pong', ts: msg.ts });
    }
  }

  join(p, msg, now) {
    const device = typeof msg.device === 'string' && DEVICE_RE.test(msg.device) ? msg.device : null;
    if (!device) return this.finishJoin(p, msg, now, null, null);
    // load what this device saved last time, then finish joining (the player may have left while we waited)
    return Promise.resolve(this.storage.get('p:' + device)).then(
      (saved) => { if (this.players.get(p.id) === p) this.finishJoin(p, msg, now, saved || null, device); },
      () => { if (this.players.get(p.id) === p) this.finishJoin(p, msg, now, null, null); },
    );
  }

  finishJoin(p, msg, now, saved, device) {
    p.name = this.filterText(cleanText(msg.name, 16)) || 'Visitor';
    const c = Number(msg.color);
    p.color = Number.isInteger(c) && c >= 0 && c < COLORS.length ? c : 0;
    const pick = (v, n, d) => (Number.isInteger(Number(v)) && Number(v) >= 0 && Number(v) < n ? Number(v) : d);
    p.skin = pick(msg.skin, SKINS.length, 1);
    p.hair = pick(msg.hair, HAIR_STYLES.length, 0);
    p.hc = pick(msg.hc, HAIR_COLORS.length, 0);
    p.gear = pick(msg.gear, 3, 0); // 0 none, 1 umbrella, 2 raincoat
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * Math.PI * 2, r = 20 + Math.random() * 90;
      const x = SPAWN.x + Math.cos(a) * r, y = SPAWN.y + Math.sin(a) * r;
      if (!blocked(x, y)) { p.x = x; p.y = y; break; }
    }
    // demo mode only: ?at=<place id> starts you at that place (for looking at things)
    if (this.adminOpen && typeof msg.at === 'string') { const z = ZONES.find((q) => q.id === msg.at), xy = msg.at.match(/^(\d+),(\d+)$/); if (z?.door) { p.x = z.door[0]; p.y = z.door[1] + 20; } else if (xy) { p.x = +xy[1]; p.y = +xy[2]; } }
    // a muted player stays muted if they reconnect, whatever name they use
    p.muted = [device && 'd:' + device, p.ip && 'a:' + rateKey(p.ip)].some((k) => k && (this.mutes.get(k) || 0) > now);
    // one live connection per device: a second tab replaces the first
    p.device = device;
    if (device) for (const o of [...this.players.values()]) {
      if (o !== p && o.device === device) {
        // the old tab may hold coins that were never saved yet: they are the truth, not the stale stored copy
        saved = { ...(saved || {}), score: o.score, wallet: o.wallet, buffs: o.buffs, joins: (saved?.joins ?? o.visits - 1), firstAt: saved?.firstAt ?? o.firstAt };
        try { o.conn.send({ t: 'err', text: 'You opened the lobby in another tab' }); o.conn.close(); } catch {} this.disconnect(o.id); }
    }
    p.visits = 1; p.firstAt = now;
    if (saved) {
      p.score = Math.max(0, Math.min(10_000_000, Math.floor(Number(saved.score)) || 0));
      p.wallet = Math.max(0, Math.min(10_000_000, Math.floor(Number(saved.wallet ?? saved.score)) || 0));
      for (const k of Object.keys(BUFFS)) { const u = Number(saved.buffs?.[k]); if (u > now && u < now + 3600_000) p.buffs[k] = u; }
      p.visits = (Math.floor(Number(saved.joins)) || 0) + 1;
      p.firstAt = Number(saved.firstAt) || now;
    }
    p.joined = true;
    p.lastMoveAt = now;
    const others = [...this.players.values()].filter((o) => o.joined && o.id !== p.id).map((o) => this.pub(o));
    p.conn.send({
      t: 'welcome', id: p.id, you: this.pub(p), players: others,
      wallet: p.wallet, buffs: p.buffs, st: this.settings, weather: this.weather, now, chase: this.chase.id === chaseState(now).id ? { id: this.chase.id, tc: this.chase.tc } : null, returning: !!saved, visits: p.visits, coins: [...this.coins.values()], guestbook: this.guestbook.slice(-40), leaderboard: this.leaderboard,
    });
    this.broadcast({ t: 'join', p: this.pub(p) }, p.id);
    this.broadcast({ t: 'sys', text: `${p.name} joined the lobby` }, p.id);
    if (p.score > 0) this.updateLeaderboard(p);
    this.saveProfile(p, now);
  }

  // What is remembered about a device: look, name and coins. Nothing about who the person is.
  saveProfile(p, now = this.now()) {
    if (!p.device) return;
    this.storage.put('p:' + p.device, { v: 1, name: p.name, color: p.color, skin: p.skin, hair: p.hair, hc: p.hc, gear: p.gear, score: p.score, wallet: p.wallet, buffs: p.buffs, joins: p.visits, firstAt: p.firstAt, lastAt: now });
    p.profDirty = false; p.profSavedAt = now;
  }

  // "Forget this device": delete what was saved and start again from nothing.
  forget(p) {
    if (p.device) { this.storage.delete?.('p:' + p.device); p.device = null; }
    p.score = 0; p.wallet = 0; p.buffs = {}; p.visits = 1;
    p.conn.send({ t: 'forgot' });
  }

  move(p, msg, now) {
    const x = Number(msg.x), y = Number(msg.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const dt = Math.min(1, Math.max(0, (now - p.lastMoveAt) / 1000));
    p.lastMoveAt = now;
    const sm = buffActive(p, 'speed', now) ? BUFFS.speed.mul : 1;
    p.budget = Math.min(160 * sm, p.budget + SPEED * sm * 1.5 * dt);
    const dist = Math.hypot(x - p.x, y - p.y);
    if (dist > p.budget || blocked(x, y, PLAYER_R - 3)) {
      p.conn.send({ t: 'correct', x: Math.round(p.x), y: Math.round(p.y) });
      return;
    }
    p.budget -= dist;
    p.x = x; p.y = y;
    const d = Number(msg.d);
    if (Number.isFinite(d)) p.d = d;
    p.dirty = true;
  }

  chat(p, msg, now) {
    if (p.muted) return p.conn.send({ t: 'err', text: 'You have been muted' });
    if (now - p.lastChat < 700) return p.conn.send({ t: 'err', text: 'Slow down a little' });
    const text = this.filterText(cleanText(msg.text, 140));
    if (!text) return;
    p.lastChat = now;
    this.broadcast({ t: 'chat', id: p.id, text });
  }

  emote(p, msg, now) {
    if (now - p.lastEmote < 350) return;
    const e = Number(msg.e);
    if (!Number.isInteger(e) || e < 0 || e >= EMOTES.length) return;
    p.lastEmote = now;
    this.broadcastNear({ t: 'emote', id: p.id, e }, p.x, p.y);
  }

  setGear(p, msg) {
    const g = Number(msg.g);
    if (!Number.isInteger(g) || g < 0 || g > 2 || g === p.gear) return;
    p.gear = g; p.profDirty = true;
    this.broadcast({ t: 'gear', id: p.id, g });
  }

  // Catch the thief of the ATM chase. Only the first catcher counts.
  catchThief(p, now) {
    const { id, t } = chaseState(now);
    const known = this.chase.id === id ? this.chase.tc : null;
    const a = chaseActors(t, known);
    if (a.phase !== 'run' || known != null) return p.conn.send({ t: 'err', text: known != null ? 'He has already been caught' : 'There is nobody to catch' });
    if (Math.hypot(a.thief.x - p.x, a.thief.y - p.y) > CHASE.catchRange + 30) return p.conn.send({ t: 'err', text: 'Too far, get closer' });
    this.chase = { id, tc: t, by: p.id };
    this.earn(p, CHASE.reward);
    this.updateLeaderboard(p);
    this.broadcast({ t: 'caught', id, tc: t, by: p.id, name: p.name, v: CHASE.reward, score: p.score, wallet: p.wallet });
  }

  // Public bus: board the bus waiting at the stop you are at, ride to a stop ahead of it.
  board(p, msg, now) {
    if (now < p.travelUntil) return p.conn.send({ t: 'err', text: 'You are already on your way' });
    const zone = busStopNear(p.x, p.y, now) || zoneAt(p.x, p.y);
    const from = zone && zone.kind === 'busstop' ? BUS_STOPS.findIndex((b) => b.id === zone.id) : -1;
    if (from < 0) return;
    const to = BUS_STOPS.findIndex((b) => b.id === msg.to);
    if (to < 0 || to === from) return;
    let bus = -1;
    for (let b = 0; b < BUS.count; b++) { const st = busState(now, b); if (st.state === 'dwell' && st.stop === from) { bus = b; break; } }
    if (bus < 0) return p.conn.send({ t: 'err', text: 'No bus at the stop right now' });
    const arriveAt = busArrival(now, bus, to);
    if (!arriveAt) return p.conn.send({ t: 'err', text: 'This bus does not go that way' });
    const dz = ZONES.find((z) => z.id === BUS_STOPS[to].id);
    p.travelUntil = arriveAt + 500;
    p.x = dz.door[0]; p.y = dz.door[1]; p.d = Math.PI / 2;
    p.budget = 120; p.lastMoveAt = now; p.dirty = true;
    p.conn.send({ t: 'bus', bus, to: BUS_STOPS[to].id, boardAt: now, arriveAt, x: Math.round(p.x), y: Math.round(p.y) });
    this.broadcast({ t: 'busboard', id: p.id, bus, arriveAt }, p.id);
  }

  // Auto-rickshaw: from the stand you are standing at to any other stand.
  // The server moves you at once; the ride is only shown (to you and to nearby players).
  travel(p, msg, now) {
    if (now < p.travelUntil) return p.conn.send({ t: 'err', text: 'The driver needs a moment' });
    const from = zoneAt(p.x, p.y);
    if (!from || from.kind !== 'stand') return;
    const to = STANDS.find((z) => z.id === msg.to);
    if (!to || to === from) return;
    let [x, y] = to.door;
    for (let i = 0; i < 20 && blocked(x, y); i++) { x = to.door[0] + (Math.random() - 0.5) * 60; y = to.door[1] + Math.random() * 30; }
    const path = routeBetween([p.x, p.y], [x, y]);
    const dur = rideSeconds(path);
    p.travelUntil = now + dur * 1000 + 500;
    p.x = x; p.y = y; p.d = Math.PI / 2;
    p.budget = 120; p.lastMoveAt = now; p.dirty = true;
    p.conn.send({ t: 'tp', x: Math.round(x), y: Math.round(y), to: to.id, path, dur });
    this.broadcast({ t: 'ride', id: p.id, path, dur }, p.id);
  }

  // ---- Hidden admin ----
  // Asked for by typing a command in the chat. The first time on a device needs the secret token; after that the device is
  // remembered. Every action is checked here on the server, and written to an audit log.
  async admin(p, msg, now) {
    const send = (o) => p.conn.send({ t: 'admin', ...o });
    if (msg.a === 'auth') {
      if (p.admin) return send({ ok: true, st: this.settings });
      // The limit is kept per connecting address (the Worker passes it in; a client cannot choose it), falling back to the device or
      // connection when there is none. One address cannot slow anyone else down, and the wrong-try list is capped in size.
      const key = rateKey(p.ip);
      if (this.adminOpen) p.admin = true;
      else if (p.device && (await this.storage.get('admin:' + p.device))) p.admin = true;
      else if (typeof msg.token === 'string' && msg.token && this.adminToken.length >= 12) { // a short secret is too guessable: use 12+ characters
        // Entries expire by age, never by being pushed out: when the table is full of recent offenders, new addresses wait.
        if (this.adminTries.size >= 2000) for (const [k, r] of this.adminTries) if (!r.fails.some((t) => now - t < 3_600_000)) this.adminTries.delete(k);
        let rec = this.adminTries.get(key);
        const shared = !rec && this.adminTries.size >= 2000; // a full table shares one strict bucket, so nobody is turned away outright
        if (!rec) { const k2 = shared ? 'overflow' : key; rec = this.adminTries.get(k2) || { fails: [], last: 0 }; this.adminTries.set(k2, rec); }
        rec.fails = rec.fails.filter((t) => now - t < 3_600_000);
        // Per address: 5 wrong tries in an hour, then one try per 10 s, doubling for every 2 more wrong tries, up to 10 minutes.
        const n = rec.fails.length, delay = Math.max(shared || key === 'overflow' ? 10_000 : 0, n < 5 ? 0 : Math.min(600_000, 10_000 * 2 ** Math.floor((n - 5) / 2)));
        // Room-wide, as a backstop against an attack spread over many addresses: past 200 wrong tries in an hour, one try per 10 s.
        this.adminFailLog = (this.adminFailLog || []).filter((t) => now - t < 3_600_000);
        const crowd = this.adminFailLog.length >= 200 && now - (this.adminLastTry || 0) < 10_000;
        if ((delay > 0 && now - rec.last < delay) || crowd) { if (rec.fails.length < 60) rec.fails.push(now); return send({ ok: false, need: 'token', wait: true }); }
        rec.last = now; this.adminLastTry = now;
        const want = this.adminToken, got = msg.token.slice(0, 256);
        let diff = want.length ^ got.length; // compare over the longer of the two so the length is not leaked by timing
        for (let i = 0; i < Math.max(want.length, got.length); i++) diff |= (want.charCodeAt(i) || 0) ^ (got.charCodeAt(i) || 0);
        if (diff !== 0) { if (rec.fails.length < 60) rec.fails.push(now); if (this.adminFailLog.length < 1000) this.adminFailLog.push(now); }
        if (diff === 0) {
          p.admin = true; if (!shared && key !== 'overflow') rec.fails = []; // a success only clears that address's own record
          if (p.device) this.storage.put('admin:' + p.device, 1);
        }
      }
      if (!p.admin) return send({ ok: false, need: 'token' });
      this.log(p, 'auth', '', now);
      return send({ ok: true, st: this.settings });
    }
    if (!p.admin) return; // anyone else gets silence: the menu is not supposed to exist
    const by = (id) => [...this.players.values()].find((q) => q.joined && q.id === id);
    const a = String(msg.a);
    switch (a) {
      case 'weather': {
        if (msg.kind === 'live') { this.weatherLock = 0; this.log(p, a, 'live', now); return send({ note: 'Live weather returns at the next update' }); }
        if (!WEATHER_KINDS.includes(msg.kind)) return;
        this.weatherLock = now + 30 * 60_000;
        this.setWeather({ kind: msg.kind, rain: msg.rain || 2, cloud: msg.kind === 'clear' ? 5 : 80, temp: this.weather.temp }, true);
        break;
      }
      case 'announce': {
        const text = this.filterText(cleanText(msg.text, 140));
        if (text) this.broadcast({ t: 'sys', text: 'Announcement: ' + text });
        break;
      }
      case 'give': {
        const q = msg.to === 'me' ? p : by(msg.to);
        const n = Math.max(-100000, Math.min(100000, Math.round(Number(msg.n)) || 0));
        if (!q || !n) return;
        q.wallet = Math.max(0, q.wallet + n); q.profDirty = true;
        q.conn.send({ t: 'wallet', wallet: q.wallet });
        break;
      }
      case 'coins': {
        const n = Math.max(1, Math.min(30, Math.round(Number(msg.n)) || 10));
        for (let i = 0; i < n; i++) {
          const [x, y] = randomWalkable(Math.random, 26, { x: p.x, y: p.y, r: 500 });
          const c = { id: 'c' + (++this.coinSeq).toString(36), x: Math.round(x), y: Math.round(y), v: msg.gold ? 5 : 1 };
          this.coins.set(c.id, c); this.broadcast({ t: 'coin+', c });
        }
        break;
      }
      case 'clearcoins': for (const c of [...this.coins.values()]) { this.coins.delete(c.id); this.broadcast({ t: 'coin-', id: c.id, by: null, v: 0, score: 0, wallet: 0 }); } break;
      case 'go': {
        const z = ZONES.find((q) => q.id === msg.to);
        if (!z?.door) return;
        p.x = z.door[0]; p.y = z.door[1] + 30; p.budget = 120; p.lastMoveAt = now; p.dirty = true;
        p.conn.send({ t: 'correct', x: p.x, y: p.y });
        break;
      }
      case 'bring': { const q = by(msg.id); if (!q || q === p) return; q.x = p.x + 40; q.y = p.y; q.budget = 120; q.lastMoveAt = now; q.dirty = true; q.conn.send({ t: 'correct', x: q.x, y: q.y }); break; }
      case 'kick': { const q = by(msg.id); if (!q || q === p || q.admin) return; q.conn.send({ t: 'err', text: 'You were removed from the lobby' }); try { q.conn.close(); } catch {} this.disconnect(q.id); break; }
      case 'pooram': case 'double': {
        this.settings[a] = !!msg.on;
        this.saveSettings();
        break;
      }
      case 'set': { // any one of the room-wide settings
        const rule = SETTING_RULES[msg.key]; if (!rule) return;
        this.settings[msg.key] = rule(msg.value);
        this.saveSettings(); break;
      }
      case 'pooramNow': this.settings.pooramShift = now % (POORAM.period * 1000); this.settings.pooram = false; this.settings.pooramHold = now + POORAM.duration * 1000; /* an admin start is not called off by rain or night */ applySim(this.settings); this.saveSettings(); break;
      case 'pooramStop': this.settings.pooramShift = now - (POORAM.duration + 5) * 1000; this.settings.pooram = false; applySim(this.settings); this.saveSettings(); break;
      case 'chaseNow': this.settings.chaseShift = (now - CHASE.offset * 1000) % (CHASE.period * 1000); this.chase = { id: -1, tc: null, by: null }; applySim(this.settings); this.saveSettings(); break;
      case 'wallet': { const q = msg.to === 'me' ? p : by(msg.to); if (!q) return; q.wallet = Math.max(0, Math.min(10_000_000, Math.round(Number(msg.n)) || 0)); q.profDirty = true; q.conn.send({ t: 'wallet', wallet: q.wallet }); break; }
      case 'buff': {
        const q = msg.to === 'me' ? p : by(msg.to), k = String(msg.buff), secs = Math.max(5, Math.min(3600, Math.round(Number(msg.secs)) || 120));
        if (!q || !BUFFS[k]) return;
        q.buffs[k] = Math.max(now, q.buffs[k] || 0) + secs * 1000; q.profDirty = true;
        q.conn.send({ t: 'bought', item: 'admin', name: 'Boost', buff: k, wallet: q.wallet, buffs: q.buffs });
        break;
      }
      case 'mute': {
        const q = by(msg.id); if (!q || q === p || q.admin) return;
        q.muted = !!msg.on;
        const keys = [q.device && 'd:' + q.device, q.ip && 'a:' + rateKey(q.ip)].filter(Boolean);
        for (const k of keys) { if (q.muted) this.mutes.set(k, now + 24 * 3600_000); else this.mutes.delete(k); }
        if (this.mutes.size > 500) for (const [k, u] of this.mutes) if (u < now) this.mutes.delete(k);
        q.conn.send({ t: 'err', text: q.muted ? 'You have been muted' : 'You can chat again' }); break;
      }
      case 'goto': { const q = by(msg.id); if (!q || q === p) return; p.x = q.x + 40; p.y = q.y; p.budget = 120; p.lastMoveAt = now; p.dirty = true; p.conn.send({ t: 'correct', x: p.x, y: p.y }); break; }
      case 'tpxy': { const x = Number(msg.x), y = Number(msg.y); if (!Number.isFinite(x) || !Number.isFinite(y) || blocked(x, y, 14)) return send({ note: 'That spot is blocked' }); p.x = x; p.y = y; p.budget = 120; p.lastMoveAt = now; p.dirty = true; p.conn.send({ t: 'correct', x, y }); break; }
      case 'clearguestbook': this.guestbook = []; this.storage.put('guestbook', this.guestbook); this.broadcast({ t: 'sys', text: 'The guestbook was cleared' }); break;
      case 'resetboard': this.leaderboard = []; this.storage.put('leaderboard', this.leaderboard); this.broadcast({ t: 'lb', leaderboard: this.leaderboard }); break;
      case 'list': return send({ players: [...this.players.values()].filter((q) => q.joined).map((q) => ({ id: q.id, name: q.name, score: q.score, wallet: q.wallet, admin: !!q.admin, muted: !!q.muted, me: q === p })), audit: this.audit.slice(-25) });
      case 'revoke': p.admin = false; if (p.device) this.storage.delete('admin:' + p.device); return send({ ok: false, note: 'Admin removed from this device' });
      default: return;
    }
    this.log(p, a, JSON.stringify({ ...msg, t: undefined, a: undefined }).slice(0, 120), now);
    send({ done: a, st: this.settings });
  }

  saveSettings() {
    this.storage.put('settings', this.settings);
    this.broadcast({ t: 'admin-state', st: this.settings });
  }

  log(p, action, detail, now) {
    this.audit.push({ at: now, who: p.name || p.id, action, detail });
    if (this.audit.length > 200) this.audit.splice(0, this.audit.length - 200);
    this.storage.put('audit', this.audit);
  }

  // Coins you pick up add to your wallet (what you can spend) and to your all-time score (what the board ranks).
  earn(p, v) {
    const n = (buffActive(p, 'double', this.now()) ? 2 : 1) * (this.settings.double ? 2 : 1) * v;
    p.score += n; p.wallet += n; p.profDirty = true;
    return n;
  }

  buy(p, msg, now) {
    const shop = shopAt(p.x, p.y);
    if (!shop || shop.id !== msg.shop) return p.conn.send({ t: 'err', text: 'Walk up to the shop first' });
    const item = shop.items.find((i) => i.id === msg.item);
    if (!item) return;
    const price = Math.max(1, Math.ceil(item.price * this.settings.priceMul));
    if (p.wallet < price) return p.conn.send({ t: 'err', text: `You need ${price - p.wallet} more coin${price - p.wallet > 1 ? 's' : ''}` });
    p.wallet -= price;
    p.buffs[item.buff] = Math.max(now, p.buffs[item.buff] || 0) + item.secs * 1000;
    p.profDirty = true;
    p.conn.send({ t: 'bought', item: item.id, name: item.name, buff: item.buff, wallet: p.wallet, buffs: p.buffs });
    this.broadcast({ t: 'buffs', id: p.id, bf: Object.keys(p.buffs).filter((k) => p.buffs[k] > now) }, p.id);
  }

  grab(p, msg) {
    const c = this.coins.get(msg.id);
    if (!c) return;
    if (Math.hypot(c.x - p.x, c.y - p.y) > PLAYER_R + COIN_R + 40 + (buffActive(p, 'magnet', this.now()) ? BUFFS.magnet.reach : 0)) return;
    this.coins.delete(c.id);
    this.earn(p, c.v);
    p.profDirty = true;
    this.broadcast({ t: 'coin-', id: c.id, by: p.id, v: c.v, score: p.score, wallet: p.wallet });
    this.updateLeaderboard(p);
  }

  updateLeaderboard(p) {
    const key = p.name.toLowerCase();
    const lb = this.leaderboard;
    const i = lb.findIndex((e) => e.name.toLowerCase() === key);
    if (i >= 0) {
      if (lb[i].score >= p.score) return;
      lb.splice(i, 1);
    }
    lb.push({ name: p.name, color: p.color, score: p.score, at: this.now() });
    lb.sort((a, b) => b.score - a.score || a.at - b.at);
    const inTop = lb.slice(0, 10).some((e) => e.name.toLowerCase() === key);
    this.leaderboard = lb.slice(0, 10);
    if (inTop) {
      this.lbDirty = true;
      this.broadcast({ t: 'lb', leaderboard: this.leaderboard });
    }
  }

  sign(p, msg, now) {
    if (now - p.lastSign < 60_000) return p.conn.send({ t: 'err', text: 'You can sign again in a minute' });
    const text = this.filterText(cleanText(msg.text, 80));
    if (text.length < 2) return;
    p.lastSign = now;
    const entry = { id: 'g' + now.toString(36) + Math.random().toString(36).slice(2, 5), name: p.name, color: p.color, text, at: now };
    this.guestbook.push(entry);
    if (this.guestbook.length > 60) this.guestbook = this.guestbook.slice(-60);
    this.storage.put('guestbook', this.guestbook);
    this.broadcast({ t: 'sign', entry });
    this.broadcast({ t: 'sys', text: `${p.name} signed the guestbook` });
  }

  removeGuestbookEntry(id) {
    const before = this.guestbook.length;
    this.guestbook = this.guestbook.filter((e) => e.id !== id);
    if (this.guestbook.length === before) return false;
    this.storage.put('guestbook', this.guestbook);
    this.broadcast({ t: 'unsign', id });
    return true;
  }

  // Call every ~100 ms while anyone is connected.
  // Nearby players get every move; far ones get a catch-up once a second (enough for the minimap).
  tick() {
    const now = this.now();
    for (const q of this.players.values()) if (q.profDirty && q.device && now - q.profSavedAt > 5000) this.saveProfile(q, now);
    const full = ++this.tickN % 10 === 0;
    const moved = [];
    for (const p of this.players.values()) {
      if (p.joined && p.dirty) { moved.push(p); p.dirty = false; p.farDirty = true; }
    }
    const far = full ? [...this.players.values()].filter((p) => p.joined && p.farDirty) : [];
    if (moved.length || far.length) {
      const row = (p) => [p.id, Math.round(p.x), Math.round(p.y), +p.d.toFixed(2)];
      for (const r of this.players.values()) {
        if (!r.joined) continue;
        const list = [];
        for (const p of moved) if (p !== r && near(r, p.x, p.y)) list.push(row(p));
        for (const p of far) if (p !== r && !near(r, p.x, p.y)) list.push(row(p));
        if (list.length) r.conn.send({ t: 's', p: list });
      }
      for (const p of far) p.farDirty = false;
    }

    if (this.online() > 0 && this.coins.size < this.settings.maxCoins && now - this.lastCoinAt > this.settings.coinEvery) {
      this.lastCoinAt = now;
      // Most coins land near someone, so a big map still has coins where people are.
      const joined = [...this.players.values()].filter((p) => p.joined);
      const p = joined[Math.floor(Math.random() * joined.length)];
      const [x, y] = Math.random() < 0.75 ? randomWalkable(Math.random, 26, { x: p.x, y: p.y, r: 900 }) : randomWalkable(Math.random, 26);
      const golden = Math.random() < this.settings.goldChance;
      const c = { id: 'c' + (++this.coinSeq).toString(36), x: Math.round(x), y: Math.round(y), v: golden ? 5 : 1 };
      this.coins.set(c.id, c);
      this.broadcast({ t: 'coin+', c });
    }

    if (this.lbDirty && now - this.lbSavedAt > 5000) {
      this.lbDirty = false;
      this.lbSavedAt = now;
      this.storage.put('leaderboard', this.leaderboard);
    }
  }
}
