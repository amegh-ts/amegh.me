/* what one of them says, in a balloon whose tail finds his mouth even while he is being turned */
import {breakWord} from './fit';
import {FACE, INK, sheet, type G} from './sheet';

export interface Balloon {
  rows: string[];
  /** middle and size on the sheet */ x: number;
  y: number;
  w: number;
  h: number;
  /** the villain's: dark, with his own light round it */ glow?: string;
  /** where the villain's head is; the hero's moves and comes later */ head?: readonly [number, number, number];
}
const SIZE = 50,
  LEAD = SIZE * 1.06,
  /** a word wider than this is cut, or its balloon would not fit on the cover */
  WORD = 520;

/** breaks a line into even rows and says how large a balloon they need */
export function blow(text: string): Pick<Balloon, 'rows' | 'w' | 'h'> {
  const pen = sheet(1, 1).getContext('2d')!;
  pen.font = `${SIZE}px ${FACE}`;
  const long = (t: string) => pen.measureText(t).width,
    words = text
      .toLocaleUpperCase()
      .split(/\s+/)
      .flatMap(word => breakWord(word, t => long(t) <= WORD));
  /* as many rows as make a round balloon, then the narrowest width that still needs no more: no word left alone */
  const wrap = (most: number) => {
      const rows: string[] = [];
      for (const word of words) {
        const last = rows.at(-1);
        if (last !== undefined && long(`${last} ${word}`) <= most) rows[rows.length - 1] = `${last} ${word}`;
        else rows.push(word);
      }
      return rows;
    },
    widest = Math.max(...words.map(long));
  /* the narrowest balloon with this many rows */
  const narrow = (count: number) => {
    let most = long(words.join(' '));
    while (most - 12 >= widest && wrap(most - 12).length <= count) most -= 12;
    return wrap(most);
  };
  let rows = wrap(Math.max(180, widest, Math.sqrt(long(words.join(' ')) * SIZE * 2.3)));
  rows = narrow(rows.length);
  if (rows.length > 1 && long(rows.at(-1)!) < Math.max(...rows.map(long)) * 0.4) rows = narrow(rows.length - 1);
  return {rows, w: Math.max(...rows.map(long)) + 96, h: rows.length * LEAD + 84};
}

export function say(g: G, b: Balloon, head: readonly [number, number, number] | null) {
  const dark = !!b.glow,
    n = dark ? 44 : 64,
    body = new Path2D();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2,
      /* fuller than an ellipse, so that the corners of the text fit; the villain's is ragged */
      p = (v: number) => Math.sign(v) * Math.abs(v) ** 0.76,
      q = dark ? (i % 2 ? 0.95 : 1.04) : 1;
    body.lineTo(b.x + (p(Math.cos(a)) * b.w * q) / 2, b.y + (p(Math.sin(a)) * b.h * q) / 2);
  }
  body.closePath();
  const tail = new Path2D();
  if (head) {
    const dx = head[0] - b.x,
      dy = head[1] - b.y,
      d = Math.hypot(dx, dy) || 1,
      /* from the rim to just short of his head, and never across the whole page */
      rim = 1 / Math.hypot(dx / d / (b.w / 2), dy / d / (b.h / 2)),
      long = Math.min(Math.max(d - head[2] * (dark ? 0.8 : 1.25), rim + 46), rim + 210);
    if (d > rim) {
      const ux = dx / d,
        uy = dy / d,
        foot = rim * 0.62,
        wide = 34;
      tail.moveTo(b.x + ux * foot - uy * wide, b.y + uy * foot + ux * wide);
      tail.quadraticCurveTo(
        b.x + ux * rim - uy * wide * 0.4,
        b.y + uy * rim + ux * wide * 0.4,
        b.x + ux * long,
        b.y + uy * long,
      );
      tail.quadraticCurveTo(
        b.x + ux * rim + uy * wide * 0.9,
        b.y + uy * rim - ux * wide * 0.9,
        b.x + ux * foot + uy * wide,
        b.y + uy * foot - ux * wide,
      );
      tail.closePath();
    }
  }
  g.save();
  g.lineJoin = 'round';
  const line = (color: string, wide: number) => {
    g.strokeStyle = color;
    g.lineWidth = wide;
    g.stroke(tail);
    g.stroke(body);
  };
  if (b.glow) line(INK, 24);
  line(b.glow ?? INK, b.glow ? 14 : 12);
  g.fillStyle = dark ? '#120c20' : '#ffffff';
  g.fill(tail);
  g.fill(body);
  g.fillStyle = dark ? '#fff5e1' : INK;
  g.font = `${SIZE}px ${FACE}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  b.rows.forEach((r, i) => g.fillText(r, b.x, b.y + (i - (b.rows.length - 1) / 2) * LEAD + 3));
  g.restore();
}
