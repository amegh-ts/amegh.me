/* the villain on paper: looming behind the hero, across a torn page, as a ghost in the sky, or in a panel */
import {dots, frame, INK, noise, PAPER, sheet, type G, type Sheet} from './sheet';

const TAU = Math.PI * 2;
/** two digits of opacity behind a colour like #ff9a2e */
const see = (color: string, share: number) =>
  color +
  Math.round(share * 255)
    .toString(16)
    .padStart(2, '0');

function halo(g: G, s: Sheet, u: number, v: number, strong: number) {
  const [x, y, w, h] = frame(s),
    light = s.glow || '#ffffff',
    cx = u * s.w,
    cy = v * s.h;
  const a = g.createRadialGradient(cx, cy, 30, cx, cy, w * 0.72);
  a.addColorStop(0, see(light, 0.92 * strong));
  a.addColorStop(0.45, see(light, 0.55 * strong));
  a.addColorStop(1, see(light, 0));
  g.fillStyle = a;
  g.fillRect(x, y, w, h);
  dots(g, x, y, w, h, 20, see(light, 0.5 * strong), (p, q) => {
    const d = Math.hypot(x + p * w - cx, y + q * h - cy) / w;
    return Math.max(0, 0.9 - Math.abs(d - 0.38) * 2.6);
  });
}

/** a copy of his picture, changed only where he is */
function copy(picture: HTMLCanvasElement, change: (g: G, w: number, h: number) => void) {
  const c = sheet(picture.width, picture.height),
    g = c.getContext('2d')!;
  g.drawImage(picture, 0, 0);
  change(g, c.width, c.height);
  return c;
}
/** darkness from the chest down, so that the hero stands out in front of him */
const sunk = (picture: HTMLCanvasElement, from: number, to: number, deep: number) =>
  copy(picture, (g, w, h) => {
    g.globalCompositeOperation = 'source-atop';
    const fade = g.createLinearGradient(0, h * from, 0, h * to);
    fade.addColorStop(0, 'rgba(18,10,30,0)');
    fade.addColorStop(1, `rgba(18,10,30,${deep})`);
    g.fillStyle = fade;
    g.fillRect(0, 0, w, h);
  });
/** one colour only, thinning out toward the foot */
const ghost = (picture: HTMLCanvasElement, light: string, from: number, to: number) =>
  copy(picture, (g, w, h) => {
    g.globalCompositeOperation = 'source-atop';
    g.globalAlpha = 0.72;
    g.fillStyle = light;
    g.globalCompositeOperation = 'color';
    g.fillRect(0, 0, w, h);
    g.globalAlpha = 1;
    /* the colour also fell beside him: cut it off again */
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(picture, 0, 0);
    const fade = g.createLinearGradient(0, h * from, 0, h * to);
    fade.addColorStop(0, 'rgba(0,0,0,.95)');
    fade.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = fade;
    g.fillRect(0, 0, w, h);
  });

/** the torn edge between two halves, from top to bottom */
function tear(s: Sheet): [number, number][] {
  const [x, y, w, h] = frame(s),
    side = s.plan.side,
    out: [number, number][] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14,
      u = 0.61 - 0.2 * t + (i % 2 ? 0.028 : -0.028) * (0.6 + noise(i + 5));
    out.push([x + (side > 0 ? u : 1 - u) * w, y + t * h]);
  }
  return out;
}

export function villain(g: G, s: Sheet) {
  const {foe, meet, side} = s.plan;
  if (!foe || !s.rival || meet === 'panels') return;
  const [x, y, w, h] = frame(s),
    [u, v] = foe.face,
    /* a head's height, as a share of the sheet */ step = (foe.head * s.w) / s.h;
  if (meet === 'sky') {
    g.fillStyle = 'rgba(13,11,26,.22)';
    g.fillRect(x, y, w, h);
    halo(g, s, u, v, 0.7);
    g.drawImage(ghost(s.rival, s.glow || '#ffffff', v + step * 0.7, v + step * 2.6), 0, 0, s.w, s.h);
    return;
  }
  if (meet === 'split') {
    const edge = tear(s),
      far = side > 0 ? x + w : x;
    g.save();
    g.beginPath();
    g.moveTo(far, y);
    for (const p of edge) g.lineTo(...p);
    g.lineTo(far, y + h);
    g.clip();
    g.fillStyle = '#160d26';
    g.fillRect(x, y, w, h);
    halo(g, s, u, v, 1);
    g.fillStyle = 'rgba(13,11,26,.3)';
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * TAU,
        b = a + 0.06 + noise(i) * 0.12;
      g.beginPath();
      g.moveTo(u * s.w, v * s.h);
      g.lineTo(u * s.w + Math.cos(a) * s.h, v * s.h + Math.sin(a) * s.h);
      g.lineTo(u * s.w + Math.cos(b) * s.h, v * s.h + Math.sin(b) * s.h);
      g.fill();
    }
    g.drawImage(sunk(s.rival, v + step * 2, 1, 0.8), 0, 0, s.w, s.h);
    g.restore();
    g.lineJoin = 'miter';
    for (const [color, wide] of [
      [INK, 34],
      [PAPER, 18],
    ] as const) {
      g.strokeStyle = color;
      g.lineWidth = wide;
      g.beginPath();
      for (const p of edge) g.lineTo(...p);
      g.stroke();
    }
    return;
  }
  g.fillStyle = 'rgba(13,11,26,.38)';
  g.fillRect(x, y, w, h);
  halo(g, s, u, v + step, 1);
  g.drawImage(
    meet === 'loom' ? sunk(s.rival, v + step * 1.2, v + step * 4.2, 0.8) : sunk(s.rival, v + step * 2.4, 0.98, 0.7),
    0,
    0,
    s.w,
    s.h,
  );
}

/** the small pictures of the panels, in the order of `plan.insets` */
export function insets(g: G, s: Sheet) {
  s.plan.insets.forEach(([l, t, r, b], i) => {
    const picture = s.closeups[i],
      px = l * s.w,
      py = t * s.h,
      pw = (r - l) * s.w,
      ph = (b - t) * s.h,
      lean = 14 * s.plan.side,
      light = i ? '#ffd23f' : s.glow || '#ff5c52';
    if (!picture) return;
    const path = new Path2D();
    path.moveTo(px + lean, py);
    path.lineTo(px + pw, py + Math.abs(lean));
    path.lineTo(px + pw - lean, py + ph);
    path.lineTo(px, py + ph - Math.abs(lean));
    path.closePath();
    g.save();
    g.translate(9, 11);
    g.fillStyle = 'rgba(13,11,26,.45)';
    g.fill(path);
    g.restore();
    g.save();
    g.clip(path);
    g.fillStyle = i ? '#b3142a' : '#160d26';
    g.fillRect(px - 20, py, pw + 40, ph);
    const a = g.createRadialGradient(px + pw / 2, py + ph * 0.45, 10, px + pw / 2, py + ph * 0.45, pw * 0.8);
    a.addColorStop(0, light);
    a.addColorStop(1, see(light, 0.12));
    g.fillStyle = a;
    g.fillRect(px - 20, py, pw + 40, ph);
    dots(g, px - 20, py, pw + 40, ph, 14, 'rgba(13,11,26,.4)', (_, v) => v);
    const k = Math.max(pw / picture.width, ph / picture.height),
      iw = picture.width * k,
      ih = picture.height * k;
    g.drawImage(picture, px + (pw - iw) / 2, py + (ph - ih) / 2, iw, ih);
    g.restore();
    g.lineJoin = 'miter';
    g.strokeStyle = INK;
    g.lineWidth = 22;
    g.stroke(path);
    g.strokeStyle = PAPER;
    g.lineWidth = 11;
    g.stroke(path);
  });
}
