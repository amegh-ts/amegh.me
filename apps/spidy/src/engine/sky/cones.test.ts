import {describe, expect, it} from 'vitest';
import {conePosts, coneStrength} from './cones';

describe('coneStrength', () => {
  it('is nothing by day and on a clear dry night', () => {
    expect(coneStrength(0, 1, 1, 1)).toBe(0);
    expect(coneStrength(0.96, 0, 0, 0)).toBe(0);
    /* the winter street's own light mist is not wet air */
    expect(coneStrength(0.96, 0, 0, 0.34)).toBe(0);
  });

  it('rises from mist through drizzle and rain to heavy rain', () => {
    const mist = coneStrength(1, 0, 0.2, 0),
      drizzle = coneStrength(1, 0.2, 0.4, 0),
      rain = coneStrength(1, 0.5, 0.75, 0),
      heavy = coneStrength(1, 0.9, 1, 0);
    expect(mist).toBeGreaterThan(0.3);
    expect(drizzle).toBeGreaterThan(mist);
    expect(rain).toBeGreaterThan(drizzle);
    expect(heavy).toBe(1);
  });
});

describe('conePosts', () => {
  const posts = Array.from({length: 16}, (_, i) => ({x: i % 2 ? 8.3 : -8.3, y: 6.6, z: -Math.floor(i / 2)}));

  it('keeps every lamp on a large screen', () => {
    expect(conePosts(posts, false)).toHaveLength(16);
  });

  it('keeps half on a phone, on both sides of the street', () => {
    const half = conePosts(posts, true);
    expect(half).toHaveLength(8);
    expect(half.filter(p => p.x > 0)).toHaveLength(4);
  });
});
