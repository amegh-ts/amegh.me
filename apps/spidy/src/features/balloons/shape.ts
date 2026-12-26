/* the outline of a balloon and its tail, as SVG paths around the middle of the balloon at 0,0 */
import type {Voice} from '@/content/quips';

type Point = [number, number];
export interface Outline {
  body: string;
  /** the little bubbles of a thought */ trail: {x: number; y: number; r: number}[];
}

/** half width and half height of the shape that holds a box of text of this size */
export function around(w: number, h: number, voice: Voice): Point {
  if (voice === 'think') return [w / 2 + 14, h / 2 + 11];
  if (voice === 'shout') return [w / 2 + 16, h / 2 + 13];
  return [w / 2 + 12, h / 2 + 9];
}

const n = (v: number) => Math.round(v * 10) / 10;
const xy = ([x, y]: Point) => `${n(x)} ${n(y)}`;

/** a point of a rounded box, `p` 2 for an ellipse, higher for squarer */
function rim(a: number, b: number, angle: number, p: number): Point {
  const c = Math.cos(angle),
    s = Math.sin(angle);
  return [a * Math.sign(c) * Math.abs(c) ** (2 / p), b * Math.sign(s) * Math.abs(s) ** (2 / p)];
}

/** `tip` is where the tail ends, seen from the middle. `tilt` in radians turns the balloon but not the tip */
export function outline(a: number, b: number, voice: Voice, tip: Point, tilt: number): Outline {
  const cos = Math.cos(tilt),
    sin = Math.sin(tilt);
  const turn = ([x, y]: Point): Point => [x * cos - y * sin, x * sin + y * cos];
  const p = voice === 'say' || voice === 'whisper' ? 3 : 2.4;
  const at = (angle: number, grow = 1) => {
    const [x, y] = rim(a, b, angle, p);
    return turn([x * grow, y * grow]);
  };
  const toward = Math.atan2(tip[1] / b, tip[0] / a) - tilt;

  if (voice === 'think') {
    const bumps = Math.max(9, Math.round((a + b) / 13)),
      step = (Math.PI * 2) / bumps;
    let d = `M${xy(at(0))}`;
    for (let i = 1; i <= bumps; i++) d += `Q${xy(at((i - 0.5) * step, 1.3))} ${xy(at(i * step))}`;
    const start = at(toward, 1.1),
      trail = [0.22, 0.56, 0.86].map((k, i) => ({
        x: n(start[0] + (tip[0] - start[0]) * k),
        y: n(start[1] + (tip[1] - start[1]) * k),
        r: [6.5, 4.5, 3][i],
      }));
    return {body: d + 'Z', trail};
  }

  /* half the width of the tail where it leaves the balloon, as an angle */
  const gap = Math.min(0.34, 11 / Math.hypot(a * Math.sin(toward), b * Math.cos(toward)));
  const from = toward + gap,
    round = Math.PI * 2 - gap * 2;
  const points: Point[] = [];
  if (voice === 'shout') {
    const spikes = 2 * Math.max(9, Math.round((a + b) / 15));
    for (let i = 0; i <= spikes; i++)
      points.push(at(from + (round * i) / spikes, i % 2 ? (i % 4 === 1 ? 1.26 : 1.18) : 0.99));
  } else {
    for (let i = 0; i <= 56; i++) points.push(at(from + (round * i) / 56));
  }
  /* the tail bends a little, like one drawn with a brush */
  const first = points[0],
    last = points[points.length - 1],
    side = tip[0] < 0 ? 1 : -1;
  const bend = (q: Point): Point => {
    const dx = tip[0] - q[0],
      dy = tip[1] - q[1],
      len = Math.hypot(dx, dy) || 1,
      k = voice === 'shout' ? 0 : Math.min(7, len * 0.14) * side;
    return [q[0] + dx * 0.5 - (dy / len) * k, q[1] + dy * 0.5 + (dx / len) * k];
  };
  const body = `M${points.map(xy).join('L')}Q${xy(bend(last))} ${xy(tip)}Q${xy(bend(first))} ${xy(first)}Z`;
  return {body, trail: []};
}
