import {expect, test} from 'vitest';
import {airMix, airShare, type AirNow} from './air';

const noon: AirNow = {rain: 0, storm: 0, cloud: 0.05, wind: 0.2, darkness: 0, golden: 0, monsoon: 0, bloom: 0};
const at = (now: Partial<AirNow>) => airMix({...noon, ...now});

test('a clear day has dust, more of it in a low sun', () => {
  expect(at({})).toMatchObject({leaves: 0, petals: 0, fireflies: 0});
  expect(at({golden: 1}).motes).toBeGreaterThan(at({}).motes);
});

test('fireflies come out on a dry night, and the dust is gone', () => {
  expect(at({darkness: 1})).toMatchObject({motes: 0, fireflies: 1});
  expect(at({darkness: 1, rain: 0.2}).fireflies).toBe(0);
});

test('a strong wind, a storm or the monsoon blows leaves about', () => {
  expect(at({wind: 0.7}).leaves).toBe(1);
  expect(at({storm: 1}).leaves).toBe(1);
  expect(at({monsoon: 1, rain: 0.2}).leaves).toBeGreaterThan(0);
});

test('trees in flower shed petals', () => {
  expect(at({bloom: 1}).petals).toBe(1);
});

test('in heavy rain the air belongs to the rain', () => {
  const all = at({rain: 0.8, storm: 1, wind: 0.9, monsoon: 1, bloom: 1, darkness: 1});
  expect(Object.values(all).every(v => v === 0)).toBe(true);
});

test('thinned with the rain, off at the weakest level', () => {
  expect([0, 1, 2, 3, 4].map(airShare)).toEqual([1, 1, 1, 0.5, 0]);
});
