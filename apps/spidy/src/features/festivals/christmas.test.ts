/* the star on the water tower may not come between the camera and him while he swings in */
import * as THREE from 'three';
import {describe, expect, it, vi} from 'vitest';
import {makeFollow} from '@/engine/camera/follow';
import {makeTrip} from '@/engine/core/state';
import {makeClock, PERIOD, wayOf} from '@/engine/flight/clock';
import {arrival, HIP, makeLeg} from '@/engine/flight/leg';
import {rad, smoothstep as ss, V} from '@/engine/lib/math';
import {stops} from '@/stops/scenes';
import {tower} from './christmas';
import type {Stage} from './stage';
import {HANG} from './star';

const screen = vi.hoisted(() => ({narrow: false}));
vi.mock('@/engine/lib/props', async original => ({
  ...(await original<object>()),
  get NARROW() {
    return screen.narrow;
  },
}));
vi.mock('@/engine/camera/keep', () => ({makeKeep: () => () => {}}));
vi.mock('@/engine/audio/sound', () => ({zip: () => {}}));
vi.mock('@/app/store', () => ({reduced: false}));

const places = stops.map(s => s.place),
  legs = places.slice(0, -1).map((p, i) => {
    const next = places[i + 1]!;
    return makeLeg(p.position, next.position, i, p.wallRun, p.stance === 'cling', [arrival(p), arrival(next)]);
  });

/** the middle of the tower's star, as the dressing hangs it */
function star() {
  const {position, azimuth} = places[0]!,
    frame = new THREE.Matrix4().compose(
      V(...position),
      new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), rad(azimuth)),
      V(1, 1, 1),
    ),
    at = V();
  let hung = 0;
  tower({
    stopFrame: () => frame,
    lights: () => {},
    add: () => {},
    /* the big one is hung first; the small ones are under the rim */
    star: (tied: THREE.Vector3, size: number) => void (hung++ || at.copy(tied).setY(tied.y - HANG * size)),
  } as unknown as Stage);
  return at;
}

/** plays the entrance: the nearest the line from the camera to him comes to `point` */
function entrance(width: number, height: number, point: THREE.Vector3) {
  const narrow = width <= 820,
    fov = narrow ? 46 : 40,
    shots = places.map(p => {
      const share = narrow ? p.phoneShare : p.share,
        a = rad(p.azimuth),
        e = rad(p.elevation);
      return {
        offset: V(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(
          3.4 / (share * 2 * Math.tan(rad(fov / 2))),
        ),
        x: 0,
        y: 0,
        floor: 0,
      };
    }),
    camera = new THREE.PerspectiveCamera(fov, width / height, 0.1, 2000),
    motion = {center: V(), air: 0, hug: 0, introWeight: 1, roll: 0, speed: 25, hit: 0, landed: false, settle: 0},
    trip = makeTrip(0),
    e = {trip, motion, view: {narrow, fov, width, height, shots}, camera, places, legs, last: places.length - 1},
    follow = makeFollow(e as unknown as Parameters<typeof makeFollow>[0]),
    tick = makeClock(e as unknown as Parameters<typeof makeClock>[0], {station: () => 0, wanted: () => 0}),
    line = new THREE.Line3(),
    [x, y, z] = places[0]!.position;
  /* as engine/core/intro.ts starts it */
  Object.assign(trip, {intro: 0, leg: 0, tau: legs[0]!.T * 0.86, at: null, dir: -1, rate: -PERIOD, snap: true});
  let near = Infinity;
  for (let frame = 0; frame < 600 && motion.settle < 1; frame++) {
    tick(0, 1 / 60);
    motion.landed = trip.at !== null;
    if (motion.landed) motion.center.set(x, y + HIP, z);
    else legs[0]!.flown(trip.tau, wayOf(trip).back, motion.center, wayOf(trip).turned);
    motion.air = motion.landed ? 0 : ss(0, 1, trip.tau) * ss(0, 1.15, legs[0]!.T - trip.tau);
    motion.settle = motion.landed ? ss(1.15, 1.95, trip.since) : 0;
    motion.introWeight = 1 - motion.settle;
    follow.update();
    trip.snap = false;
    line.set(camera.position, motion.center);
    near = Math.min(near, line.closestPointToPoint(point, true, V()).distanceTo(point));
  }
  expect(motion.settle).toBe(1);
  return near;
}

describe('the star on the water tower', () => {
  it.each([
    ['a desktop', 1280, 760],
    ['a phone', 390, 844],
  ])('stays clear of the view of him as he swings in on %s', (_, width, height) => {
    screen.narrow = width <= 820;
    /* a star is up to 0.38 from its middle to a point, and he is about as far again to each side */
    expect(entrance(width, height, star())).toBeGreaterThan(1.2);
  });
});
