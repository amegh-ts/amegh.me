/* turning back in mid-flight, and which last falls are on a line */
import {describe, expect, it} from 'vitest';
import {stops} from '@/stops/scenes';
import {makeTurn, TURN} from './airborne';
import type {Way} from './clock';
import {arrival, makeLeg, PERIOD} from './leg';
import {flipOf, tied} from './poseLine';

const places = stops.map(s => s.place),
  legs = places.slice(0, -1).map((p, i) => {
    const next = places[i + 1]!;
    return makeLeg(p.position, next.position, i, p.wallRun, p.stance === 'cling', [arrival(p), arrival(next)]);
  });
const DT = 1 / 60,
  way = () => ({}) as Way;

describe('turning back in mid-flight', () => {
  it('starts a flight already turned', () => {
    const t = makeTurn();
    t.step(way(), -1, DT, false);
    expect(t.angle).toBeCloseTo(Math.PI);
  });

  it('comes round without a jump, also when he changes his mind twice', () => {
    const t = makeTurn(),
      w = way();
    let was = 0,
      most = 0;
    t.step(w, 1, DT, false);
    for (const [going, frames] of [
      [-1, 8],
      [1, 5],
      [-1, 40],
    ]) {
      for (let i = 0; i < frames!; i++) {
        t.step(w, going!, DT, false);
        most = Math.max(most, Math.abs(t.angle - was));
        was = t.angle;
      }
    }
    expect(t.angle).toBeCloseTo(Math.PI);
    expect(most).toBeLessThan((1.51 * Math.PI * DT) / TURN);
  });

  it('eases out what jumped with the change of way, a whole turn being no jump', () => {
    const t = makeTurn(),
      w = way();
    t.step(w, 1, DT, false);
    t.ease([0, -3, 0], false);
    const changed = t.step(w, -1, DT, false);
    expect(t.ease([0, 2 * Math.PI, 0], changed)[1]).toBeCloseTo(-3 + 2 * Math.PI);
    for (let i = 0; i < 30; i++) t.step(w, -1, DT, false);
    expect(t.ease([0, -1, 0], false)[1]).toBeCloseTo(-1);
  });
});

describe('a last fall on the line', () => {
  it('is every flip that the line used to be held through', () => {
    for (const [leg, back] of [
      [5, false],
      [0, true],
      [2, true],
      [4, true],
      [6, true],
    ] as const)
      expect(tied(legs[leg]!, back), `leg ${leg}`).toBe(true);
  });
});

describe('a turn over', () => {
  /** seconds of free fall he has for it */
  const time = (n: number, back: boolean) => {
    const l = legs[n]!,
      flip = flipOf(l, n, back);
    if (flip === null) return null;
    const long = [l.ends[0]!, l.ends[2]! - l.ends[1]!, l.T - l.ends[3]!];
    return long[back ? 2 - flip : flip]! / PERIOD;
  };

  it('is never squeezed into a moment too short to see it', () => {
    for (let n = 0; n < legs.length; n++)
      for (const back of [false, true]) expect(time(n, back) ?? 1, `leg ${n} ${back}`).toBeGreaterThan(0.39);
  });

  it('has room by the water: in the last fall to the pier, and in the leap off it', () => {
    expect(flipOf(legs[2]!, 2, false)).toBe(2);
    expect(flipOf(legs[3]!, 3, false)).toBe(0);
    expect(time(2, false)).toBeGreaterThan(0.6);
    expect(time(3, false)).toBeGreaterThan(0.9);
  });
});
