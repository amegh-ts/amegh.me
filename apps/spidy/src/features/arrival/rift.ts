/* the torn opening of the portal on amegh.me, copied from apps/profile/src/lib/rift.ts so that it looks the same on
   both sides. Change both together */
export type G = CanvasRenderingContext2D;

const INK = '#0d0b1a';
const TAU = Math.PI * 2;
export const noise = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** One jagged loop. `seed` picks its shape, `rough` how far its points jump. */
export function loop(cx: number, cy: number, r: number, seed: number, rough: number, turn = 0): Path2D {
  const p = new Path2D();
  const n = 22;
  for (let i = 0; i < n; i++) {
    const a = turn + ((i + (noise(seed + i * 3) - 0.5) * 0.7) / n) * TAU;
    const q = r * (1 + (i % 2 ? -1 : 1) * rough * (0.35 + noise(seed + i * 7)));
    p.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q);
  }
  p.closePath();
  return p;
}

const RINGS: [size: number, color: string, rough: number][] = [
  [1, INK, 0.1],
  [0.95, '#ff2e88', 0.09],
  [0.9, INK, 0.07],
  [0.87, '#22c7ff', 0.08],
  [0.82, '#ffd23f', 0.07],
  [0.78, '#7a2cf0', 0.06],
  [0.735, INK, 0.05],
];
/** Share of the radius that is open. */
export const OPEN = 0.71;

/** The rings from the outside in. `step` counts drawings, not time: the shapes jump, as if drawn by hand. */
export function rift(g: G, cx: number, cy: number, r: number, step: number): void {
  RINGS.forEach(([size, color, rough], k) => {
    const seed = k * 40 + (Math.floor(step / 2 + k * 0.4) % 5) * 11;
    const off = r * 0.012 * (k % 2 ? 1 : -1);
    g.fillStyle = color;
    g.fill(loop(cx + off, cy - off * 0.6, r * size, seed, rough, k * 0.5));
  });
  // splinters that broke loose
  for (let i = 0; i < 18; i++) {
    const a = noise(i + 60) * TAU;
    const far = r * (1.02 + noise(i + 80 + (Math.floor(step / 3) % 4) * 20) * 0.16);
    const s = r * (0.012 + noise(i + 100) * 0.035);
    g.fillStyle = [INK, '#ff2e88', '#22c7ff', '#7a2cf0'][i % 4];
    g.beginPath();
    for (let k = 0; k < 3; k++) {
      const b = a + k * 2.2 + noise(i + k);
      g.lineTo(cx + Math.cos(a) * far + Math.cos(b) * s, cy + Math.sin(a) * far + Math.sin(b) * s);
    }
    g.fill();
  }
}
