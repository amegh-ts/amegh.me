import {expect, it} from 'vitest';
import {clamp, lerpAngle, smoothstep} from './math';

it('turns the short way round', () => {
  expect(lerpAngle(3, -3, 0.5)).toBeCloseTo(Math.PI, 1);
});
it('stays inside its limits', () => {
  expect(clamp(7)).toBe(1);
  expect(clamp(-5, -2, 2)).toBe(-2);
  expect([smoothstep(1, 2, 0), smoothstep(1, 2, 1.5), smoothstep(1, 2, 3)]).toEqual([0, 0.5, 1]);
});
