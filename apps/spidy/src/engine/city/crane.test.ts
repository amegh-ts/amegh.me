import {describe, expect, it} from 'vitest';
import {arrival, makeLeg} from '@/engine/flight/leg';
import {stops} from '@/stops/scenes';
import {mast, roofAt, siteFor} from './crane';

describe('a crane mast', () => {
  /* x, z, width, depth, bottom, top */
  const boxes = [
    [22, -100, 16, 14, 0, 18],
    [22, -100, 12, 10, 18, 24],
    [-22, -100, 16, 14, 0, 30],
  ];

  it('stands on the highest roof it comes through', () => {
    expect(roofAt(boxes, 16, -100)).toBe(24);
    expect(roofAt(boxes, 15, -106)).toBe(18);
  });

  it('stands on the ground where there is no building', () => {
    expect(roofAt(boxes, 16, -200)).toBe(0);
  });

  it('keeps off the avenue', () => {
    for (const x of [-9, -3, 0, 5, 12]) {
      const {side, reach} = mast(x, 1);
      expect(Math.abs(x + side * reach)).toBeGreaterThanOrEqual(16);
    }
  });
});

describe('where a crane is put', () => {
  const places = stops.map(s => s.place),
    legs = places.slice(0, -1).map((p, i) => {
      const next = places[i + 1];
      return makeLeg(p.position, next.position, i, p.wallRun, p.stance === 'cling', [arrival(p), arrival(next)]);
    });

  it('keeps its mast off the avenue and out of the middle of both stops it serves', () => {
    legs.forEach((l, k) => {
      for (const n of [0, 1]) {
        if (l.wall && n === 0) continue;
        const an = l.anchors[n],
          {yaw, reach} = siteFor(an, l, n, [], {stops: places, legs}, k),
          x = an.x + Math.cos(yaw) * reach,
          z = an.z + Math.sin(yaw) * reach;
        expect(Math.abs(x)).toBeGreaterThanOrEqual(16 - 1e-6);
        for (const s of [places[k], places[k + 1]]) {
          /* the mast's bearing from the stop, against the way the camera looks there */
          const a = (s.azimuth * Math.PI) / 180,
            dx = x - s.position[0],
            dz = z - s.position[2],
            ahead = -(dx * Math.sin(a) + dz * Math.cos(a)),
            off = Math.abs(dx * Math.cos(a) - dz * Math.sin(a));
          if (ahead > 0 && ahead < 60) expect(off / (ahead + 9)).toBeGreaterThan(0.45);
        }
      }
    });
  });
});
