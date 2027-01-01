/* the flight camera itself, without its last nudge to keep all of him in the picture, over the swings above water */
import * as THREE from 'three';
import {describe, expect, it, vi} from 'vitest';
import {siteFor} from '@/engine/city/crane';
import {overWater, SHORE_X} from '@/engine/city/layout';
import {arrival, makeLeg} from '@/engine/flight/leg';
import {rad, smoothstep as ss, V} from '@/engine/lib/math';
import {stops} from '@/stops/scenes';
import {makeFollow} from './follow';
import {MOST, overInlet} from './water';

vi.mock('./keep', () => ({makeKeep: () => () => {}}));

/** of him, head to foot */
const TALL = 1.9;

const places = stops.map(s => s.place),
  legs = places.slice(0, -1).map((p, i) => {
    const next = places[i + 1];
    return makeLeg(p.position, next.position, i, p.wallRun, p.stance === 'cling', [arrival(p), arrival(next)]);
  }),
  wet = legs.flatMap((l, k) => [0, 1].flatMap(n => (overWater(l.anchors[n]) ? [{l, k, n}] : [])));

describe('a swing over water', () => {
  it('has its mast on land', () => {
    expect(wet.length).toBeGreaterThan(0);
    for (const {l, k, n} of wet) {
      const a = l.anchors[n],
        {yaw, reach} = siteFor(a, l, n, [], {stops: places, legs}, k),
        x = a.x + Math.cos(yaw) * reach,
        z = a.z + Math.sin(yaw) * reach;
      expect(x).toBeGreaterThan(SHORE_X);
      expect(overWater({x, z}) && x < -14).toBe(false);
    }
  });

  it.each([
    ['a desktop', 1440, 900],
    ['a phone', 390, 844],
  ])('keeps him in the picture and readable on %s while the web hangs over water, both ways', (_, width, height) => {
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
      motion = {center: V(), air: 0, hug: 0, introWeight: 0, roll: 0, speed: 25, hit: 0};
    for (const {l, k, n} of wet)
      for (const dir of [1, -1]) {
        const s = {
            at: null,
            leg: k,
            tau: 0,
            dir,
            since: 9,
            dt: 1 / 60,
            snap: true,
            intro: null,
            trick: 0,
            pointer: {sx: 0, sy: 0},
          },
          follow = makeFollow({
            trip: s,
            motion,
            view: {narrow, fov, width, height, shots},
            camera,
            places,
            legs,
          } as unknown as Parameters<typeof makeFollow>[0]);
        for (let c = 0; c <= l.T; c += s.dt) {
          s.tau = dir > 0 ? c : l.T - c;
          l.flown(s.tau, dir < 0, motion.center);
          motion.air = ss(0, 1, s.tau) * ss(0, 1.15, l.T - s.tau);
          follow.update();
          s.snap = false;
          if (s.tau < l.ends[n * 2] || s.tau > l.ends[n * 2 + 1]) continue;
          const on = motion.center.clone().project(camera);
          expect(Math.abs(on.x)).toBeLessThan(0.95);
          /* clear of the menu */
          expect(on.y).toBeLessThan(1 - 150 / height);
          expect(on.y).toBeGreaterThan(-0.9);
          /* his height as a share of the picture's */
          const top = motion.center.clone().add(V(0, TALL / 2, 0)),
            foot = motion.center.clone().add(V(0, -TALL / 2, 0));
          expect((top.project(camera).y - foot.project(camera).y) / 2).toBeGreaterThan(0.05);
        }
      }
  });

  it.each([
    ['a desktop', 40],
    ['a phone', 46],
  ])('never steps back further than it may on %s', (_, fov) => {
    /* what `follow` asks for, wider than the page's own view */
    const seen = fov + 12,
      center = V();
    let furthest = 0;
    for (const {l} of wet)
      for (let tau = 0; tau <= l.T; tau += 1 / 60) {
        l.flown(tau, false, center);
        furthest = Math.max(furthest, overInlet(l, tau, center, seen, V()).back);
      }
    expect(furthest).toBe(MOST);
    expect(TALL / (2 * MOST * Math.tan(rad(seen / 2)))).toBeGreaterThan(0.06);
  });
});
