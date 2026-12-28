/* the lenses of his mask, seen from the front, in metres. They are drawn live, so he can narrow and widen them: here is
   their one outline, for the city, for the comic look and for the tests. hero-build/art.py paints the frame round it */

/** where they lie, the way they slant (he squints across it), and between which heights they are looked for */
export const LENS = {middle: [0.053, 1.81], slant: [0.92, 0.39], rim: 0.003, low: 1.74, high: 1.88} as const;

/** tall and angular: a point low by the nose, a long upper edge rising outwards */
const CORNERS = [
  [0.019, 1.78],
  [0.0235, 1.812],
  [0.033, 1.826],
  [0.08, 1.846],
  [0.0845, 1.84],
  [0.0815, 1.803],
  [0.072, 1.788],
  [0.046, 1.775],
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
        q = (n: 0 | 1) => s * s * (b[n] * 0.82 + a[n] * 0.18) + 2 * s * t * b[n] + t * t * (b[n] * 0.82 + c[n] * 0.18);
      out.push([q(0), q(1)]);
    }
  });
  return out;
}
