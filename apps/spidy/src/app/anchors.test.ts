import {describe, expect, it, vi} from 'vitest';
import {makeAnchors, stationAt} from './anchors';

describe('anchor cache', () => {
  it('measures once until the page changes', () => {
    let height = 100;
    const measure = vi.fn(() => [0, height]),
      anchors = makeAnchors(measure);
    expect(anchors.get()).toEqual([0, 100]);
    height = 200;
    expect(anchors.get()).toEqual([0, 100]);
    expect(measure).toHaveBeenCalledTimes(1);
    anchors.drop();
    expect(anchors.get()).toEqual([0, 200]);
    expect(measure).toHaveBeenCalledTimes(2);
  });
});

describe('station', () => {
  const at = [0, 1000, 2000];
  it('rests on whole numbers near a stop', () => {
    expect(stationAt(at, 0)).toBe(0);
    expect(stationAt(at, 100)).toBe(0);
    expect(stationAt(at, 900)).toBe(1);
    expect(stationAt(at, 1100)).toBe(1);
  });
  it('moves evenly in between', () => {
    expect(stationAt(at, 500)).toBeCloseTo(0.5);
    expect(stationAt(at, 1500)).toBeCloseTo(1.5);
  });
  it('stops at the last one', () => {
    expect(stationAt(at, 5000)).toBe(2);
  });
});
