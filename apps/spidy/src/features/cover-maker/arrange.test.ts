import {describe, expect, it} from 'vitest';
import {arrange, findRoom, MEETS, taken, type Shape} from './arrange';

/** a filled rectangle standing in for the hero */
const block = (w: number, h: number, x = 0.05, y = -0.02): Shape => {
  const cells: [number, number][] = [],
    cell = 0.02;
  for (let i = cell / 2; i < w; i += cell)
    for (let j = cell / 2; j < h; j += cell) cells.push([x - w / 2 + i, y - h / 2 + j]);
  return {box: [x - w / 2, y - h / 2, x + w / 2, y + h / 2], cells, cell};
};
const POSES = {wide: block(1.1, 0.5), square: block(0.7, 0.7), standing: block(0.4, 1.05)};
const at = (more: object) =>
  arrange({
    w: 1080,
    h: 1350,
    meet: 'face',
    titled: true,
    rows: 1,
    shape: POSES.square,
    side: 1,
    roof: false,
    hang: false,
    head: 0.12,
    ...more,
  });

describe('arrange', () => {
  for (const {id} of MEETS)
    for (const [pose, shape] of Object.entries(POSES))
      for (const h of [1350, 1920])
        it(`keeps a ${pose} hero on the sheet and off the title: ${id}, ${h}`, () => {
          const a = at({meet: id, shape, h}),
            tall = h / 1080,
            left = 0.5 + shape.box[0] * a.seat.zoom + a.seat.x,
            right = 0.5 + shape.box[2] * a.seat.zoom + a.seat.x,
            top = 0.585 + (shape.box[1] * a.seat.zoom + a.seat.y) / tall,
            foot = 0.585 + (shape.box[3] * a.seat.zoom + a.seat.y) / tall;
          expect(left).toBeGreaterThanOrEqual(0);
          expect(right).toBeLessThanOrEqual(1);
          expect(top).toBeGreaterThanOrEqual(a.area[1] - 1e-6);
          expect(foot).toBeLessThanOrEqual(a.area[3] + 1e-6);
        });
  it('mirrors everything for a hero who looks left', () => {
    const r = at({}),
      l = at({side: -1});
    expect(l.foe!.face[0]).toBeCloseTo(1 - r.foe!.face[0]);
    expect(l.foe!.flip).toBe(true);
    expect(l.seat.x).toBeGreaterThan(r.seat.x);
  });
  it('puts words where nobody stands', () => {
    const a = at({}),
      [u, v] = findRoom([0.25, 0.12], a, POSES.square, 1.25, taken(a, 1350, 1080), [0.5, 0.6]),
      [fu, fv] = a.foe!.face;
    expect(Math.abs(u - fu) > 0.125 || Math.abs(v - fv) > 0.06).toBe(true);
    expect(u - 0.125).toBeGreaterThanOrEqual(a.area[0] - 1e-6);
    expect(v + 0.06).toBeLessThanOrEqual(a.area[3] + 1e-6);
  });
});
