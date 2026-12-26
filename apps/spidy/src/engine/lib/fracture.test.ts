import {describe, expect, it} from 'vitest';
import {area, fracture, inside, outline, type Shape} from './fracture';
import {makeRandom} from './random';

const shapes: [string, Shape][] = [
  ['rectangle', {width: 3, height: 2}],
  ['disc', {radius: 1}],
];

describe.each(shapes)('a cut %s', (_, shape) => {
  const cells = fracture(shape, 36, 5);

  it('has a convex cell for every seed', () => {
    expect(cells).toHaveLength(36);
    for (const cell of cells) {
      expect(cell.length).toBeGreaterThanOrEqual(3);
      cell.forEach(([ax, ay], i) => {
        const [bx, by] = cell[(i + 1) % cell.length],
          [cx, cy] = cell[(i + 2) % cell.length];
        expect((bx - ax) * (cy - by) - (by - ay) * (cx - bx)).toBeGreaterThan(-1e-9);
      });
    }
  });

  it('is filled exactly', () => {
    const total = cells.reduce((sum, cell) => sum + area(cell), 0);
    expect(total).toBeCloseTo(area(outline(shape)), 9);
  });

  it('has no two cells over one another', () => {
    const rand = makeRandom(99);
    for (let i = 0; i < 2000; i++) {
      const x = rand(-1.5, 1.5),
        y = rand(-1, 1);
      expect(cells.filter(cell => inside(cell, x, y)).length).toBe(inside(outline(shape), x, y) ? 1 : 0);
    }
  });

  it('is cut the same way every time', () => {
    expect(fracture(shape, 36, 5)).toEqual(cells);
    expect(fracture(shape, 36, 6)).not.toEqual(cells);
  });
});
