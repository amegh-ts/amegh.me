/* camera: framed at a stop, trailing the line of travel in flight, and a tracking shot for the entrance */
import type * as THREE from 'three';
import {reduced} from '@/app/store';
import type {Engine} from '@/engine/core/engine';
import {hangs} from '@/engine/core/state';
import {AVE, INLET} from '@/engine/city/layout';
import {HIP} from '@/engine/flight/leg';
import {clamp, deg, lerpAngle, rad, smoothstep as ss, V} from '@/engine/lib/math';
import {TALL} from './framing';
import {makeKeep} from './keep';
import {tilt} from './tilt';
import {WALL_VIEW} from './wall';
import {overInlet} from './water';

const angles = (v: THREE.Vector3) => [Math.atan2(v.x, v.z), Math.asin(clamp(v.y / v.length(), -1, 1)), v.length()];

/** how far in from the building line the camera is held, and over what distance it eases into that */
const CLEAR = 1.4,
  SOFT = 1.5;
/** `v`, bent smoothly so that it never passes `most` */
const under = (v: number, most: number) =>
  v <= most - SOFT ? v : v >= most + SOFT ? most : v - (v - most + SOFT) ** 2 / (4 * SOFT);

/** flight seconds the camera takes to come round behind him, or back to a stop's own view: at least `QUICK`, and
    `CALM` more for every radian of the way, so a long way round is a sweep and not a whip */
const QUICK = 1.15,
  CALM = 1.6;
const sweep = (way: number, time: number) => 1 - ss(0, Math.max(QUICK, Math.abs(way) * CALM), time);
/** the short way round from angle `from` to angle `to` */
const round = (from: number, to: number) => lerpAngle(from, to, 1) - from;

export function makeFollow(e: Engine) {
  const {trip: s, motion: m, view, camera, places, legs} = e;
  const look = V(),
    /** what the camera looks at, eased */ focus = V(),
    way = V(),
    tmp = V(),
    tmp2 = V(),
    close = V(),
    track = V(),
    aim = V();
  const keep = makeKeep(e);
  let zoom = 8;
  const middle = (i: number) => places[i].middle ?? TALL * 0.5;

  /** the whole entrance: long lens while he is far, a close low spot for the landing, then the page's own view */
  function entrance() {
    const {center, landed, settle, hit} = m,
      {narrow, fov, shots} = view,
      [x, y, z] = places[0].position,
      q = 1 - ss(0, 1, settle),
      first = s.intro! < 0.05;
    tmp.set(x, y + middle(0), z);
    tmp2.copy(tmp).add(shots[0].offset);
    close.copy(shots[0].offset).multiplyScalar(narrow ? 0.8 : 0.66);
    close.y = -0.35;
    close.add(tmp);
    camera.position.lerpVectors(tmp2, close, q);
    track.copy(center);
    if (landed) track.set(x, y + (narrow ? 0.5 : 0.75), z);
    if (first) aim.copy(track);
    else aim.lerp(track, 1 - Math.exp(-s.dt * (landed ? 9 : 16)));
    camera.position.y += Math.sin(s.since * 46) * -0.22 * hit;
    camera.up.set(0, 1, 0);
    camera.lookAt(tmp2.copy(aim).lerp(tmp, 1 - q));
    camera.rotateZ(Math.sin(s.since * 38) * 0.018 * hit + (landed ? 0 : -m.roll * 0.12));
    const away = camera.position.distanceTo(center),
      lens = clamp(deg(2 * Math.atan(TALL / (2 * (narrow ? 0.3 : 0.46) * away))), 8, fov + 10);
    zoom = first ? lens : zoom + (lens - zoom) * (1 - Math.exp(-s.dt * 8));
    camera.fov = zoom + (fov - zoom) * (1 - q);
  }

  function update() {
    const {at, leg, tau, dir, since, dt} = s,
      {center, air, hug} = m,
      {narrow, fov, width, height, shots} = view;
    const near = at ?? leg,
      far = at ?? leg + 1,
      part = at !== null ? 0 : ss(0, 1, tau / legs[leg].T),
      between = (a: number, b: number) => a + (b - a) * part;
    const [A, B] = [places[near].position, places[far].position],
      a = angles(shots[near].offset),
      b = angles(shots[far].offset);
    let azimuth = lerpAngle(a[0], b[0], part),
      elevation = between(a[1], b[1]),
      distance = between(a[2], b[2]);
    look.set(between(A[0], B[0]), 0, between(A[2], B[2]));
    const feet = at !== null && !hangs(places[at]) ? A[1] : center.y - HIP,
      level = feet + between(middle(near), middle(far));
    look.y = level + (s.trick > 0 ? (center.y - HIP - A[1]) * 0.6 : 0);
    if (at === null) {
      const l = legs[leg];
      l.rail(tau, tmp);
      tmp2.copy(center).lerp(tmp, 0.38 * air * (1 - hug));
      look.set(tmp2.x, level + (tmp2.y - level) * air, tmp2.z);
      /* beside a wall the camera keeps to the open side and sees along it */
      let bias = Math.sin((tau / l.T) * Math.PI * 2) * 0.42;
      if (l.wall) bias += (l.wall.side * Math.sign(l.left.x) * WALL_VIEW.out - bias) * hug;
      tmp.copy(l.F).negate().addScaledVector(l.left, bias);
      /* each stop's view is a way round from straight behind him, and is let go of, or come to, in its own time */
      const behind = Math.atan2(-l.F.x, -l.F.z),
        leaving = round(behind, a[0]),
        coming = round(behind, b[0]);
      azimuth =
        behind +
        round(behind, Math.atan2(tmp.x, tmp.z)) * air +
        leaving * sweep(leaving, tau) +
        coming * sweep(coming, l.T - tau);
      elevation += (rad(1.5) - elevation) * air;
      distance += ((narrow ? 12.5 : 8.8) - distance) * air;
      if (l.wall) distance += WALL_VIEW.back * hug * air;
      look.addScaledVector(l.F, 2.2 * air * dir);
      if (l.wall) look.x += l.wall.side * WALL_VIEW.aside * hug * air;
      const water = overInlet(l, tau, center, fov + 12, look);
      distance += Math.max(0, water.back - distance) * water.w;
    }
    if (s.snap || s.reframe) focus.copy(look);
    else focus.lerp(look, 1 - Math.exp(-dt * (9 + (3 + 16 * hug) * Math.min(1, air * 4))));
    /* in a deep dive or a high throw he stays inside the frame */
    if (at === null && air > 0) {
      const room = distance * 0.3;
      focus.y += (clamp(focus.y, center.y - room, center.y + room) - focus.y) * air;
    }
    /* a tilted phone peeks round him while he is at rest; flights have their own camera */
    const lean = tilt(dt),
      still = reduced ? 0 : (1 - air) * (1 - m.introWeight);
    azimuth += lean.yaw * still;
    elevation += lean.pitch * still;
    way.set(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation));
    camera.position.copy(focus).addScaledVector(way, distance);
    if (!reduced && !narrow && m.introWeight === 0) {
      camera.position.x += Math.cos(azimuth) * s.pointer.sx * 0.55;
      camera.position.z -= Math.sin(azimuth) * s.pointer.sx * 0.55;
      camera.position.y += s.pointer.sy * 0.3;
    }
    camera.position.y = Math.max(camera.position.y, 2);
    /* over the avenue the camera stays between its two rows of buildings. On the inlet's side there is no west row to
       stay inside of, so the hold is off there, eased in at the inlet's two banks */
    const z = camera.position.z,
      open = camera.position.x < 0 ? ss(INLET[0], INLET[0] + 8, z) * (1 - ss(INLET[1] - 8, INLET[1], z)) : 0,
      over = air * (1 - ss(AVE - 1.5, AVE + 0.5, Math.abs(center.x))) * (1 - open);
    if (over > 0) {
      const x = camera.position.x,
        held = Math.sign(x) * under(Math.abs(x), Math.max(AVE - CLEAR, Math.abs(center.x) + 0.2));
      camera.position.x += (held - x) * over;
    }
    camera.up.set(0, 1, 0);
    camera.lookAt(focus);
    const hit = (m.hit = !reduced && at !== null && !hangs(places[at]) && since < 0.6 ? Math.exp(-since * 9) : 0);
    if (hit) {
      camera.position.y -= Math.sin(since * 46) * 0.2 * hit;
      camera.rotateZ(Math.sin(since * 38) * 0.012 * hit);
    }
    if (!reduced && at === null) camera.rotateZ(-(s.bank ?? m.roll * dir) * 0.22 * air);
    camera.fov = fov + air * (9 + clamp((m.speed - 20) / 12) * 7);
    if (m.introWeight > 0) entrance();
    const free = (1 - air) * (1 - m.introWeight),
      x = between(shots[near].x, shots[far].x) * free,
      y = between(shots[near].y, shots[far].y) * free;
    camera.setViewOffset(width, height, (-x * width) / 2, (y * height) / 2, width, height);
    camera.updateMatrixWorld();
    keep();
  }
  return {update, focus};
}
