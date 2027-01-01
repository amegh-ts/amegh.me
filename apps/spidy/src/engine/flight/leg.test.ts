import {describe, expect, it} from 'vitest';
import {V} from '@/engine/lib/math';
import {stops} from '@/stops/scenes';
import {arrival, CATCH, HIP, makeLeg, PERIOD, RELEASE, type Leg} from './leg';
import {G} from './pendulum';
import {SOLVED} from './solved';

const places = stops.map(s => s.place),
  legs = places.slice(0, -1).map((p, i) => {
    const next = places[i + 1];
    return makeLeg(p.position, next.position, i, p.wallRun, p.stance === 'cling', [arrival(p), arrival(next)]);
  });

/** velocity of the path at `t`, taken from one side of it: -1 just before, 1 just after */
function velocity(leg: Leg, t: number, side: number) {
  const h = 1e-4,
    [a, b] = [V(), V()];
  leg.at(t, a);
  leg.at(t + side * h, b);
  return b.sub(a).divideScalar(side * h);
}
/** a run along a wall replaces the first swing and what joins it */
const free = (leg: Leg, t: number) => !leg.wall || t > 3;

describe('the stored numbers', () => {
  it('are used as they stand, so that nothing is solved at start', () => {
    expect(SOLVED).toHaveLength(legs.length);
    legs.forEach((leg, i) => expect(leg.found).toBe(SOLVED[i]));
  });

  it('are still what the solver finds', () => {
    const fresh = places.slice(0, -1).map((p, i) => {
      const next = places[i + 1];
      return makeLeg(p.position, next.position, i, p.wallRun, p.stance === 'cling', [arrival(p), arrival(next)], null);
    });
    const off = fresh.some((leg, i) => leg.found.some((v, j) => !(Math.abs(v - SOLVED[i]?.[j]) < 1e-4)));
    /* paste into solved.ts */
    if (off) console.log(JSON.stringify(fresh.map(leg => leg.found.map(v => Number(v.toFixed(8))))));
    expect(off).toBe(false);
  });
});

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

describe('a great climb', () => {
  it('is leapt and swung, not hauled up by a line', () => {
    const steep = legs.filter(leg => leg.B.y - leg.A.y > leg.D * 0.15);
    expect(steep.length).toBeGreaterThan(0);
    for (const leg of steep) {
      expect(leg.ends[0]).toBeLessThan(1.8);
      expect(leg.pulls[0]).toBeLessThan(30);
      expect(leg.ends[4] - leg.ends[3]).toBeGreaterThan(0.45);
    }
  });
});

describe('a great drop', () => {
  it('is stepped off and swung low, with no long fall at the end of it', () => {
    const steep = legs.filter(leg => leg.A.y - leg.B.y > leg.D * 0.15);
    expect(steep.length).toBeGreaterThan(0);
    for (const leg of steep) {
      expect(leg.ends[0]).toBeLessThan(1.4);
      expect(leg.ends[4] - leg.ends[3]).toBeLessThan(1.15);
      expect(leg.pulls[1]).toBeLessThan(10);
      /* and the leap only ever goes down */
      const p = V();
      let was = Infinity;
      for (let t = 0; t <= leg.ends[0]; t += 0.02) {
        leg.at(t, p);
        expect(p.y).toBeLessThanOrEqual(was);
        was = p.y;
      }
    }
  });
});

describe('the physics of a flight', () => {
  legs.forEach((leg, i) => {
    const name = `${stops[i].id} to ${stops[i + 1].id}`,
      [t0, t1, t2, t3] = leg.ends,
      swings = [
        [t0, t1],
        [t2, t3],
      ];

    it(`${name} never swings so far out that the line lies flat`, () => {
      const p = V();
      swings.forEach(([from, to], n) => {
        for (let t = from; t <= to; t += 0.02) {
          if (!free(leg, t)) continue;
          leg.at(t, p);
          p.sub(leg.anchors[n]);
          /* how far ahead of hanging straight down, behind it when negative */
          const angle = Math.atan2(p.dot(leg.F), -p.y);
          /* a few degrees are given where it is that or missing the stop */
          expect(angle).toBeGreaterThan(-CATCH - 0.09);
          expect(angle).toBeLessThan(RELEASE + 0.09);
          expect(p.y).toBeLessThan(0);
        }
      });
    });

    it(`${name} swings on lines of constant length`, () => {
      const p = V();
      swings.forEach(([from, to], n) => {
        for (let t = from; t <= to; t += 0.02) {
          if (!free(leg, t)) continue;
          leg.at(t, p);
          expect(Math.abs(p.distanceTo(leg.anchors[n]) / leg.lines[n] - 1)).toBeLessThan(0.01);
        }
      });
    });

    it(`${name} keeps speed and direction through every catch and release`, () => {
      for (const t of [t0, t1, t2, t3]) {
        if (!free(leg, t)) continue;
        expect(velocity(leg, t, -1).distanceTo(velocity(leg, t, 1))).toBeLessThan(0.3);
      }
    });

    it(`${name} neither gains nor loses energy between the first catch and the last release`, () => {
      const p = V(),
        energy = (t: number) => velocity(leg, t, 1).lengthSq() / 2 + G * (leg.at(t, p), p.y);
      const from = leg.wall ? 3.01 : t0,
        first = energy(from);
      for (let t = from; t < t3 - 0.01; t += 0.02) expect(Math.abs(energy(t) / first - 1)).toBeLessThan(0.01);
    });

    it(`${name} flies on at one speed over the ground between the swings`, () => {
      const flat = (t: number) => Math.hypot(velocity(leg, t, 1).x, velocity(leg, t, 1).z);
      for (let t = Math.max(t1, leg.wall ? 3 : 0) + 0.01; t < t2 - 0.01; t += 0.05)
        expect(flat(t)).toBeCloseTo(flat(t2 - 0.01), 1);
    });

    it(`${name} touches down at a speed a body can take, and is run out onto the stop`, () => {
      for (const back of [false, true]) {
        const end = back ? 0 : leg.T,
          inward = back ? 0.001 : -0.001,
          [a, b] = [V(), V()];
        leg.flown(end, back, a);
        leg.flown(end + inward, back, b);
        expect((a.distanceTo(b) / 0.001) * PERIOD).toBeLessThan(45);
        const [x, y, z] = places[back ? i : i + 1].position;
        /* short of the spot by no more than a few steps */
        expect(a.distanceTo(V(x, y + HIP, z))).toBeLessThan(2.5);
      }
    });
  });
});
