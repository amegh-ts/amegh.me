/* the lenses of his mask, seen from the front, in metres. They are drawn live, so he can narrow and widen them: here is
   their one outline, for the city, for the comic look and for the tests. hero-build/art.py paints the frame round it */

/** where they lie, the way they slant (he squints across it), and between which heights they are looked for */
export const LENS = {middle: [0.053, 1.809], slant: [0.97, 0.22], rim: 0.003, low: 1.74, high: 1.88} as const;

/** four corners: low by the nose, up to the brow, out to the temple, and back below */
const CORNERS = [
  [0.0205, 1.777],
  [0.0335, 1.831],
  [0.087, 1.841],
  [0.068, 1.788],
] as const;

/** the outline of the one on his left, as points, its corners a little rounded; the other is its mirror image */
export function lens() {
  const out: [number, number][] = [];
  CORNERS.forEach((b, i) => {
    const a = CORNERS.at(i - 1)!,
      c = CORNERS[(i + 1) % CORNERS.length]!;
    for (let k = 0; k <= 2; k++) {
      const t = k / 2,
        s = 1 - t,
        q = (n: 0 | 1) => s * s * (b[n] * 0.95 + a[n] * 0.05) + 2 * s * t * b[n] + t * t * (b[n] * 0.95 + c[n] * 0.05);
      out.push([q(0), q(1)]);
    }
  });
  return out;
}
