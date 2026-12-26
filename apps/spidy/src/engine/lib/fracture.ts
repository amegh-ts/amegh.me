/* a flat shape cut into convex pieces: a Voronoi diagram, each cell clipped out of the outline by half-planes */
import {makeRandom} from '@/engine/lib/random';

export type Point = [number, number];
/** a rectangle or a disc about the origin. The disc is drawn with `sides` straight edges */
export type Shape = {width: number; height: number} | {radius: number; sides?: number};

export function outline(shape: Shape): Point[] {
  if ('width' in shape) {
    const x = shape.width / 2,
      y = shape.height / 2;
    return [
      [-x, -y],
      [x, -y],
      [x, y],
      [-x, y],
    ];
  }
  const {radius, sides = 24} = shape;
  return Array.from({length: sides}, (_, i): Point => {
    const a = (i / sides) * Math.PI * 2;
    return [radius * Math.cos(a), radius * Math.sin(a)];
  });
}

/** positive for corners that run against the clock */
export const area = (p: Point[]) =>
  p.reduce((sum, [x, y], i) => sum + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * y, 0) / 2;

export const inside = (p: Point[], x: number, y: number) =>
  p.every(([ax, ay], i) => {
    const [bx, by] = p[(i + 1) % p.length];
    return (bx - ax) * (y - ay) - (by - ay) * (x - ax) > 0;
  });

/** what of a convex polygon is nearer to `a` than to `b` */
function nearer(poly: Point[], a: Point, b: Point) {
  const side = ([x, y]: Point) => (x - (a[0] + b[0]) / 2) * (b[0] - a[0]) + (y - (a[1] + b[1]) / 2) * (b[1] - a[1]),
    kept: Point[] = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length],
      u = side(p),
      v = side(q);
    if (u <= 0) kept.push(p);
    if (u * v < 0) kept.push([p[0] + ((q[0] - p[0]) * u) / (u - v), p[1] + ((q[1] - p[1]) * u) / (u - v)]);
  });
  return kept;
}

/** `count` convex cells that fill the shape, the same for the same `seed` */
export function fracture(shape: Shape, count: number, seed: number): Point[][] {
  const edge = outline(shape),
    rand = makeRandom(seed),
    xs = edge.map(p => p[0]),
    ys = edge.map(p => p[1]),
    left = Math.min(...xs),
    right = Math.max(...xs),
    low = Math.min(...ys),
    high = Math.max(...ys),
    seeds: Point[] = [];
  /* a small seed gives a small first few numbers */
  for (let i = 0; i < 4; i++) rand();
  const spot = (): Point => {
    for (;;) {
      const x = rand(left, right),
        y = rand(low, high);
      if (inside(edge, x, y)) return [x, y];
    }
  };
  /* the best of a few tries, so that the pieces come out chunky: some bigger than others, no splinters */
  while (seeds.length < count) {
    let best = spot(),
      room = 0;
    for (let i = 0; i < 6; i++) {
      const p = spot(),
        far = Math.min(...seeds.map(s => Math.hypot(s[0] - p[0], s[1] - p[1])));
      if (far > room) [best, room] = [p, far];
    }
    seeds.push(best);
  }
  return seeds.map((a, i) => seeds.reduce((cell, b, j) => (i === j ? cell : nearer(cell, a, b)), edge));
}
