import {describe, expect, it} from 'vitest';
import {arrival, makeLeg} from '@/engine/flight/leg';
import {stops} from '@/stops/scenes';
import {poleSide} from './anchor';
import {mast} from './crane';
import {AVE} from './layout';

const places = stops.map(s => s.place),
  anchors = places.slice(0, -1).flatMap((p, i) => {
    const next = places[i + 1];
    return makeLeg(p.position, next.position, i, p.wallRun, p.stance === 'cling', [arrival(p), arrival(next)]).anchors;
  });

describe('what a web hangs from', () => {
  it('is never a pole across the avenue', () => {
    for (const {x} of anchors) {
      const side = poleSide(x);
      if (!side) continue;
      expect(side).toBe(Math.sign(x));
      expect(AVE - side * x).toBeLessThanOrEqual(8);
    }
  });

  it('or a crane with its mast off the avenue', () => {
    for (const {x} of anchors) {
      const {side, reach} = mast(x, 1);
      expect(Math.abs(x + side * reach)).toBeGreaterThan(AVE);
    }
  });
});
