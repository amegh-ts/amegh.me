import {expect, test} from 'vitest';
import {pickLamps} from './lamps';

const posts = Array.from({length: 40}, (_, i) => ({x: i % 2 ? 8 : -8, y: 6, z: 100 - i * 14}));
const slots = () =>
  Array.from({length: 6}, () => {
    const s = {
      z: 0,
      w: 0,
      set(_x: number, _y: number, z: number, w: number) {
        s.z = z;
        s.w = w;
      },
    };
    return s;
  });

test('the nearest posts fill the slots, the rest stay dark', () => {
  const out = slots();
  pickLamps(posts, 0, -40, out, 3, 1);
  expect(
    out
      .slice(0, 3)
      .map(s => s.z)
      .sort((a, b) => b - a),
  ).toEqual([-26, -40, -54]);
  expect(out.slice(3).every(s => s.w === 0)).toBe(true);
});

test('by day nothing burns', () => {
  const out = slots();
  pickLamps(posts, 0, -40, out, 6, 0);
  expect(out.every(s => s.w === 0)).toBe(true);
});

test('no lamp pops while the view moves along the street', () => {
  const at = (z: number) => {
    const out = slots();
    pickLamps(posts, 0, z, out, 6, 1);
    return new Map(out.filter(s => s.w > 0).map(s => [s.z, s.w]));
  };
  let before = at(0);
  for (let z = -0.5; z > -200; z -= 0.5) {
    const now = at(z);
    for (const key of new Set([...before.keys(), ...now.keys()]))
      expect(Math.abs((now.get(key) ?? 0) - (before.get(key) ?? 0))).toBeLessThan(0.1);
    before = now;
  }
});
