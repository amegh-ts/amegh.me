import {expect, test} from 'vitest';
import {cast, gags, tease, tools, tribute} from './credits';
import {STOP_IDS} from './types';

test('every stop is in the cast, in the order of the trip', () => {
  expect(Object.keys(cast)).toEqual([...STOP_IDS]);
});

test('the scene after the credits is short: a caption and three balloons at most', () => {
  expect(tease.lines.length).toBeGreaterThanOrEqual(2);
  expect(tease.lines.length).toBeLessThanOrEqual(3);
});

test('nothing is empty or said twice', () => {
  const all = [...Object.values(cast).map(c => c.actor), ...tools.map(t => t.name), ...gags, ...tease.lines];
  expect(all.every(Boolean)).toBe(true);
  expect(new Set(all).size).toBe(all.length);
});

test('the fan tribute line is there', () => {
  expect(tribute).toContain('not connected to Marvel or Sony');
});
