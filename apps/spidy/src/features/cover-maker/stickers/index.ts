/* what a visitor can put on a cover. New one: a line in EXTRAS or SOUNDS */
import {splatTex} from '@/engine/lib/webbing';
import {FACE, frame, HEAD, INK, noise, PAPER, RED, tall, type G, type Sheet} from '../print/sheet';
import {cornerWeb, spider} from '../print/silk';
import {shout} from './sounds';

/** where it is printed: on the sky, behind the title, between title and hero, over the picture, over everything */
type Layer = 'sky' | 'back' | 'middle' | 'front' | 'top';
interface Extra {
  name: string;
  /** drawn here; the title and the lines round his head are drawn where those are */
  on: Partial<Record<Layer, (g: G, s: Sheet) => void>>;
  /** part of a 1080 by 1350 sheet shown on its button */ crop: [number, number, number, number];
}

const TAU = Math.PI * 2;
let burst: CanvasImageSource | null = null;

const bomb = (g: G, s: Sheet, u: number, v: number, size: number, turn: number) => {
  if (!s.bomb) return;
  const [x, y, w, h] = frame(s);
  g.save();
  g.translate(x + u * w, y + v * h);
  /* the way it came */
  g.strokeStyle = PAPER;
  g.lineCap = 'round';
  for (const [r, wide] of [
    [0.5, 7],
    [0.66, 5],
    [0.8, 3],
  ]) {
    g.lineWidth = (wide * size) / 200;
    g.beginPath();
    g.arc(0, 0, size * r, turn - 0.5 - Math.PI / 2, turn + 0.35 - Math.PI / 2);
    g.stroke();
  }
  const heat = g.createRadialGradient(0, 0, size * 0.2, 0, 0, size * 0.72);
  heat.addColorStop(0, 'rgba(255,170,50,.75)');
  heat.addColorStop(1, 'rgba(255,120,30,0)');
  g.fillStyle = heat;
  g.fillRect(-size, -size, size * 2, size * 2);
  g.rotate(turn * 0.5);
  g.drawImage(s.bomb, -size / 2, -size / 2, size, size);
  g.restore();
};

export const EXTRAS: Extra[] = [
  {name: 'Webbed title', on: {}, crop: [0, 0, 1080, 864]},
  {
    name: 'Corner webs',
    on: {
      back(g, s) {
        const [x, y, w, h] = frame(s),
          top = y + (tall(s) ? 0 : 62);
        cornerWeb(g, x, top, 400, 1, 1, 2);
        cornerWeb(g, x + w, top, 290, -1, 1, 7);
        cornerWeb(g, x + w, y + h, 360, -1, -1, 19);
      },
    },
    crop: [30, 88, 460, 368],
  },
  {name: 'Spider sense', on: {}, crop: [0, 0, 1080, 864]},
  {
    name: 'Spider light',
    on: {
      sky(g, s) {
        const [x, y, w, h] = frame(s),
          cx = x + w * 0.21,
          cy = y + h * 0.45,
          r = 138,
          beam = g.createLinearGradient(cx, cy, x + w * 0.42, y + h);
        beam.addColorStop(0, 'rgba(255,244,214,.5)');
        beam.addColorStop(1, 'rgba(255,244,214,.12)');
        g.fillStyle = beam;
        g.beginPath();
        g.moveTo(cx - r * 0.9, cy + r * 0.35);
        g.lineTo(x + w * 0.4, y + h);
        g.lineTo(x + w * 0.46, y + h);
        g.lineTo(cx + r * 0.95, cy - r * 0.25);
        g.fill();
        const halo = g.createRadialGradient(cx, cy, r * 0.8, cx, cy, r * 1.7);
        halo.addColorStop(0, 'rgba(255,236,190,.6)');
        halo.addColorStop(1, 'rgba(255,236,190,0)');
        g.fillStyle = halo;
        g.fillRect(cx - r * 2, cy - r * 2, r * 4, r * 4);
        g.fillStyle = '#fff3d6';
        g.beginPath();
        g.ellipse(cx, cy, r, r * 0.96, 0, 0, 7);
        g.fill();
        spider(g, cx, cy, r * 0.8, {body: '#3a0a1c'});
      },
    },
    crop: [50, 410, 420, 336],
  },
  {
    name: 'Web splat',
    on: {
      front(g, s) {
        const [x, y, , h] = frame(s);
        burst ||= splatTex(6).image as HTMLCanvasElement;
        g.save();
        g.translate(x + 120, y + h * (tall(s) ? 0.68 : 0.7));
        g.rotate(-0.35);
        g.drawImage(burst, -270, -200, 540, 400);
        g.restore();
      },
    },
    crop: [30, 740, 400, 320],
  },
  {
    name: 'Crawlers',
    on: {
      top(g, s) {
        const [x, y, w, h] = frame(s),
          low = tall(s) ? 0.76 : 0.8;
        for (const [u, v, r, turn] of [
          [0.05, 0.2, 40, 2.7],
          [0.965, 0.3, 54, -0.5],
          [0.045, low - 0.3, 34, 0.35],
          [0.94, low - 0.12, 40, -2.5],
          [0.07, low - 0.02, 58, 0.7],
          [0.88, 0.17, 30, 1.2],
        ]) {
          g.save();
          g.translate(5, 7);
          spider(g, x + u * w, y + v * h, r, {turn, body: 'rgba(13,11,26,.4)', step: 1});
          g.restore();
          spider(g, x + u * w, y + v * h, r, {turn, mark: '#ff3b46', edge: PAPER, step: 1});
        }
      },
    },
    crop: [30, 890, 190, 152],
  },
  {
    name: 'Pumpkin bombs',
    on: {
      middle(g, s) {
        bomb(g, s, 0.1, 0.42, 120, -0.6);
        bomb(g, s, 0.9, 0.7, 170, 0.7);
      },
      front(g, s) {
        bomb(g, s, 0.15, tall(s) ? 0.68 : 0.71, 250, -0.9);
      },
    },
    crop: [30, 760, 330, 264],
  },
  {
    name: 'Seal',
    on: {
      top(g, s) {
        /* the little stamp every comic of the time had to carry */
        const [x, y, w] = frame(s),
          sw = 122,
          sh = 156,
          px = x + w - sw - 26,
          py = y + (tall(s) ? 470 : 86);
        g.fillStyle = PAPER;
        g.strokeStyle = INK;
        g.lineWidth = 5;
        g.beginPath();
        g.roundRect(px, py, sw, sh, 16);
        g.fill();
        g.stroke();
        g.lineWidth = 2;
        g.beginPath();
        g.roundRect(px + 8, py + 8, sw - 16, sh - 16, 10);
        g.stroke();
        spider(g, px + sw / 2, py + 72, 32, {mark: RED});
        g.fillStyle = INK;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = `700 21px ${HEAD}`;
        g.fillText('APPROVED', px + sw / 2, py + 26);
        g.fillText('BY THE', px + sw / 2, py + 118);
        g.fillText('SPIDERS', px + sw / 2, py + 138);
      },
    },
    crop: [845, 100, 205, 164],
  },
  {
    name: 'Price burst',
    on: {
      top(g, s) {
        const [x, y, w, h] = frame(s);
        g.save();
        g.translate(x + w - 124, y + h - (tall(s) ? 480 : 250));
        g.rotate(0.14);
        const star = (r: number, color: string) => {
          g.fillStyle = color;
          g.beginPath();
          for (let i = 0; i < 32; i++) {
            const a = (i / 32) * TAU,
              q = r * (i % 2 ? 0.82 : 1 + (noise(i) - 0.5) * 0.08);
            g.lineTo(Math.cos(a) * q, Math.sin(a) * q);
          }
          g.fill();
        };
        star(118, INK);
        star(106, '#ffd23f');
        g.fillStyle = INK;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = `34px ${FACE}`;
        g.fillText('STILL ONLY', 0, -42);
        g.fillStyle = RED;
        g.font = `86px ${FACE}`;
        g.fillText('12¢', 0, 20);
        g.restore();
      },
    },
    crop: [790, 850, 270, 216],
  },
];

/** prints the chosen stickers of one layer */
export function stick(g: G, s: Sheet, layer: Layer) {
  for (const e of EXTRAS)
    if (s.extras.includes(e.name)) {
      g.save();
      e.on[layer]?.(g, s);
      g.restore();
    }
  if (layer === 'middle') shout(g, s);
}

/** the tingle: crooked lines that stand off his head on all sides but below */
export function senses(g: G, x: number, y: number, r: number) {
  g.save();
  g.lineCap = g.lineJoin = 'round';
  const path = new Path2D(),
    n = 11;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + ((i / (n - 1)) * 2 - 1) * 1.95,
      from = r * 1.42,
      long = r * (i % 2 ? 0.75 : 1.15);
    for (let k = 0; k <= 5; k++) {
      const d = from + (long * k) / 5,
        off = k === 0 || k === 5 ? 0 : (k % 2 ? 1 : -1) * r * 0.1,
        px = x + Math.cos(a) * d - Math.sin(a) * off,
        py = y + Math.sin(a) * d + Math.cos(a) * off;
      if (k) path.lineTo(px, py);
      else path.moveTo(px, py);
    }
  }
  for (const [color, width] of [
    [INK, 0.2],
    ['#ffffff', 0.1],
  ] as const) {
    g.strokeStyle = color;
    g.lineWidth = r * width;
    g.stroke(path);
  }
  g.restore();
}
