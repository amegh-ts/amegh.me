/* puts a cover together on paper: city, title, hero, page furniture. Everything is measured on a sheet 1080 wide */
import type {Arranged} from '../arrange';
import type {Place} from '../looks';
import type {Balloon} from './balloon';

export const INK = '#0d0b1a',
  RED = '#d81f30',
  DEEP = '#7d0d1e',
  PAPER = '#fff5e1',
  HOT = '#ff5c52';
export const FACE = 'Bangers, Impact, "Arial Black", system-ui, sans-serif',
  HEAD = '"Barlow Condensed", "Arial Narrow", system-ui, sans-serif';
export type G = CanvasRenderingContext2D;

export interface Sheet {
  w: number;
  h: number;
  name: string;
  line: string;
  place: Place;
  art: HTMLImageElement | null;
  /** index into PRINTS and TITLES */ print: number;
  title: number;
  /** index into TINTS */ tint: number;
  /** picture of the villain, as large as the sheet, and the colour of the light behind him */
  rival: HTMLCanvasElement | null;
  glow?: string;
  /** picture of a pumpkin bomb */ bomb: HTMLCanvasElement | null;
  /** names of the stickers that are on */ extras: readonly string[];
  /** index into SOUNDS */ sound: number;
  /** the middle of that word */ shout: readonly [number, number] | null;
  rush?: 'speed' | 'burst';
  /** where everybody stands */ plan: Arranged;
  /** pictures of the small panels: villain, hero's eyes */ closeups: readonly (HTMLCanvasElement | null)[];
  balloon: Balloon | null;
}
/* page margin: left and top, and the wider strip under the picture */
export const M = 30,
  FOOT = 86;
/** a wallpaper runs to the edges and leaves room for the clock */
export const tall = (s: Sheet) => s.h > 1500;
export const frame = (s: Sheet) =>
  tall(s) ? ([0, 0, s.w, s.h] as const) : ([M, M, s.w - M * 2, s.h - M - FOOT] as const);

export const sheet = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
};
export const noise = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/* dots that grow along a direction: size(0 to 1 down the box) gives the share of a full dot */
export function dots(
  g: G,
  x: number,
  y: number,
  w: number,
  h: number,
  step: number,
  color: string,
  size: (u: number, v: number) => number,
) {
  g.fillStyle = color;
  g.beginPath();
  for (let r = 0, py = y; py < y + h + step; py += step * 0.5, r++)
    for (let px = x + (r % 2) * step * 0.5; px < x + w + step; px += step) {
      const s = size((px - x) / w, (py - y) / h) * step * 0.5;
      if (s > 0.4) {
        g.moveTo(px + s, py);
        g.arc(px, py, s, 0, 7);
      }
    }
  g.fill();
}
