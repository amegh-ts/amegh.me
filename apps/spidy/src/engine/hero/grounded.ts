/* at a stop: standing, sitting or hanging, landing, crouching */
import {reduced} from '@/app/store';
import type {Engine} from '@/engine/core/engine';
import {hangs} from '@/engine/core/state';
import {crouchTime, PUSH, pushing} from '@/engine/flight/clock';
import {lean} from '@/engine/flight/lean';
import {HIP, PERIOD} from '@/engine/flight/leg';
import {lerpAngle, rad, smoothstep as ss, V} from '@/engine/lib/math';
import {makeCatch, runOut, SPRING, squat, WEIGHT} from './impact';
import {mix} from './poseBlend';
import {POSES, type Pose} from './poses';
import {makeResting} from './resting';

/** length of the thread he hangs from */
export const HANG_LENGTH = 15;
/** how far round toward the way he will fly he turns on his feet: the rest he does in the leap */
const READY = 0.4;
/** how far into the crouch an easy landing folds him */
const KNEES = 0.45;

export function makeGrounded(e: Engine) {
  const {trip: s, motion: m, legs, places, last, scenes, threads, stopYaw} = e,
    stopPose = makeResting(e),
    blend = {} as Pose,
    anchor = V(),
    facing = V(),
    spot = V(),
    from = V(),
    still = V(),
    caught = makeCatch(HANG_LENGTH);
  const copy = () => mix(m.target, m.target, 0, blend);
  const face = () => facing.set(Math.sin(m.yaw), 0, Math.cos(m.yaw));

  /** swing and bounce out what he arrived with, then idle on the thread, or let it go and hold on to the web behind
      him */
  function hang(i: number, crouch: number) {
    const {since, time, charge} = s,
      {center, target, held} = m,
      clinging = places[i].stance === 'cling',
      grab = (m.cling = clinging ? ss(0.2, 0.75, since) * (1 - ss(0.1, 0.9, charge)) : 0);
    anchor.set(center.x, center.y + HANG_LENGTH, center.z);
    const hit = caught(reduced ? still : (s.impact ?? still), !clinging, since),
      rest = 1 - crouch,
      /* the idle sway comes in only once the catch has quietened */
      sway = (hit.angle + Math.sin(time * 0.9) * 0.018 * ss(1, 3, since) * (1 - grab)) * rest;
    if (clinging) {
      /* a web that says where it has given to carries him itself; one that does not, gives under him here */
      if (!scenes[i].support) center.addScaledVector(hit.way, hit.along * rest).y += hit.down * rest;
    } else {
      /* the thread gives a little under the catch */
      const long = HANG_LENGTH - hit.down * rest;
      center.set(anchor.x, anchor.y - long * Math.cos(sway), anchor.z).addScaledVector(hit.way, long * Math.sin(sway));
    }
    /* the thread has his right hand, unless what he does here pulls harder at it: on a web he points with either */
    const carry = ss(0, 0.15, since) * (1 - ss(0.1, 0.6, grab));
    if (carry >= held.R.w) {
      held.R.w = carry;
      held.R.to = anchor;
      held.R.free = false;
    }
    if (clinging) {
      copy();
      mix(POSES.hangOpen, blend, grab, target);
    }
    const gone = (since - 0.45) / 0.6;
    /* his weight, and on top of it what the give of the thread adds and takes as he bobs on it */
    const pull = Math.max(0, WEIGHT - hit.down * SPRING) * (1 - grab);
    if (!clinging) threads.use(1, {hand: 'R', end: anchor, f: 1, pull});
    else if (grab < 0.4) threads.use(0, {hand: 'R', end: anchor, f: charge > 0 ? ss(0.3, 0.75, charge) : 1, pull});
    else if (charge === 0 && gone < 1) threads.use(0, {hand: null, end: anchor, f: 1, fall: Math.max(0, gone)});
    [m.pitch, m.roll] = lean(center, anchor, face());
    m.pitch *= 1 - grab;
    m.roll *= 1 - grab;
    e.idle.thread(anchor);
  }

  /** the body goes on the way it was going: the legs brake the fall, the last of the way is run out on his feet, and he
      rises into the stop's own pose */
  function landing(i: number, crouch: number) {
    const {impact, short, since} = s;
    if (!impact || reduced) return;
    const {sink, depth, rise, hard, end} = squat(Math.max(0, -impact.y), since),
      rest = 1 - crouch,
      left = short ? runOut(Math.hypot(short.x, short.z), Math.hypot(impact.x, impact.z), since) : 0;
    if (short) m.center.addScaledVector(short, left * rest);
    if (since >= end) return;
    m.center.y -= sink * rest;
    m.sink = sink * rest;
    /* from the shape he came down in toward the one the stop wants, folded as deep as the fall asks */
    copy();
    mix(POSES.touch, blend, rise, m.target);
    const hips = m.target.hips[1];
    copy();
    const low = sink / Math.max(depth, 1e-3);
    /* an easy landing is taken in the knees, hands free; only a hard one goes down to three points */
    mix(blend, POSES.coil, KNEES * (1 - hard) * low, m.target);
    copy();
    mix(blend, i % 2 ? POSES.landB : POSES.land, hard * low, m.target);
    m.target.hips[1] = hips;
  }

  /** the legs straighten and drive him, or the arm hauls on the thread, along the path he is about to fly */
  function pushOff(i: number, way: number, x: number) {
    const leg = legs[way > 0 ? i : i - 1],
      start = way > 0 ? 0 : leg.T;
    leg.flown(start + way * PERIOD * (PUSH / 2) * x * x, way < 0, spot);
    leg.flown(start, way < 0, from);
    m.center.add(spot.sub(from));
    /* his soles stay where they are until his legs are straight */
    m.sink = -Math.max(0, Math.min(0.45, spot.y));
    copy();
    mix(blend, POSES.leap, x, m.target);
    if (places[i].stance === 'hang') {
      m.held.R.reach = 0.58 - 0.2 * x;
      m.held.R.real = true;
    }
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
      long = crouchTime(place),
      crouch = ss(0, 1, (s.charge * long) / (long - PUSH));
    if (crouch > 0) m.yaw = lerpAngle(m.yaw, Math.atan2(next.F.x * way, next.F.z * way), crouch * READY);
    if (hangs(place)) hang(i, crouch);
    else landing(i, crouch);
    if (crouch > 0) {
      copy();
      mix(blend, POSES.coil, crouch, m.target);
      const x = pushing(place, s.charge);
      if (x > 0 && i + way >= 0 && i + way <= last) pushOff(i, way, x);
    }
  };
}
