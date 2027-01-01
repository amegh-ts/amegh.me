import {describe, expect, it} from 'vitest';
import {V} from '@/engine/lib/math';
import {stops} from '@/stops/scenes';
import {arrival, makeLeg, PERIOD} from './leg';
import {makeLoad, pullOf} from './load';
import {G} from './pendulum';

const places = stops.map(s => s.place),
  legs = places.slice(0, -1).map((p, i) => {
    const next = places[i + 1]!;
    return makeLeg(p.position, next.position, i, p.wallRun, p.stance === 'cling', [arrival(p), arrival(next)]);
  });
const at = V();

describe('the pull of a line', () => {
  legs.forEach((leg, i) =>
    it(`is there all through every swing of ${stops[i]!.id}, and nowhere in the free fall between them`, () => {
      const pull = (t: number, n: number) => pullOf((q, out) => leg.at(q, out), t, PERIOD, leg.anchors[n]!);
      for (const n of [0, 1]) {
        if (leg.wall && !n) continue;
        const [a, b] = [leg.ends[n * 2]!, leg.ends[n * 2 + 1]!];
        for (let t = a + 0.02; t < b - 0.02; t += 0.02)
          if (!leg.wall || t > 3) expect(pull(t, n)).toBeGreaterThan(G * PERIOD * PERIOD * 0.4);
      }
      if (!leg.wall)
        for (let t = leg.ends[1]! + 0.02; t < leg.ends[2]! - 0.02; t += 0.02) expect(pull(t, 0)).toBeLessThan(0.5);
    }),
  );

  it('is the same flown either way', () => {
    const leg = legs[0]!,
      t = (leg.ends[0]! + leg.ends[1]!) / 2,
      path = (q: number, out: typeof at) => leg.at(q, out);
    expect(pullOf(path, t, -PERIOD, leg.anchors[0]!)).toBeCloseTo(pullOf(path, t, PERIOD, leg.anchors[0]!));
  });
});

describe('his weight on a line', () => {
  const run = (l: ReturnType<typeof makeLoad>, seconds: number, pull: number, each?: () => void, fps = 60) => {
    for (let i = 0; i < Math.round(seconds * fps); i++) {
      l.step(1 / fps, pull, 1);
      each?.();
    }
  };
  it('throws his legs ahead at the catch, and they come back in line without swinging on', () => {
    const l = makeLoad();
    let ahead = 0,
      behind = 0;
    run(l, 1, 200, () => {
      ahead = Math.min(ahead, l.lag);
      behind = Math.max(behind, l.lag);
    });
    expect(ahead).toBeLessThan(-0.12);
    expect(ahead).toBeGreaterThan(-0.4);
    expect(behind).toBeLessThan(0.03);
    expect(Math.abs(l.lag)).toBeLessThan(0.01);
  });

  it('is the same at any frame rate', () => {
    const [a, b] = [30, 120].map(fps => {
      const l = makeLoad();
      run(l, 0.4, 150, undefined, fps);
      return l.lag;
    });
    expect(a).toBeCloseTo(b!, 6);
  });
});
