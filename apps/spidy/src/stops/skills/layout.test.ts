import {describe, expect, it} from 'vitest';
import {powers} from '@/content/skills';
import {layout} from './layout';

const SIZES = [
  [1920, 1080],
  [1512, 860],
  [1280, 760],
  [820, 1180],
  [390, 844],
  [360, 740],
];

describe('where the powers hang', () => {
  it.each(SIZES)('has a place for each, apart from each other, at %ix%i', (w, h) => {
    const {at, size} = layout(w, h);
    expect(at).toHaveLength(powers.length);
    at.forEach(([x, y], i) => {
      for (const [a, b] of at.slice(i + 1)) expect(Math.hypot(x - a, y - b)).toBeGreaterThan(1.3 * size);
    });
  });
});
