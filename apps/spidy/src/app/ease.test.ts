import {expect, test} from 'vitest';
import {toward} from './ease';

test('covers the same ground at 60 and 120 frames a second', () => {
  const after = (rate: number) => {
    let left = 1;
    for (let i = 0; i < rate / 2; i++) left *= 1 - toward(1 / rate, 10);
    return left;
  };
  expect(after(120)).toBeCloseTo(after(60), 10);
});
