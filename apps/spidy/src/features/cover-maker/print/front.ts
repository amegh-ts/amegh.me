import {INK, RED, PAPER, HOT, FACE, HEAD, FOOT, tall, frame, sheet, noise, dots, type Sheet} from './sheet';
import {spider} from './silk';
import {stick} from '../stickers';

/** the stickers on top: issue strip, his line, barcode, credits, frame */
export function front(s: Sheet, k: number, face: HTMLCanvasElement | null) {
  const c = sheet(s.w * k, s.h * k),
    g = c.getContext('2d')!;
  g.scale(k, k);
  const [x, y, w, h] = frame(s);
  g.lineJoin = 'round';
  g.textBaseline = 'middle';
  const wall = tall(s),
    low = wall ? 236 : 0;

  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  stick(g, s, 'front');
  g.restore();

  if (!wall) {
    g.strokeStyle = INK;
    g.lineWidth = 9;
    g.strokeRect(x, y, w, h);
    /* issue strip along the top edge */
    const ty = y,
      sh = 56;
    g.fillStyle = PAPER;
    g.fillRect(x + 4, ty + 4, w - 8, sh);
    g.fillStyle = INK;
    g.fillRect(x + 4, ty + sh + 1, w - 8, 6);
    g.fillStyle = RED;
    g.fillRect(x + 4, ty + 4, 132, sh);
    g.fillStyle = PAPER;
    g.font = `38px ${FACE}`;
    g.textAlign = 'center';
    g.fillText('No. 1', x + 68, ty + 35);
    g.fillStyle = INK;
    g.font = `700 32px ${HEAD}`;
    g.textAlign = 'left';
    g.fillText(new Date().toLocaleDateString('en-GB', {month: 'long', year: 'numeric'}), x + 156, ty + 34);
    g.textAlign = 'right';
    g.fillText('spidy.amegh.me', x + w - 22, ty + 34);
  }

  /* barcode: the bars are the visitor's own name, with a spider sitting on them */
  const bw = 186,
    bh = 128,
    side = wall ? 52 : 26,
    bx = x + w - bw - side,
    by = y + h - bh - 26 - low;
  g.fillStyle = PAPER;
  g.fillRect(bx, by, bw, bh);
  g.strokeStyle = INK;
  g.lineWidth = 5;
  g.strokeRect(bx, by, bw, bh);
  let seed = 7;
  for (const ch of s.name + s.line) seed = (seed * 31 + ch.codePointAt(0)!) % 999983;
  g.fillStyle = INK;
  for (let px = bx + 14, i = 0; px < bx + bw - 16; i++) {
    const t = 2 + Math.floor(noise(seed + i) * 3) * 2;
    g.fillRect(px, by + 14, Math.min(t, bx + bw - 14 - px), bh - 48);
    px += t + 2 + Math.floor(noise(seed + i + 400) * 3) * 2;
  }
  g.font = `700 24px ${HEAD}`;
  g.textAlign = 'center';
  g.fillText(String(seed).padStart(6, '0').replace(/(...)/, '$1 '), bx + bw / 2, by + bh - 17);
  spider(g, bx + bw - 44, by + 46, 32, {mark: RED, edge: PAPER, turn: 0.3});

  /* his face in a corner box, and the line he says */
  let left = x + side;
  const cap = 128;
  if (face) {
    const fy = y + h - cap - 26 - low;
    g.fillStyle = HOT;
    g.fillRect(left, fy, cap, cap);
    g.save();
    g.beginPath();
    g.rect(left, fy, cap, cap);
    g.clip();
    dots(g, left, fy, cap, cap, 11, 'rgba(125,13,30,.55)', (_, v) => v);
    g.drawImage(face, left, fy, cap, cap);
    g.restore();
    g.strokeStyle = INK;
    g.lineWidth = 5;
    g.strokeRect(left, fy, cap, cap);
    left += cap;
  }
  if (s.line) {
    const most = bx - left - 34;
    let px = 50,
      rows: string[] = [];
    for (; px > 20; px -= 2) {
      g.font = `700 ${px}px ${HEAD}`;
      const len = (r: string) => g.measureText(r).width,
        words = s.line.split(/\s+/);
      /* one row, or the two most even ones */
      rows = [s.line];
      if (len(s.line) > most - 44)
        for (let i = 1, best = 1e9; i < words.length; i++) {
          const two = [words.slice(0, i).join(' '), words.slice(i).join(' ')],
            m = Math.max(...two.map(len));
          if (m < best) {
            best = m;
            rows = two;
          }
        }
      if (rows.every(r => len(r) <= most - 44)) break;
    }
    const wide = Math.max(...rows.map(r => g.measureText(r).width)) + 44,
      fy = y + h - cap - 26 - low;
    g.fillStyle = PAPER;
    g.fillRect(left, fy, wide, cap);
    g.strokeStyle = INK;
    g.lineWidth = 5;
    g.strokeRect(left, fy, wide, cap);
    g.fillStyle = INK;
    g.textAlign = 'left';
    rows.forEach((r, i) => g.fillText(r, left + 22, fy + cap / 2 + (i - (rows.length - 1) / 2) * px * 1.04 + 2));
  }

  stick(g, s, 'top');

  /* credits in the margin */
  if (wall) {
    g.fillStyle = PAPER;
    g.font = `700 32px ${HEAD}`;
    g.textAlign = 'center';
    g.fillText('spidy.amegh.me', s.w / 2, y + h - 176);
    return c;
  }
  const fy = s.h - FOOT / 2 + 4;
  g.fillStyle = INK;
  g.font = `700 32px ${HEAD}`;
  g.textAlign = 'left';
  g.fillText('Drawn by Amegh T S, full-stack developer', x + 2, fy);
  g.fillStyle = '#a01022';
  g.textAlign = 'right';
  g.fillText('hey@amegh.me', x + w - 2, fy);
  return c;
}
