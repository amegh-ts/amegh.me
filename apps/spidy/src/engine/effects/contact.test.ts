import {expect, it, vi} from 'vitest';
import {BLOCK, plan, Z0} from '@/engine/city/layout';
import {stops} from '@/stops/scenes';
import {BUILT, strips} from './contact';

vi.mock('@/engine/lib/canvas', () => ({canvasTex: () => null, glow: () => null}));

/* the street shades around buildings from these numbers, not from the lots themselves */
it.each([
  ['a desktop', false],
  ['a phone', true],
])('every lot stands where the street expects a building on %s', (_, mobile) => {
  const {sea, inland} = strips(mobile);
  for (const lot of plan(
    stops.map(s => s.place),
    [],
    mobile,
  )) {
    const list = lot.side < 0 ? sea : inland,
      inner = Math.abs(lot.x) - lot.w / 2,
      outer = Math.abs(lot.x) + lot.w / 2,
      along = (((Z0 - lot.z) % BLOCK) + BLOCK) % BLOCK;
    expect(list.some(([a, b]) => inner >= a && outer <= b)).toBe(true);
    expect(along - lot.d / 2).toBeGreaterThanOrEqual(0);
    expect(along + lot.d / 2).toBeLessThanOrEqual(BUILT);
  }
});
