import {describe, expect, it} from 'vitest';
import {V} from '@/engine/lib/math';
import {stops} from '@/stops/scenes';
import {HIP, makeLeg} from './leg';

const places = stops.map(s => s.place),
  legs = places
    .slice(0, -1)
    .map((p, i) => makeLeg(p.position, places[i + 1].position, i, p.wallRun, p.stance === 'cling'));

describe('a stop on a web', () => {
  legs.forEach((leg, i) => {
    if (places[i].stance !== 'cling') return;
    it(`${stops[i].id} is left over the rim, not through the web`, () => {
      const p = V(),
        [, y, z] = places[i].position;
      for (let t = 0; t < leg.ends[0]; t += 0.01) {
        leg.at(t, p);
        /* the web is 0.3 behind him, its rim about 6 above his feet; his own legs hang 1.9 below */
        if (Math.abs(p.z - z) > 0.3) {
          expect(p.y - HIP - y).toBeGreaterThan(6);
          return;
        }
      }
    });
  });
});

describe('every flight', () => {
  legs.forEach((leg, i) => {
    it(`${stops[i].id} to ${stops[i + 1].id} starts and ends on the stops`, () => {
      const [a, b] = [V(), V()];
      leg.at(0, a);
      leg.at(leg.T, b);
      expect(a.distanceTo(V(...places[i].position).add(V(0, HIP, 0)))).toBeLessThan(0.05);
      expect(b.distanceTo(V(...places[i + 1].position).add(V(0, HIP, 0)))).toBeLessThan(0.05);
    });
    it(`${stops[i].id} to ${stops[i + 1].id} never jumps`, () => {
      const [a, b] = [V(), V()],
        step = leg.T / 600;
      let most = 0;
      for (let t = 0; t < leg.T - step; t += step) {
        leg.at(t, a);
        leg.at(t + step, b);
        most = Math.max(most, a.distanceTo(b) / step);
      }
      expect(most).toBeLessThan(80);
    });
  });
});
