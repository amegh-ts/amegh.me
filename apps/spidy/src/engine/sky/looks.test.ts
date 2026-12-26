import {describe, expect, it} from 'vitest';
import {LOOKS, mixed} from './looks';

describe('mixed', () => {
  it('is the season itself on an ordinary day', () => {
    expect(mixed({summer: 1}, 12)).toEqual(LOOKS.summer);
  });
  it('lies halfway on a boundary', () => {
    const half = mixed({summer: 0.5, monsoon: 0.5}, 12);
    expect(half.moss).toBeCloseTo(0.5);
    expect(half.sea[0][0]).toBeCloseTo((LOOKS.summer.sea[0][0] + LOOKS.monsoon.sea[0][0]) / 2);
  });
  it('mists winter mornings and turns thulavarsham afternoons amber', () => {
    expect(mixed({winter: 1}, 7).mist).toBeGreaterThan(mixed({winter: 1}, 12).mist);
    expect(mixed({thulavarsham: 1}, 17).hor[2]).toBeLessThan(mixed({thulavarsham: 1}, 9).hor[2]);
  });
});
