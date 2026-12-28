/** where the seven hang, seen from the middle of the web, for the shape of the window. In the order of `powers` */
export interface Plan {
  narrow: boolean;
  at: [number, number][];
  /** size of the things, and width of their signs */ size: number;
  sign: number;
}

const WIDE: Plan = {
  narrow: false,
  at: [
    [-2.25, -1.55],
    [-2.8, 0.2],
    [-2.25, 1.9],
    [1.75, 2.15],
    [2.75, 0.75],
    [2.7, -1.0],
    [0.9, -2.3],
  ],
  size: 1,
  sign: 1.3,
};
/* upright: three down each side and one under his feet */
const PHONE: [number, number][] = [
  [-1.77, -1.6],
  [-1.85, -0.15],
  [-1.77, 1.25],
  [1.55, 1.25],
  [1.85, -0.15],
  [1.77, -1.6],
  [0, -2.25],
];

/** the same line the camera draws between a phone's picture and a wide one */
export function layout(width: number, height: number): Plan {
  if (width > 820) return WIDE;
  const least = Math.min(width, height * 0.6);
  if (least > 500)
    return {narrow: true, at: PHONE.map(([x, y]): [number, number] => [x * 1.08, y * 1.08]), size: 1, sign: 1.2};
  return least < 350
    ? {narrow: true, at: PHONE, size: 0.82, sign: 1.12}
    : {narrow: true, at: PHONE, size: 0.88, sign: 1.15};
}
