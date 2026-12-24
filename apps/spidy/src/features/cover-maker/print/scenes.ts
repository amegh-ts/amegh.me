/* backdrops drawn on the spot, no photo of the city behind them */
import {dots, INK, noise, PAPER, type G} from './sheet';
import {spider, web} from './silk';

type Paint = (g: G, x: number, y: number, w: number, h: number) => void;
export type SceneName = 'web' | 'portal' | 'emblem' | 'danger';

const TAU = Math.PI * 2;
function wedges(g: G, cx: number, cy: number, far: number, n: number, colors: string[]) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[i % colors.length];
    const a = ((i + noise(i) * 0.5) / n) * TAU,
      b = ((i + 1 + noise((i + 1) % n) * 0.5) / n) * TAU;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(a) * far, cy + Math.sin(a) * far);
    g.lineTo(cx + Math.cos(b + 0.004) * far, cy + Math.sin(b + 0.004) * far);
    g.fill();
  }
}

/** a great web on red */
const spun: Paint = (g, x, y, w, h) => {
  const cx = x + w * 0.5,
    cy = y + h * 0.56,
    far = Math.hypot(w, h) * 0.86,
    n = 18;
  const bg = g.createRadialGradient(cx, cy, 40, cx, cy, far * 0.72);
  bg.addColorStop(0, '#ff6a57');
  bg.addColorStop(0.4, '#d81f30');
  bg.addColorStop(1, '#4d0716');
  g.fillStyle = bg;
  g.fillRect(x, y, w, h);
  wedges(g, cx, cy, far, 18, ['rgba(77,7,22,.3)', 'rgba(77,7,22,0)']);
  dots(
    g,
    x,
    y,
    w,
    h,
    17,
    'rgba(60,4,18,.55)',
    (u, v) => Math.max(0, Math.hypot((u - 0.5) * w, (v - 0.56) * h) / (far * 0.72) - 0.32) * 1.2,
  );
  web(
    g,
    cx,
    cy,
    Array.from({length: n}, (_, i) => [((i + (noise(i) - 0.5) * 0.42) / n) * TAU, far] as [number, number]),
    [0.06, 0.09, 0.13, 0.18, 0.24, 0.31, 0.39, 0.48, 0.58, 0.7, 0.84],
    {width: 4, edge: 6, closed: true, ink: '#3a0410'},
  );
};

/** the way into somebody else's city: rings of colour that do not line up */
const portal: Paint = (g, x, y, w, h) => {
  const cx = x + w * 0.5,
    cy = y + h * 0.55,
    far = Math.hypot(w, h) * 0.66,
    COLORS = ['#ff2e88', '#ffd23f', '#22c7ff', '#7a2cf0', '#ff6a2e', '#18e0b0'];
  g.fillStyle = '#160a2c';
  g.fillRect(x, y, w, h);
  /* each ring is a many-cornered shape, turned a little against the last */
  for (let k = 12; k >= 0; k--) {
    const r = 70 + (far - 70) * (k / 12) ** 1.35,
      n = 9,
      turn = k * 0.37;
    g.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = turn + ((i % n) / n) * TAU,
        q = r * (0.9 + noise((i % n) + k * 13) * 0.24);
      g.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q);
    }
    g.fillStyle = k % 2 ? '#1a0c36' : COLORS[(k / 2) % COLORS.length];
    g.fill();
    g.strokeStyle = COLORS[(k + 3) % COLORS.length];
    g.lineWidth = 3 + k * 0.7;
    g.stroke();
  }
  const heart = g.createRadialGradient(cx, cy, 10, cx, cy, far * 0.42);
  heart.addColorStop(0, 'rgba(255,255,255,1)');
  heart.addColorStop(0.35, 'rgba(255,244,210,.75)');
  heart.addColorStop(1, 'rgba(255,120,200,0)');
  g.fillStyle = heart;
  g.fillRect(x, y, w, h);
  dots(g, x, y, w, h, 19, 'rgba(22,10,44,.75)', (u, v) =>
    Math.min(1, Math.max(0, Math.hypot((u - 0.5) * w, (v - 0.55) * h) / far - 0.3) * 1.15),
  );
  web(
    g,
    cx,
    cy,
    Array.from({length: 14}, (_, i) => [((i + noise(i + 4) * 0.5) / 14) * TAU, far * 1.3] as [number, number]),
    [0.2, 0.31, 0.45, 0.62, 0.82],
    {width: 3.5, edge: 0, closed: true, silk: 'rgba(255,255,255,.85)'},
  );
  /* shards that broke loose */
  for (let i = 0; i < 26; i++) {
    const a = noise(i + 60) * TAU,
      r = far * (0.4 + noise(i + 80) * 0.5),
      s = 12 + noise(i + 100) * 34,
      px = cx + Math.cos(a) * r,
      py = cy + Math.sin(a) * r;
    g.fillStyle = COLORS[i % COLORS.length];
    g.beginPath();
    for (let k = 0; k < 3; k++)
      g.lineTo(px + Math.cos(a + k * 2.2 + noise(i + k)) * s, py + Math.sin(a + k * 2.2 + noise(i + k)) * s * 0.7);
    g.fill();
  }
};

/** the sign of the spider, as big as the wall it is sprayed on */
const emblem: Paint = (g, x, y, w, h) => {
  const cx = x + w * 0.5,
    cy = y + h * 0.52;
  const bg = g.createLinearGradient(0, y, 0, y + h);
  bg.addColorStop(0, '#1b1026');
  bg.addColorStop(1, '#0d0b1a');
  g.fillStyle = bg;
  g.fillRect(x, y, w, h);
  dots(g, x, y, w, h, 16, 'rgba(216,31,48,.42)', (u, v) => Math.max(0, 0.95 - Math.hypot(u - 0.5, v - 0.56) * 1.5));
  g.save();
  g.translate(9, 12);
  spider(g, cx, cy, w * 0.5, {body: 'rgba(0,0,0,.6)'});
  g.restore();
  spider(g, cx, cy, w * 0.5, {body: '#e0263a'});
  /* spray that missed, and paint that ran */
  g.fillStyle = '#e0263a';
  for (let i = 0; i < 130; i++) {
    const a = noise(i + 11) * TAU,
      r = w * (0.2 + noise(i + 300) * 0.42);
    g.beginPath();
    g.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 1.1, 1 + noise(i + 500) ** 4 * 9, 0, 7);
    g.fill();
  }
  for (const [u, v, long] of [
    [-0.115, 0.36, 130],
    [0.03, 0.4, 210],
    [0.12, 0.35, 90],
    [-0.36, 0.57, 100],
    [0.36, 0.57, 150],
  ]) {
    const px = cx + u * w,
      py = cy + v * w;
    g.beginPath();
    g.roundRect(px - 5, py - 30, 10, long, 5);
    g.fill();
  }
};

/** something is about to hit him: red and blue halves, all lines on him */
const danger: Paint = (g, x, y, w, h) => {
  const cx = x + w * 0.5,
    cy = y + h * 0.5,
    far = Math.hypot(w, h);
  g.fillStyle = '#ffd23f';
  g.fillRect(x, y, w, h);
  wedges(g, cx, cy, far, 34, ['#ffd23f', '#ff8a1e']);
  dots(g, x, y, w, h, 18, 'rgba(216,31,48,.6)', (u, v) => Math.max(0, Math.hypot(u - 0.5, v - 0.5) - 0.24) * 1.7);
  /* waves that run out from his head */
  for (let k = 0; k < 5; k++) {
    const r = w * (0.25 + k * 0.15),
      n = 40;
    g.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU,
        q = r * (i % 2 ? 0.93 : 1.07);
      g.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q);
    }
    g.closePath();
    g.lineJoin = 'round';
    g.strokeStyle = INK;
    g.lineWidth = 20 - k * 2;
    g.stroke();
    g.strokeStyle = k % 2 ? PAPER : '#e0263a';
    g.lineWidth = 10 - k;
    g.stroke();
  }
};

export const SCENES: Record<SceneName, Paint> = {web: spun, portal, emblem, danger};
