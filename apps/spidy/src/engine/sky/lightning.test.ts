import {expect, it} from 'vitest';
import {lightning} from './weather';

it('is two short strokes and then gone', () => {
  const frames = Array.from({length: 60}, (_, i) => lightning(i / 60) > 0.3);
  const strokes = frames.filter((on, i) => on && !frames[i - 1]).length;
  expect(strokes).toBe(2);
  expect(lightning(0.6)).toBeLessThan(0.01);
});
