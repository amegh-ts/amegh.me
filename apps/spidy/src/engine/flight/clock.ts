/* the page picks a goal, the flight itself runs on its own clock. Everything about "where is he now" is decided here */
import {reduced} from '@/app/store';
import * as sound from '@/engine/audio/sound';
import type {Engine} from '@/engine/core/engine';
import {hangs} from '@/engine/core/state';
import {clamp, V} from '@/engine/lib/math';

/** playback speed of a flight */
export const PERIOD = 1.75;
/** seconds the sheet transition takes */
const PULL = 1.45;

export interface Page {
  station(): number;
  wanted(): number | null;
}

export function makeClock(e: Engine, page: Page) {
  const {trip: s, legs, places, last} = e,
    at = V();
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
    }
  }

  /** he crouches first, then jumps */
  function takeOff() {
    if (s.at !== null && s.intro === null && s.goal !== s.at) {
      if (s.since <= 0.55) return;
      const place = places[s.at];
      s.charge = Math.min(1, s.charge + s.dt / (place.stance === 'cling' ? 0.34 : hangs(place) ? 0.18 : 0.3));
      if (s.charge < 1) return;
      s.dir = Math.sign(s.goal - s.at);
      s.leg = s.dir > 0 ? s.at : s.at - 1;
      s.tau = s.dir > 0 ? 0 : legs[s.leg].T;
      s.rate = s.dir;
      s.at = null;
      s.charge = 0;
    } else if (s.at !== null) s.charge = Math.max(0, s.charge - s.dt * 4);
  }

  function fly() {
    if (s.at !== null) return;
    const position = s.leg + s.tau / legs[s.leg].T,
      want = s.goal > position ? 1 : -1,
      behind = Math.abs(s.goal - position);
    s.rate += (want * (PERIOD + Math.min(1, Math.max(0, behind - 1)) * 0.35) - s.rate) * ease(7);
    /* time stretches at the top of a flip and rushes through the bottom of a swing */
    const beat = legs[s.leg].at(s.tau, at);
    s.tau +=
      s.rate *
      s.dt *
      (1 - 0.3 * beat.wall) *
      (beat.seg === 2
        ? 1 - 0.45 * Math.sin(Math.PI * beat.p)
        : beat.seg % 2
          ? 1 + 0.12 * Math.sin(Math.PI * beat.p)
          : 1);
    s.dir = s.rate < 0 ? -1 : 1;
    /* far away? the spider pulls the view off like a sheet, and he is already on the last leg underneath */
    const lastLeg = want > 0 ? s.goal - 1 : s.goal,
      phase = s.dir > 0 ? s.tau / legs[s.leg].T : 1 - s.tau / legs[s.leg].T;
    const farOff = s.leg !== lastLeg && s.dir === want && (want > 0 ? lastLeg > s.leg : lastLeg < s.leg);
    if (farOff && phase > 0.2 && !s.pull && !s.wipe) {
      e.post.keep(e.scene, e.camera);
      sound.zip();
      s.pull = 1e-4;
      e.post.uniforms.uSide.value = want;
      e.post.uniforms.uPortal.value = jumps++ % 2;
      const f = s.tau / legs[s.leg].T;
      s.leg = lastLeg;
      s.tau = f * legs[s.leg].T;
      s.rate = s.dir * PERIOD;
      s.snap = true;
    }
    const arrived = s.tau >= legs[s.leg].T && s.rate > 0 ? s.leg + 1 : s.tau <= 0 && s.rate < 0 ? s.leg : null;
    if (arrived !== null) {
      s.at = arrived;
      s.since = s.charge = 0;
    }
  }

  return (raw: number, forced?: number) => {
    s.dt = (forced || clamp(raw / 1000, 0.001, 0.04)) * (s.intro !== null && s.hurry ? 2.4 : 1);
    if (!reduced) s.time += s.dt;
    pickGoal();
    s.since += s.dt;
    takeOff();
    if (s.intro !== null) {
      s.intro += s.dt;
      s.goal = 0;
    }
    fly();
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
