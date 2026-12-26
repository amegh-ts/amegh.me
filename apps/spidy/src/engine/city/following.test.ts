import {expect, test} from 'vitest';
import {drive, gapAhead, MIN_GAP, spaceOut, type Mover} from './following';

const car = (s: number, cruise: number): Mover => ({s, v: cruise, cruise, long: 4});

test('cars that start in one another are moved apart', () => {
  const lane = [car(10, 7), car(11, 7), car(398, 7)];
  spaceOut(lane, 400);
  lane.forEach((_, i) => expect(gapAhead(lane, i, 400)).toBeGreaterThanOrEqual(MIN_GAP - 1e-9));
});

test('a quick car queues behind a slow one and never touches it', () => {
  const lane = [car(0, 12), car(30, 4), car(60, 9), car(75, 5)];
  let least = Infinity;
  for (let i = 0; i < 60 * 120; i++) {
    drive(lane, 200, 1 / 60);
    for (let k = 0; k < lane.length; k++) least = Math.min(least, gapAhead(lane, k, 200));
  }
  expect(least).toBeGreaterThan(1);
  expect(Math.max(...lane.map(c => c.v))).toBeLessThan(6);
});

test('alone on the road it cruises', () => {
  const lane = [{...car(0, 8), v: 0}];
  for (let i = 0; i < 600; i++) drive(lane, 1000, 1 / 60);
  expect(lane[0].v).toBeCloseTo(8);
});
