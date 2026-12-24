/* one big noise, lettered by hand behind the hero */
import {FACE, frame, INK, noise, PAPER, sheet, tall, type G, type Sheet} from '../print/sheet';
import {web} from '../print/silk';

interface Sound {
  name: string;
  /** colour of the letters and of what bursts behind them */ fill: string;
  burst: string;
  /** a web flies open instead of a blast */ silk?: boolean;
}
export const SOUNDS: (Sound | null)[] = [
  null,
  {name: 'Thwip!', fill: '#ffffff', burst: '#d81f30', silk: true},
  {name: 'Krakoom!', fill: '#ffd23f', burst: '#e0263a'},
  {name: 'Whoosh!', fill: '#8fe6ff', burst: '#1c4fc4'},
  {name: 'Snap!', fill: '#ff5c52', burst: '#fff5e1'},
  {name: 'Zzzap!', fill: '#fff6a8', burst: '#5a2cc0'},
];

const TAU = Math.PI * 2;

/** a word that grows toward its end, on a blast or a web */
export function noiseWord(g: G, sound: Sound, x: number, y: number, wide: number, turn: number) {
  const F = 200,
    text = sound.name.toUpperCase(),
    pen = sheet(1, 1).getContext('2d')!;
  pen.font = `${F}px ${FACE}`;
  const letters = [...text].map((t, i) => ({
      t,
      k: 0.82 + 0.36 * (i / Math.max(1, text.length - 1)),
      w: pen.measureText(t).width,
    })),
    long = letters.reduce((n, l) => n + l.w * l.k * 1.02, 0),
    size = wide / long;
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  g.scale(size, size);
  g.lineJoin = 'round';
  if (sound.silk)
    web(
      g,
      0,
      0,
      Array.from({length: 13}, (_, i) => {
        const a = ((i + noise(i) * 0.5) / 13) * TAU;
        return [a, long * 0.62 * (0.62 + 0.38 * Math.abs(Math.cos(a))) * (0.85 + noise(i + 30) * 0.3)] as [
          number,
          number,
        ];
      }),
      [0.3, 0.5, 0.72, 0.92],
      {width: 9, edge: 13, closed: true, silk: '#fff'},
    );
  else
    for (const [r, color] of [
      [1.07, INK],
      [1, sound.burst],
      [0.8, PAPER],
      [0.74, sound.burst],
    ] as const) {
      g.fillStyle = color;
      g.beginPath();
      const n = 26;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU,
          q = r * (i % 2 ? 0.7 : 0.94 + noise(i + 3) * 0.32);
        g.lineTo(Math.cos(a) * long * 0.62 * q, Math.sin(a) * F * 1.02 * q);
      }
      g.fill();
    }
  const each = (paint: (t: string) => void) => {
    let px = -long / 2;
    letters.forEach(({t, k, w}, i) => {
      g.save();
      g.translate(px + (w * k) / 2, F * 0.36 * k + (i % 2 ? 7 : -7));
      g.rotate((i % 2 ? 1 : -1) * 0.05);
      g.scale(k, k);
      g.font = `${F}px ${FACE}`;
      g.textAlign = 'center';
      g.textBaseline = 'alphabetic';
      paint(t);
      g.restore();
      px += w * k * 1.02;
    });
  };
  g.strokeStyle = g.fillStyle = INK;
  g.lineWidth = 40;
  for (const d of [14, 7, 0]) {
    g.save();
    g.translate(d * 0.7, d);
    each(t => g.strokeText(t, 0, 0));
    g.restore();
  }
  if (sound.silk) {
    g.strokeStyle = sound.burst;
    g.lineWidth = 20;
    each(t => g.strokeText(t, 0, 0));
  }
  g.fillStyle = sound.fill;
  each(t => g.fillText(t, 0, 0));
  g.restore();
}

export function shout(g: G, s: Sheet) {
  const sound = SOUNDS[s.sound];
  if (!sound) return;
  const [x, y, w, h] = frame(s);
  noiseWord(g, sound, x + w * 0.76, y + h * (tall(s) ? 0.62 : 0.63), 400, -0.16);
}
