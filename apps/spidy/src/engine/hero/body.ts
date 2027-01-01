/* turns the wanted pose into a moving body: weight, springs, planted feet, eyes, and where his hands end up */
import * as THREE from 'three';
import {reduced} from '@/app/store';
import type {Engine} from '@/engine/core/engine';
import {hangs} from '@/engine/core/state';
import {HIP} from '@/engine/flight/leg';
import {clamp, deg, smoothstep as ss, UP, V} from '@/engine/lib/math';
import {footing, handover, springs} from './motion';
import {mix} from './poseBlend';
import type {Pose} from './poses';
import {push} from './resting';

/** the hero is modelled 1 unit = 1 metre; the city is drawn larger */
export const SCALE = 1.7;

const FEET = ['lf', 'rf'] as const,
  /** seconds his feet take to leave the spot they stood on for the pose, and to find the floor as he comes down */
  LEAVE = 0.26,
  MEET = 0.12;

export function makeBody(e: Engine) {
  const {trip: s, motion: m, hero, places, legs, points, scenes} = e,
    joints = springs(),
    soles = footing(SCALE),
    passing = handover(FEET),
    pose = {} as Pose;
  const {rotation, velocity} = m,
    want = new THREE.Quaternion(),
    middle = new THREE.Quaternion(),
    before = new THREE.Quaternion(),
    inverse = new THREE.Quaternion(),
    q1 = new THREE.Quaternion();
  const lastCenter = V(),
    lastVelocity = V(),
    load = V(),
    spin = V(),
    tmp = V(),
    tmp2 = V(),
    shoulder = V(),
    arm = V();
  const under = V();
  let wasPlanted = true,
    /** in the last picture: his soles were held to the floor, and he was at a stop */ stood = false,
    rests = true,
    /** turned to look back over his shoulder, 0 to 1 */ regret = 0,
    mood = 0,
    /** 0 waiting, 1 at work. Work is quicker, and he changes pace gradually */ pace = 0;
  const ease = (k: number) => 1 - Math.exp(-s.dt * k);
  const performing = () => (s.at !== null && scenes[s.at].performer?.active) || false;

  /** two soft steps in a row: turns ease in as well as out. On the ground head and chest lead, the hips come after */
  function turn(stiff: boolean) {
    want.setFromAxisAngle(UP, m.yaw);
    want.multiply(q1.setFromAxisAngle(tmp2.set(0, 0, 1), -m.roll));
    want.multiply(q1.setFromAxisAngle(tmp2.set(1, 0, 0), m.pitch));
    pace += ((performing() ? 1 : 0) - pace) * ease(5);
    const quick = s.at !== null && s.trick === 0 ? 17 + 29 * pace : 46;
    if (stiff) {
      rotation.copy(want);
      middle.copy(want);
    } else {
      middle.slerp(want, ease(quick));
      rotation.slerp(middle, ease(quick));
    }
    const facing = tmp.set(0, 0, 1).applyQuaternion(rotation),
      now = Math.atan2(facing.x, facing.z);
    if (s.at !== null && s.trick === 0 && !stiff) {
      const ahead = clamp(deg(Math.atan2(Math.sin(m.yaw - now), Math.cos(m.yaw - now))), -70, 70);
      m.target.sp[1] += ahead * 0.14;
      m.target.ch[1] += ahead * 0.24;
      m.target.hd[1] += ahead * 0.45;
    }
    return now;
  }

  /** limbs drag behind every change of speed and every spin */
  function weight(stiff: boolean) {
    const {dt} = s,
      {center, target} = m,
      airborne = s.at === null || hangs(places[s.at]);
    inverse.copy(rotation).invert();
    if (stiff) {
      velocity.set(0, 0, 0);
      load.set(0, 0, 0);
      lastCenter.copy(center);
    } else {
      tmp.subVectors(center, lastCenter).divideScalar(dt);
      lastCenter.copy(center);
      lastVelocity.copy(velocity);
      velocity.lerp(tmp, ease(28));
      tmp.subVectors(velocity, lastVelocity).divideScalar(dt);
      if (s.at === null) tmp.y += 34 * s.rate * s.rate;
      if (!airborne) tmp.set(0, 0, 0);
      tmp
        .multiplyScalar(-0.00085)
        .addScaledVector(velocity, airborne ? -0.0026 : 0)
        .clampLength(0, 0.2 * (1 - 0.8 * m.sprint))
        .applyQuaternion(inverse);
      load.lerp(tmp, ease(14));
      /* turning speed, seen from his own body */
      q1.copy(before).invert().multiply(rotation);
      if (q1.w < 0) q1.set(-q1.x, -q1.y, -q1.z, -q1.w);
      spin
        .set(q1.x, q1.y, q1.z)
        .multiplyScalar(2 / dt)
        .clampLength(0, 14);
      if (airborne || s.trick > 0.2) {
        for (const [k, g] of [
          ['lh', 0.8],
          ['rh', 0.8],
          ['lf', 1],
          ['rf', 1.15],
        ] as const) {
          const q = target[k];
          tmp2.set(q[0], q[1] - 1.04, q[2]);
          tmp.crossVectors(spin, tmp2).multiplyScalar(-0.011).clampLength(0, 0.16).add(load);
          push(q, tmp.x * g, tmp.y * g, tmp.z * g);
        }
        target.ch[0] -= load.z * 40;
        target.hd[0] -= load.z * 30;
      }
    }
    before.copy(rotation);
  }

  /** in the air his eyes stay on where he is going, however the body turns, and on the landing spot at the end */
  function lookAhead() {
    const {target} = m,
      to = s.dir > 0 ? s.leg + 1 : s.leg,
      [x, y, z] = places[to].position,
      left = s.dir > 0 ? legs[s.leg].T - s.tau : s.tau;
    tmp.copy(m.heading);
    tmp.y = clamp(velocity.y / Math.max(10, Math.hypot(velocity.x, velocity.z)), -0.7, 0.5);
    tmp2.set(x, y + (hangs(places[to]) ? 1 : -0.6), z).sub(m.center);
    if (tmp2.lengthSq() > 1) tmp.lerp(tmp2.normalize(), ss(1.1, 0.4, left) * (1 - ss(0.3, 0.05, left)));
    tmp.normalize().applyQuaternion(inverse);
    /* wanted back the way he came: he cannot turn round in the air, but he looks there at once */
    regret += (((s.goal - to) * s.dir < 0 ? 1 : 0) - regret) * ease(8);
    target.sp[1] += 12 * regret;
    target.ch[1] += 22 * regret;
    const see = ss(-0.1, 0.55, tmp.z) * 0.7 * (1 - 0.7 * m.sprint),
      side = deg(Math.atan2(tmp.x, tmp.z)) - target.hr[1] - target.sp[1] - target.ch[1],
      up = deg(-Math.asin(clamp(tmp.y, -1, 1))) - target.hr[0] - target.sp[0] - target.ch[0];
    target.hd[1] += (clamp(side, -60, 60) - target.hd[1]) * see;
    target.hd[0] += (clamp(up, -58, 40) - target.hd[0]) * see;
    target.hd[1] += (55 - target.hd[1]) * regret;
  }

  /** every joint is on its own spring, so parts start, overshoot and settle at different times */
  function spring(stiff: boolean) {
    const {target, planted, aim} = m;
    if (stiff) {
      mix(target, target, 0, pose);
      joints.reset(target);
      return;
    }
    /* coming down: the feet are planted where they touch, not eased on to the floor */
    if (planted && !wasPlanted && s.since < 0.1) soles.touch();
    wasPlanted = planted;
    const quick =
      m.sprint > 0.2
        ? 3.2
        : s.at !== null && s.since < 0.3
          ? 1.7
          : Math.max(aim ? 1.35 : 1, s.at === null ? 1 : 1 + 0.6 * pace);
    joints.update(target, s.dt, quick, planted, pose);
  }

  function place(stiff: boolean, facing: number) {
    const {root, arms} = hero;
    root.quaternion.copy(rotation);
    root.position.set(0, -HIP, 0).applyQuaternion(rotation).add(m.center);
    /* a support that gives way takes his feet with it */
    const give = m.support ?? tmp.set(0, 0, 0);
    soles.ride(tmp2.subVectors(give, under));
    under.copy(give);
    m.support?.set(0, 0, 0);
    const stands = m.planted && !stiff;
    if (stands) soles.update(m.target, pose, root.position, rotation, facing, s.dt, s.act, e.idle.air, s.charge > 0.55);
    else soles.release();
    if (s.at !== null && places[s.at].stance === 'stand')
      for (const k of ['lh', 'rh'] as const) pose[k][1] = Math.max(0.1, pose[k][1]);
    /* the body is held low or high by a landing or a push: hands and soles stay where the pose puts them in the world */
    if (m.sink) for (const k of ['lh', 'rh', 'lf', 'rf'] as const) pose[k][1] += m.sink / SCALE;
    const on = s.at !== null;
    if (stiff) passing.clear();
    else passing.update(pose, s.dt, on !== rests || stands !== stood ? (on && !rests ? MEET : LEAVE) : null);
    stood = stands;
    rests = on;
    /* on their way down they do not go through the floor */
    const floor = (m.held.floor = stands ? 0.085 + Math.max(0, m.sink ?? 0) / SCALE : undefined);
    if (floor) for (const k of FEET) pose[k][1] = Math.max(pose[k][1]!, floor);
    /* spring() writes a fresh pose every frame, so this is never added twice */
    m.sink = 0;
    inverse.copy(rotation).invert();
    for (const [k, side] of [
      ['L', 1],
      ['R', -1],
    ] as const) {
      const h = m.held[k];
      if (h.w <= 0) continue;
      if (h.real) arms[k].up.getWorldPosition(shoulder);
      else
        shoulder
          .set(side * 0.215, 1.52, 0)
          .multiplyScalar(SCALE)
          .applyQuaternion(rotation)
          .add(root.position);
      h.dir.subVectors(h.to!, shoulder).normalize().applyQuaternion(inverse);
    }
  }

  /** the lenses of his mask narrow and widen */
  function eyes() {
    const {at, since, charge} = s,
      blink = s.time % 4.7 < 0.11 ? -0.75 : 0,
      flips = at === null && Math.abs(m.pitch) > 1.4;
    const wants = reduced
      ? 0
      : m.senseFor > 0
        ? 1
        : m.aim
          ? m.aim.phase === 'back'
            ? 0
            : -0.85
          : at === null
            ? flips
              ? 0.8
              : m.sprint > 0.3
                ? -0.6
                : 0
            : performing()
              ? scenes[at].performer!.squint()
              : !hangs(places[at]) && since < 0.8
                ? -0.8
                : charge > 0.2
                  ? -0.6
                  : e.idle.mood || blink;
    mood += (wants - mood) * ease(wants === blink && blink ? 40 : 18);
    hero.mood(s.snap ? wants : mood);
  }

  function hair(stiff: boolean) {
    const {rotation: r} = hero.hair;
    if (stiff) {
      r.set(0, 0, 0);
      return;
    }
    const x = clamp(-spin.x * 0.05 + load.z * 2.2 - load.y * 0.8, -0.45, 0.35) + Math.sin(s.time * 1.6) * 0.015,
      z = clamp(-spin.y * 0.035 - load.x * 2, -0.35, 0.35);
    r.x += (x - r.x) * ease(9);
    r.z += (z - r.z) * ease(9);
  }

  /** where his hands, chest and head are now, for the threads and the stops */
  function report() {
    const {arms} = hero,
      {aim} = m;
    hero.root.updateMatrixWorld(true);
    /* threads leave from the shooter on the inside of the wrist, just past the cuff, and run over the palm */
    arms.L.hand.localToWorld(points.palmL.set(0, -0.07, 0.02));
    arms.L.hand.localToWorld(points.handL.set(0, 0.012, 0.028));
    arms.R.hand.localToWorld(points.palmR.set(0, -0.07, 0.02));
    arms.R.hand.localToWorld(points.handR.set(0, 0.012, 0.028));
    hero.chest.getWorldPosition(points.chest);
    hero.head.localToWorld(points.head.set(0, 0.1, 0));
    /* the web may leave only once the posed arm lies on the line to the target. On a web that is close by, so the wrist
       may be a little off the line */
    m.aligned = false;
    if (aim) {
      arms[aim.arm].up.getWorldPosition(shoulder);
      arm.subVectors(aim.arm === 'L' ? points.handL : points.handR, shoulder).normalize();
      m.aligned = arm.dot(tmp.subVectors(aim.to, shoulder).normalize()) > (m.cling > 0.5 ? 0.9 : 0.992);
    }
  }

  return () => {
    const stiff = s.snap || reduced,
      facing = turn(stiff);
    weight(stiff);
    if (s.at === null && !stiff) lookAhead();
    spring(stiff);
    place(stiff, facing);
    eyes();
    const gaze = (reduced || m.air > 0.3 || s.intro !== null ? 0 : 1 - (m.aim ? m.aim.body : 0)) * (1 + m.sense * 0.9);
    hero.pose(
      pose,
      s.time,
      {x: s.pointer.sx * gaze, y: s.pointer.sy * gaze},
      m.held,
      reduced ? 0 : 1,
      stiff ? 0 : s.dt,
    );
    hair(stiff);
    report();
  };
}
