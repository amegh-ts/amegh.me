import {describe, expect, it} from 'vitest';
import {HIP, LEAN} from '@/engine/flight/leg';
import {RUN_LEAN} from '@/engine/flight/airborne';
import {WALL_VIEW} from './wall';

describe('a run along a wall', () => {
  it('is watched from further back and well round to the open side', () => {
    expect(WALL_VIEW.back).toBeGreaterThanOrEqual(3);
    expect(WALL_VIEW.out).toBeGreaterThanOrEqual(0.8);
  });

  it('leans him out from the wall without laying him flat, and keeps his feet by it', () => {
    expect(RUN_LEAN).toBeLessThan((55 * Math.PI) / 180);
    expect(RUN_LEAN).toBeGreaterThan((25 * Math.PI) / 180);
    expect(HIP * (Math.sin(LEAN) - Math.sin(RUN_LEAN))).toBeLessThan(0.65);
  });
});
