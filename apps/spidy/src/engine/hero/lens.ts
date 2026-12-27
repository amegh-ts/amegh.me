/* the lenses of his mask, seen from the front, in metres. They are drawn live, so he can narrow and widen them: here is
   their one outline, for the city, for the comic look and for the tests */

/** where they lie, and the way they slant: he squints across it */
export const LENS = {middle: [0.044, 1.7185], slant: [0.8, 0.6], rim: 0.0042} as const;

/** the outline of the one on his left, as points; the other is its mirror image */
export function lens() {
  const inner = [0.0175, 1.697],
    outer = [0.0705, 1.7475],
    out: [number, number][] = [];
  const curve = (from: number[], a: number[], b: number[], to: number[]) => {
    for (let i = 0; i < 9; i++) {
      const t = i / 9,
        s = 1 - t,
        q = (k: number) => s ** 3 * from[k]! + 3 * s * s * t * a[k]! + 3 * s * t * t * b[k]! + t ** 3 * to[k]!;
      out.push([q(0), q(1)]);
    }
  };
  /* full below, a long brow above */
  curve(inner, [0.033, 1.686], [0.064, 1.7], outer);
  curve(outer, [0.049, 1.7505], [0.025, 1.7265], inner);
  return out;
}
