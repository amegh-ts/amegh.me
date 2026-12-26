import {expect, test} from 'vitest';
import {afloat, seaHeight} from './waves';

test('a tiny hull rides the water under it', () => {
  for (const [x, z, t] of [
    [0, 0, 0],
    [-14, -300, 7.5],
  ]) {
    const boat = afloat(x, z, 1.2, 0.01, 0.01, t);
    expect(boat.y).toBeCloseTo(seaHeight(x, z, t), 4);
  }
});

test('it tips the way the water slopes', () => {
  const rise = seaHeight(1, 0, 0) - seaHeight(-1, 0, 0);
  expect(Math.sign(afloat(0, 0, 0, 2, 1, 0).pitch)).toBe(Math.sign(rise));
});
