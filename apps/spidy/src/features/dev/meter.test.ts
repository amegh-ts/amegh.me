import {describe, expect, it} from 'vitest';
import {frameStats, speedOf, trim} from './meter';

describe('frameStats', () => {
  it('counts frames over the last second and keeps the worst wait', () => {
    const stamps = Array.from({length: 121}, (_, i) => (i * 1000) / 60);
    expect(frameStats(stamps).fps).toBe(60);
    stamps.push(stamps[120] + 50);
    expect(frameStats(stamps).worst).toBe(50);
  });
  it('is zero with fewer than two stamps', () => {
    expect(frameStats([])).toEqual({fps: 0, worst: 0});
    expect(frameStats([5])).toEqual({fps: 0, worst: 0});
  });
  it('forgets a slow frame once it is old', () => {
    const stamps = [0, 200];
    for (let t = 210; t <= 1400; t += 10) stamps.push(t);
    expect(frameStats(trim(stamps)).worst).toBe(10);
  });
});

describe('speedOf', () => {
  it('is distance per second', () => {
    expect(speedOf({x: 0, y: 0, z: 0}, {x: 3, y: 4, z: 0}, 500)).toBe(10);
    expect(speedOf({x: 0, y: 0, z: 0}, {x: 1, y: 0, z: 0}, 0)).toBe(0);
  });
});
