/* at a stop: standing, sitting or hanging, landing, crouching */
import {reduced} from '@/app/store';
import type {Engine} from '@/engine/core/engine';
import {hangs} from '@/engine/core/state';
import {lean} from '@/engine/flight/lean';
import {HIP} from '@/engine/flight/leg';
import {lerpAngle, rad, smoothstep as ss, V} from '@/engine/lib/math';
import {mix} from './poseBlend';
import {POSES, type Pose} from './poses';
import {makeResting} from './resting';

/** length of the thread he hangs from */
export const HANG_LENGTH = 15;

export function makeGrounded(e: Engine) {
  const {trip: s, motion: m, legs, places, last, scenes, threads, stopYaw} = e,
    stopPose = makeResting(e),
    blend = {} as Pose,
    anchor = V(),
    facing = V();
  const copy = () => mix(m.target, m.target, 0, blend);
  const face = () => facing.set(Math.sin(m.yaw), 0, Math.cos(m.yaw));

  /** swing out what is left of the arrival, then idle on the thread, or let it go and hold on to the web behind him */
  function hang(i: number) {
    const {since, time, charge, dir} = s,
      {center, target, held} = m,
      clinging = places[i].stance === 'cling',
      grab = (m.cling = clinging ? ss(0.2, 0.75, since) * (1 - ss(0.1, 0.9, charge)) : 0);
    anchor.set(center.x, center.y + HANG_LENGTH, center.z);
    const sway =
        ((since < 8 ? Math.sin(since * 2.4) * Math.exp(-since * 0.75) * 0.23 : 0) + Math.sin(time * 0.9) * 0.018) *
        (1 - grab),
      f = legs[Math.max(0, i - (dir > 0 ? 1 : 0))].F;
    center.x += f.x * dir * HANG_LENGTH * Math.sin(sway);
    center.z += f.z * dir * HANG_LENGTH * Math.sin(sway) * (clinging ? 0.2 : 1);
    center.y += HANG_LENGTH * (1 - Math.cos(sway));
    held.R.w = ss(0, 0.15, since) * (1 - ss(0.1, 0.6, grab));
    held.R.to = anchor;
    if (clinging) {
      copy();
      mix(POSES.hangOpen, blend, grab, target);
    }
    const gone = (since - 0.45) / 0.6;
    if (grab < 0.4) threads.use(0, {hand: 'R', end: anchor, f: charge > 0 ? ss(0.3, 0.75, charge) : 1});
    else if (charge === 0 && gone < 1) threads.use(0, {hand: null, end: anchor, f: 1, fall: Math.max(0, gone)});
    [m.pitch, m.roll] = lean(center, anchor, face());
    m.pitch *= 1 - grab;
    m.roll *= 1 - grab;
    e.idle.thread(anchor);
  }

  /** soak up the fall, stay low for a beat, then rise into the stop's own pose */
  function landing(i: number) {
    if (s.since >= 1.5 || reduced) return;
    copy();
    mix(i % 2 ? POSES.landB : POSES.land, blend, ss(0.5, 1.45, s.since), m.target);
    /* he looks up first, the rest of him follows */
    const q = ss(0.3, 0.75, s.since) - ss(0.5, 1.45, s.since);
    for (let k = 0; k < 3; k++) m.target.hd[k] += (blend.hd[k] - m.target.hd[k]) * q * 0.6;
  }

  return (i: number) => {
    const {aim} = m,
      place = places[i],
      [x, y, z] = place.position,
      performer = scenes[i].performer;
    m.shown = i;
    m.center.set(x, y + HIP, z);
    m.yaw = stopYaw(i) + (aim ? aim.turn : 0);
    /* a big turn is made with a small hop */
    const hop = !!aim && (place.stance === 'seat' || Math.abs(aim.span) > 1.5) && aim.hop > 0.02;
    m.planted = place.stance === 'stand' && !reduced && s.trick === 0 && !hop;
    const turn = stopPose(i, m.target);
    if (performer && !reduced && !aim) m.yaw += rad(turn);
    if (performer?.active) performer.hold(m.held);

    const way = s.goal === i ? s.dir : Math.sign(s.goal - i),
      next = legs[way > 0 ? Math.min(last - 1, i) : Math.max(0, i - 1)],
      crouch = ss(0, 1, s.charge);
    if (crouch > 0) m.yaw = lerpAngle(m.yaw, Math.atan2(next.F.x * way, next.F.z * way), crouch * 0.75);
    if (hangs(place)) return hang(i);
    landing(i);
    if (crouch > 0) {
      copy();
      mix(blend, POSES.coil, crouch, m.target);
    }
  };
}
