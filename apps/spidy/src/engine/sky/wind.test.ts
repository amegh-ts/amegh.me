import {expect, test} from 'vitest';
import {air, blow, BREEZE, gustAt, hung, swayRate, wind, windIn} from './wind';

test('a pendulum sways at the rate its length gives', () => {
  expect(swayRate(0.7)).toBeCloseTo(4.88, 1);
  expect(swayRate(11)).toBeCloseTo(1.23, 2);
  expect(swayRate(1.9)).toBeGreaterThan(swayRate(3.8));
});

test('gusts stay between nothing and full, and change smoothly', () => {
  for (let t = 0; t < 120; t += 1 / 60) {
    expect(gustAt(t)).toBeGreaterThanOrEqual(0);
    expect(gustAt(t)).toBeLessThanOrEqual(1);
    expect(Math.abs(gustAt(t + 1 / 60) - gustAt(t))).toBeLessThan(0.05);
  }
});

test('a west wind blows east, and hung things lean with it', () => {
  blow(100, 0, BREEZE.from, 1, 0);
  expect(wind.x).toBeCloseTo(1);
  expect(wind.z).toBeCloseTo(0);
  expect(wind.strength).toBe(1);
  expect(hung(2, 0, 0, wind.x, 0.1, 0)).toBeCloseTo(0.1);
  /* turned a quarter, the same wind runs along its own z */
  expect(windIn(Math.PI / 2).z).toBeCloseTo(1);
});

test('the wind comes round gently', () => {
  blow(100, 0, 270, 0.5, 0);
  blow(1 / 60, 0, 90, 0.5, 0);
  expect(Math.hypot(wind.x - 1, wind.z)).toBeLessThan(0.1);
});

test('what the shaders read follows the wind', () => {
  blow(1, 12, 270, 0.6, 0);
  expect(air).toEqual({x: wind.x, y: wind.z, z: wind.strength, w: 12});
});
