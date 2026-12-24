/** a row of numbers that is the same on every visit */
export function makeRandom(seed: number) {
  let s = seed;
  return (a = 1, b?: number) => {
    s = (s * 16807) % 2147483647;
    const r = (s - 1) / 2147483646;
    return b === undefined ? r * a : a + r * (b - a);
  };
}
/** the city's own row. A new call in the middle moves every building after it, so extras use makeRandom */
export const rnd = makeRandom(11);
