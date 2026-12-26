import {describe, expect, it} from 'vitest';
import {makeRandom} from '@/engine/lib/random';
import {facadeRules, facades, type Front} from './facade';

const fronts: Front[] = [];
for (const width of [8, 12.5, 14, 16])
  for (const height of [5, 14, 31, 60, 95])
    for (const style of [0, 1, 2, 3]) fronts.push({width, height, style, ground: true});

describe('the facade rules', () => {
  it('keeps every piece on its front', () => {
    for (const front of fronts)
      for (const p of facadeRules(front, makeRandom(5))) {
        expect(Math.abs(p.u) + p.w / 2).toBeLessThanOrEqual(front.width / 2 + p.out + 1e-9);
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(p.w).toBeGreaterThan(0);
        expect(p.h).toBeGreaterThan(0);
      }
  });
  it('stays clear of what stands on the roof', () => {
    /* tanks and air units keep at least this far in from the edge */
    for (const front of fronts)
      for (const p of facadeRules(front, makeRandom(5))) {
        expect(p.inset).toBeLessThanOrEqual(0.45);
        expect(p.y + p.h).toBeLessThanOrEqual(front.height + 0.4);
      }
  });
  it('gives the same front for the same row', () => {
    for (const front of fronts) expect(facadeRules(front, makeRandom(9))).toEqual(facadeRules(front, makeRandom(9)));
  });
  it('puts balconies on the shaft only, fins on narrow fronts and awnings on wide ones', () => {
    const narrow = facadeRules({width: 8, height: 40, style: 0, ground: true}, makeRandom(3)),
      wide = facadeRules({width: 16, height: 40, style: 0, ground: true}, makeRandom(3));
    expect(narrow.some(p => p.kind === 'fin')).toBe(true);
    expect(narrow.some(p => p.kind === 'awning')).toBe(false);
    expect(wide.some(p => p.kind === 'fin')).toBe(false);
    expect(wide.some(p => p.kind === 'awning')).toBe(true);
    for (const p of wide.filter(p => p.kind === 'balcony')) {
      expect(p.y).toBeGreaterThan(4.4);
      expect(p.y).toBeLessThan(40 - 3.1 * 2);
    }
  });
});

describe('the kit in the city', () => {
  const places = [{position: [0, 30, 0] as [number, number, number], azimuth: 0}];
  const boxes = [
    [0, -30, 16, 14, 0.5, 34, 0.3, 0, 1],
    [0, -60, 16, 14, 0.5, 50, 0.6, 1, 1],
  ];
  it('keeps to the budget, and dresses only fronts that face the camera', () => {
    const list = facades(boxes, places, 20);
    expect(list.length).toBeLessThanOrEqual(20);
    expect(list.length).toBeGreaterThan(0);
    for (const p of list) expect(Math.cos(p.yaw)).toBeGreaterThan(-0.01);
  });
  it('leaves a wall bare where told to', () => {
    expect(facades(boxes, places, 100, () => true)).toEqual([]);
  });
});
