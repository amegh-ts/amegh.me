/* lays a cover together: paper, city, title, hero, stickers. Layers are drawn once and kept */
import {TINTS} from '../looks';
import {senses, stick} from '../stickers';
import {PAPER, M, tall, frame, sheet, type Sheet} from './sheet';
import {backdrop} from './backdrop';
import {lettering, twoRows} from './lettering';
import {glitch, misprint} from './shift';
import {worn} from './worn';

const box = (s: Sheet) => ({x: M + 12, y: tall(s) ? 440 : M + 62, w: s.w - M * 2 - 24, h: twoRows(s.name) ? 450 : 372});

/** paper, city and title: everything he stands in front of */
export function behind(s: Sheet, k: number) {
  const c = sheet(s.w * k, s.h * k),
    g = c.getContext('2d')!;
  g.scale(k, k);
  g.fillStyle = PAPER;
  g.fillRect(0, 0, s.w, s.h);
  backdrop(g, s);
  return c;
}
export function masthead(s: Sheet, k: number) {
  const b = box(s);
  if (!s.name) return {...b, art: null};
  return {
    ...b,
    art: lettering(s.name.toLocaleUpperCase(), s.title, b.w, b.h, k, TINTS[s.tint], s.extras.includes('Webbed title')),
  };
}

/** the sound word and whatever flies between the title and the hero */
export function between(s: Sheet, k: number) {
  const c = sheet(s.w * k, s.h * k),
    g = c.getContext('2d')!;
  g.scale(k, k);
  stick(g, s, 'middle');
  return c;
}

export interface Layers {
  back: HTMLCanvasElement;
  title: ReturnType<typeof masthead>;
  middle: HTMLCanvasElement;
  front: HTMLCanvasElement;
}

/** One finished cover. `hero` is as wide as the sheet, clear where he is not. `ahead` prints the title over him */
export function press(
  out: HTMLCanvasElement,
  s: Sheet,
  l: Layers,
  hero: HTMLCanvasElement | HTMLImageElement | null,
  k: number,
  ahead = false,
  /** his head on the sheet: middle and radius, for the lines round it */ head: [number, number, number] | null = null,
) {
  const W = Math.round(s.w * k),
    H = Math.round(s.h * k);
  if (out.width !== W || out.height !== H) {
    out.width = W;
    out.height = H;
  }
  const g = out.getContext('2d')!,
    [x, y, w, h] = frame(s),
    t = l.title;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.drawImage(l.back, 0, 0);
  g.setTransform(k, 0, 0, k, 0, 0);
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  const letters = () => {
    if (t.art) g.drawImage(t.art, t.x, t.y, t.w, t.h);
  };
  if (!ahead) letters();
  g.drawImage(l.middle, 0, 0, s.w, s.h);
  if (head && s.extras.includes('Spider sense')) senses(g, head[0], head[1], head[2]);
  if (hero) {
    const hh = (s.w * hero.height) / hero.width,
      hy = (s.h - hh) * 0.7,
      he = () => g.drawImage(hero, 0, hy, s.w, hh);
    /* he stands off the title like a cut-out: a flat shadow on the letters only */
    if (!ahead && t.art) {
      g.save();
      g.beginPath();
      g.rect(t.x, t.y, t.w, t.h * 0.92);
      g.clip();
      g.shadowColor = 'rgba(13,11,26,.5)';
      g.shadowOffsetX = 13 * k;
      g.shadowOffsetY = 15 * k;
      he();
      g.restore();
    }
    he();
    if (ahead) letters();
  }
  const wash = (how: GlobalCompositeOperation, color: string) => {
    g.globalCompositeOperation = how;
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  };
  if (s.print === 2) {
    wash('saturation', '#808080');
    wash('soft-light', 'rgba(255,255,255,.25)');
    wash('overlay', '#e01c30');
    wash('multiply', PAPER);
  }
  if (s.print === 3) {
    wash('saturation', 'rgba(128,128,128,.45)');
    wash('screen', 'rgb(46,30,28)');
    wash('multiply', '#f3dcae');
    g.globalCompositeOperation = 'source-over';
  }
  if (s.print === 4) misprint(out, g, [x, y, w, h], k);
  if (s.print === 5) glitch(out, g, [x, y, w, h], k);
  g.restore();
  g.globalCompositeOperation = 'source-over';
  g.drawImage(l.front, 0, 0, s.w, s.h);
  if (s.print === 3) worn(g, s);
}
