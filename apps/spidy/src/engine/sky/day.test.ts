import {describe, expect, it} from 'vitest';
import {forcedMinute, phaseAt, SUN_TIMES, sunTimes} from './day';

describe('phaseAt', () => {
  const [sunrise, sunset] = SUN_TIMES.winter;
  const at = (hour: number) => phaseAt(hour * 60, sunrise, sunset);
  it('is night before dawn and after dusk, day between', () => {
    expect(at(2).darkness).toBe(1);
    expect(at(21).darkness).toBe(1);
    expect(at(12).darkness).toBe(0);
  });
  it('comes on gradually over the evening', () => {
    expect(at(18).darkness).toBeLessThan(0.1);
    expect(at(18.5).darkness).toBeGreaterThan(0.4);
    expect(at(18.5).darkness).toBeLessThan(0.99);
    expect(at(19.5).darkness).toBe(1);
  });
  it('has a low warm sun after sunrise and before sunset, none at noon', () => {
    expect(at(7.25).golden).toBeGreaterThan(0.7);
    expect(at(17.5).golden).toBeGreaterThan(0.6);
    expect(at(12).golden).toBe(0);
  });
});

describe('sunTimes', () => {
  it('is the season own, and lies between two at a boundary', () => {
    expect(sunTimes({summer: 1})).toEqual(SUN_TIMES.summer);
    expect(sunTimes({summer: 0.5, monsoon: 0.5})[1]).toBeCloseTo((SUN_TIMES.summer[1] + SUN_TIMES.monsoon[1]) / 2);
  });
});

describe('forcedMinute', () => {
  it('reads the hour of the address, noon for a made-up weather alone', () => {
    expect(forcedMinute('?hour=18.5')).toBe(1110);
    expect(forcedMinute('?weather=rain')).toBe(720);
    expect(forcedMinute('?season=summer')).toBeNull();
  });
});
