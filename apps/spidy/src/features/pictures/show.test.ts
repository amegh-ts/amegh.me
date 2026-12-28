import {expect, it} from 'vitest';
import {STOP_IDS} from '@/content/types';
import {pictureOf} from './show';

const NOON = Date.UTC(2026, 0, 1, 6, 30),
  NIGHT = Date.UTC(2026, 0, 1, 16);

it('has a picture of every stop, for both shapes, by day and by night', () => {
  const all = STOP_IDS.flatMap((_, i) => [true, false].flatMap(w => [NOON, NIGHT].map(t => pictureOf(i, w, t))));
  expect(all.every(Boolean)).toBe(true);
  expect(new Set(all).size).toBe(32);
});
it("goes by Kozhikode's clock", () => {
  expect(pictureOf(0, true, NOON)).toContain('cover-wide-day');
  expect(pictureOf(0, false, NIGHT)).toContain('cover-tall-night');
});
