/* the flight camera over the swings by the inlet, played by the page's own clock: it may not whip round or jump */
import * as THREE from 'three';
import {describe, expect, it, vi} from 'vitest';
import {makeTrip} from '@/engine/core/state';
import {makeClock, wayOf} from '@/engine/flight/clock';
import {arrival, makeLeg} from '@/engine/flight/leg';
import {rad, smoothstep as ss, V} from '@/engine/lib/math';
import {stops} from '@/stops/scenes';
import {makeFollow} from './follow';

vi.mock('./keep', () => ({makeKeep: () => () => {}}));
vi.mock('@/engine/audio/sound', () => ({zip: () => {}}));

const places = stops.map(s => s.place),
  legs = places.slice(0, -1).map((p, i) => {
    const next = places[i + 1];
    return makeLeg(p.position, next.position, i, p.wallRun, p.stance === 'cling', [arrival(p), arrival(next)]);
  });

/** flies from stop `from` to stop `to`: the most the camera turns, in degrees, and moves, in one sixtieth of a second */
function fly(width: number, height: number, from: number, to: number) {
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
    motion = {center: V(), air: 0, hug: 0, introWeight: 0, roll: 0, speed: 25, hit: 0},
    trip = makeTrip(from),
    e = {trip, motion, view: {narrow, fov, width, height, shots}, camera, places, legs, last: places.length - 1},
    follow = makeFollow(e as unknown as Parameters<typeof makeFollow>[0]),
    tick = makeClock(e as unknown as Parameters<typeof makeClock>[0], {station: () => to, wanted: () => to}),
    was = V(),
    looked = V(),
    looks = V();
  trip.since = 9;
  let turn = 0,
    step = 0,
    flown = false;
  for (let frame = 0; frame < 600 && !(flown && trip.at !== null); frame++) {
    tick(0, 1 / 60);
    if (trip.at !== null) continue;
    legs[trip.leg]!.flown(trip.tau, wayOf(trip).back, motion.center, wayOf(trip).turned);
    motion.air = ss(0, 1, trip.tau) * ss(0, 1.15, legs[trip.leg]!.T - trip.tau);
    follow.update();
    trip.snap = false;
    camera.getWorldDirection(looks);
    if (flown) {
      turn = Math.max(turn, THREE.MathUtils.radToDeg(looks.angleTo(looked)));
      step = Math.max(step, camera.position.distanceTo(was));
    }
    was.copy(camera.position);
    looked.copy(looks);
    flown = true;
  }
  expect(trip.at).toBe(to);
  return {turn, step};
}

describe('the flight camera by the inlet', () => {
  it.each([
    ['a desktop', 1440, 900],
    ['a phone', 390, 844],
  ])('turns and moves evenly on %s, both ways', (_, width, height) => {
    for (const [from, to] of [
      [2, 3],
      [3, 2],
      [3, 4],
      [4, 3],
    ]) {
      const {turn, step} = fly(width, height, from!, to!);
      expect(turn).toBeLessThan(2.4);
      expect(step).toBeLessThan(1);
    }
  });
});
