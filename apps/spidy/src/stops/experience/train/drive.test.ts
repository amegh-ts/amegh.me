import {expect, test} from 'vitest';
import {arrive, BRAKE, PULL, roll} from './drive';

test('it takes over a second to stop and longer to get going again', () => {
  const train = {x: 0, v: 9};
  let stop = 0;
  while (train.v > 0) {
    roll(train, 0, 1 / 60);
    stop += 1 / 60;
  }
  expect(stop).toBeCloseTo(9 / BRAKE, 1);
  let go = 0;
  while (train.v < 9) {
    roll(train, 9, 1 / 60);
    go += 1 / 60;
  }
  expect(go).toBeCloseTo(9 / PULL, 1);
});

test('called to a place it gets there without running past', () => {
  for (const goal of [60, -20]) {
    const train = {x: 0, v: 9};
    let far = 0;
    for (let i = 0; i < 600; i++) {
      arrive(train, goal, 1 / 60);
      far = Math.max(far, (train.x - goal) * Math.sign(goal));
    }
    expect(train.x).toBeCloseTo(goal, 1);
    expect(far).toBeLessThan(0.6);
  }
});
