/* webs and spiders in ink, shared by backdrops, titles and stickers */
import {INK, PAPER, noise, type G} from './sheet';

type Spoke = [angle: number, length: number];

/** a web spun between spokes: rings sag toward the middle, ink first, silk on top */
export function web(
  g: G,
  cx: number,
  cy: number,
  spokes: Spoke[],
  rings: number[],
  o: {width?: number; edge?: number; closed?: boolean; silk?: string; ink?: string; sag?: number} = {},
) {
  const {width = 4, edge = 7, closed = false, silk = PAPER, ink = INK, sag = 0.8} = o,
    n = spokes.length,
    path = new Path2D(),
    at = (i: number, k: number) => {
      const [a, r] = spokes[i % n];
      return [cx + Math.cos(a) * r * k, cy + Math.sin(a) * r * k] as const;
    };
  for (let i = 0; i < n; i++) {
    path.moveTo(cx, cy);
    path.lineTo(...at(i, 1));
  }
  rings.forEach((k, r) => {
    for (let i = 0; i < n - (closed ? 0 : 1); i++) {
      const a = at(i, k * (1 + (noise(i + r * 9) - 0.5) * 0.05)),
        b = at(i + 1, k * (1 + (noise(((i + 1) % n) + r * 9) - 0.5) * 0.05)),
        mx = (a[0] + b[0]) / 2,
        my = (a[1] + b[1]) / 2;
      path.moveTo(...a);
      path.quadraticCurveTo(cx + (mx - cx) * sag, cy + (my - cy) * sag, ...b);
    }
  });
  g.save();
  g.lineCap = g.lineJoin = 'round';
  if (edge) {
    g.strokeStyle = ink;
    g.lineWidth = width + edge;
    g.stroke(path);
  }
  g.strokeStyle = silk;
  g.lineWidth = width;
  g.stroke(path);
  g.restore();
}

/** a web across a corner; `sx`, `sy` say which way it opens */
export function cornerWeb(g: G, x: number, y: number, r: number, sx: 1 | -1, sy: 1 | -1, seed = 1, width = 4) {
  const n = 7,
    spokes = Array.from({length: n}, (_, i): Spoke => {
      const a = (i / (n - 1)) * (Math.PI / 2),
        edge = i === 0 || i === n - 1;
      return [Math.atan2(Math.sin(a) * sy, Math.cos(a) * sx), r * (edge ? 1.12 : 0.86 + noise(i + seed) * 0.24)];
    });
  web(g, x, y, spokes, [0.2, 0.35, 0.51, 0.68, 0.86], {width, sag: 0.86});
}

/** a spider from above, legs long and jointed; `r` is the reach of a leg */
export function spider(
  g: G,
  x: number,
  y: number,
  r: number,
  o: {turn?: number; body?: string; mark?: string; edge?: string; step?: number} = {},
) {
  const {turn = 0, body = INK, mark, edge, step = 0} = o;
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  g.scale(r, r);
  g.lineCap = g.lineJoin = 'round';
  const LEGS = [
      [-0.32, 0.34, -0.72, 0.42, -1.12],
      [-0.2, 0.5, -0.42, 0.88, -0.58],
      [-0.06, 0.52, 0.02, 0.92, 0.32],
      [0.04, 0.4, 0.3, 0.62, 0.98],
    ],
    path = new Path2D();
  for (const s of [-1, 1])
    LEGS.forEach(([from, kx, ky, tx, ty], i) => {
      const d = step * ((i + (s > 0 ? 1 : 0)) % 2 ? 0.09 : -0.09);
      path.moveTo(s * 0.1, from);
      path.quadraticCurveTo(s * kx * 0.7, (from + ky) / 2 - 0.05, s * kx, ky + d);
      path.quadraticCurveTo(s * (kx + tx) * 0.54, (ky + ty) / 2 + d, s * tx, ty + d * 1.6);
    });
  const trunk = new Path2D();
  trunk.ellipse(0, 0.3, 0.26, 0.4, 0, 0, 7);
  trunk.ellipse(0, -0.22, 0.18, 0.21, 0, 0, 7);
  if (edge) {
    g.strokeStyle = edge;
    g.lineWidth = 0.17;
    g.stroke(path);
    g.lineWidth = 0.08;
    g.stroke(trunk);
  }
  g.strokeStyle = g.fillStyle = body;
  g.lineWidth = 0.105;
  g.stroke(path);
  g.fill(trunk);
  if (mark) {
    g.fillStyle = mark;
    g.beginPath();
    g.moveTo(-0.1, 0.14);
    g.lineTo(0.1, 0.14);
    g.lineTo(0.025, 0.3);
    g.lineTo(0.1, 0.48);
    g.lineTo(-0.1, 0.48);
    g.lineTo(-0.025, 0.3);
    g.fill();
  }
  g.restore();
}
