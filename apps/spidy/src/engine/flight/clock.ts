/* the page picks a goal, the flight itself runs on its own clock. Everything about "where is he now" is decided here */
import {reduced} from '@/app/store';
import * as sound from '@/engine/audio/sound';
import {warp} from '@/engine/core/devPort';
import type {Engine} from '@/engine/core/engine';
import {hangs} from '@/engine/core/state';
import type {StopPlace} from '@/engine/core/types';
import {clamp, V} from '@/engine/lib/math';
import {HIP, PERIOD} from './leg';

export {PERIOD};
/** seconds at the end of the crouch in which his legs drive him off */
export const PUSH = 0.1;
export const crouchTime = (p: StopPlace) => (p.stance === 'cling' ? 0.34 : hangs(p) ? 0.24 : 0.3);
/** how far into the push he is, 0 to 1 */
export const pushing = (p: StopPlace, charge: number) => clamp((charge * crouchTime(p) - crouchTime(p) + PUSH) / PUSH);

/** how the leg under him was taken. Turning round changes only which way it plays, never the path */
export interface Way {
  leg: number;
  /** he took off toward the leg's start */
  back: boolean;
  /** seconds of path from where he took off to the furthest point he turned for home at, or 0 */
  turned: number;
  /** the stretch of the leg he has been over, in leg seconds */
  low: number;
  high: number;
  /** the way it played on the last frame */
  dir: number;
}
const ways = new WeakMap<Engine['trip'], Way>();
/** a leg taken up at `s.tau`, flown the way he is going now, as if from its end */
function setOut(s: Engine['trip'], T: number) {
  const back = s.dir < 0,
    way = {leg: s.leg, back, turned: 0, low: back ? s.tau : 0, high: back ? T : s.tau, dir: s.dir};
  ways.set(s, way);
  return way;
}
export const wayOf = (s: Engine['trip']): Way =>
  ways.get(s) ?? {leg: s.leg, back: s.dir < 0, turned: 0, low: 0, high: Infinity, dir: s.dir};
/** seconds the sheet transition takes */
const PULL = 1.45;

export interface Page {
  station(): number;
  wanted(): number | null;
}

export function makeClock(e: Engine, page: Page) {
  const {trip: s, legs, places, last} = e,
    at = V(),
    was = V();
  /** long jumps so far: the sheet and the portal take turns */
  let jumps = 0;
  const ease = (k: number) => 1 - Math.exp(-s.dt * k);

  function pickGoal() {
    const u = page.station(),
      ask = page.wanted();
    if (ask !== null) s.goal = ask;
    else if (u > s.station + 1e-4) s.goal = Math.max(s.goal, Math.min(last, Math.floor(u - 0.3) + 1));
    else if (u < s.station - 1e-4) s.goal = Math.min(s.goal, Math.max(0, Math.ceil(u + 0.3) - 1));
    s.station = u;
    if (reduced) {
      s.goal = s.at = Math.round(u);
      s.since = 9;
      s.impact?.set(0, 0, 0);
    }
  }

  /** he crouches first, then jumps. True on the frame he leaves */
  function takeOff() {
    if (s.at !== null && s.intro === null && s.goal !== s.at) {
      if (s.since <= 0.55) return false;
      const long = crouchTime(places[s.at]),
        charge = s.charge + s.dt / long;
      s.charge = Math.min(1, charge);
      if (charge < 1) return false;
      s.dir = Math.sign(s.goal - s.at);
      s.leg = s.dir > 0 ? s.at : s.at - 1;
      /* he is already going at full speed: the push has carried him this far along the path */
      const flown = PERIOD * (PUSH / 2 + (charge - 1) * long);
      s.tau = s.dir > 0 ? flown : legs[s.leg].T - flown;
      s.rate = s.dir * PERIOD;
      setOut(s, legs[s.leg].T);
      s.at = null;
      s.charge = 0;
      return true;
    }
    if (s.at !== null) s.charge = Math.max(0, s.charge - s.dt * 4);
    return false;
  }

  /** what he brings with him as he arrives */
  function strike(to: number) {
    const l = legs[s.leg],
      way = wayOf(s),
      back = s.rate < 0,
      end = back ? 0 : l.T,
      step = back ? 1e-3 : -1e-3;
    l.flown(end, way.back, at, way.turned);
    l.flown(end + step, way.back, was, way.turned);
    const [x, y, z] = places[to].position;
    (s.short ||= V()).set(at.x - x, at.y - y - HIP, at.z - z);
    (s.impact ||= V()).subVectors(at, was).multiplyScalar(Math.abs(s.rate) / Math.abs(step));
    s.struck = true;
  }

  /** flies on. A change of mind is answered at once: his speed eases through nothing and he runs back along the path
      he came by */
  function fly() {
    if (s.at !== null) return;
    let way = ways.get(s);
    /* put into a flight from outside (the test hook) */
    if (!way || way.leg !== s.leg || way.dir !== s.dir) way = setOut(s, legs[s.leg].T);
    const position = s.leg + s.tau / legs[s.leg].T,
      want = s.goal > position ? 1 : -1,
      behind = Math.abs(s.goal - position);
    s.rate += (want * (PERIOD + clamp(behind - 1) * 0.35) - s.rate) * ease(7);
    s.dir = s.rate < 0 ? -1 : 1;
    if (s.dir !== way.dir && s.dir < 0 !== way.back)
      way.turned = Math.max(way.turned, way.back ? legs[s.leg].T - s.tau : s.tau);
    way.dir = s.dir;
    s.tau += s.rate * s.dt;
    way.low = Math.min(way.low, s.tau);
    way.high = Math.max(way.high, s.tau);
    /* far away? the spider pulls the view off like a sheet, and he is already on the last leg underneath */
    const lastLeg = want > 0 ? s.goal - 1 : s.goal,
      phase = s.dir > 0 ? s.tau / legs[s.leg].T : 1 - s.tau / legs[s.leg].T;
    const farOff = s.dir === want && (want > 0 ? lastLeg > s.leg : lastLeg < s.leg);
    if (farOff && phase > 0.2 && !s.pull && !s.wipe) {
      e.post.keep(e.scene, e.camera);
      sound.swish();
      s.pull = 1e-4;
      e.post.uniforms.uSide.value = want;
      e.post.uniforms.uPortal.value = jumps++ % 2;
      const f = s.tau / legs[s.leg].T;
      s.leg = lastLeg;
      s.tau = f * legs[s.leg].T;
      s.rate = s.dir * PERIOD;
      setOut(s, legs[s.leg].T);
      s.snap = true;
    }
    const T = legs[s.leg].T,
      arrived = s.tau >= T && s.rate > 0 ? s.leg + 1 : s.tau <= 0 && s.rate < 0 ? s.leg : null;
    if (arrived !== null) {
      strike(arrived);
      s.at = arrived;
      /* the frame has run a little past the touchdown: that time has already gone by at the stop */
      s.since = (s.dir > 0 ? s.tau - T : -s.tau) / Math.abs(s.rate);
      s.charge = 0;
    }
  }

  return (raw: number, forced?: number) => {
    /* down to 15 pictures a second he keeps his speed */
    s.dt = (forced || clamp(raw / 1000, 0.001, 0.066)) * (s.intro !== null && s.hurry ? 2.4 : 1);
    /* slow motion from the developer panel. A frame stepped by hand keeps its own length */
    if (import.meta.env.DEV && !forced && warp.speed) s.dt *= warp.speed;
    if (!reduced) s.time += s.dt;
    pickGoal();
    s.since += s.dt;
    const left = takeOff();
    if (s.intro !== null) {
      s.intro += s.dt;
      s.goal = 0;
    }
    if (!left) fly();
    if (s.wipe > 0) s.wipe = Math.max(0, s.wipe - s.dt / 0.62);
    if (s.pull > 0) {
      s.pull += s.dt / PULL;
      if (s.pull >= 1) s.pull = 0;
    }
    const p = s.pointer;
    p.sx += (p.x - p.sx) * ease(4);
    p.sy += (p.y - p.sy) * ease(4);
  };
}
