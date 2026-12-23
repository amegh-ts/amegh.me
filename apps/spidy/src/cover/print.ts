/* puts a cover together on paper: city, title, hero, page furniture. Everything is measured on a sheet 1080 wide */
import type {Place} from './looks';

export const INK = '#0d0b1a', RED = '#d81f30', DEEP = '#7d0d1e', PAPER = '#fff5e1', HOT = '#ff5c52';
const FACE = 'Bangers, Impact, "Arial Black", system-ui, sans-serif', HEAD = '"Barlow Condensed", "Arial Narrow", system-ui, sans-serif';
type G = CanvasRenderingContext2D;

export interface Sheet {
  w: number; h: number; name: string; line: string; place: Place; art: HTMLImageElement | null;
  /** index into PRINTS and TITLES */ print: number; title: number; rush?: 'speed' | 'burst';
}
/* page margin: left and top, and the wider strip under the picture */
const M = 30, FOOT = 86;
/** a wallpaper runs to the edges and leaves room for the clock */
const tall = (s: Sheet) => s.h > 1500;
const frame = (s: Sheet) => tall(s) ? [0, 0, s.w, s.h] as const : [M, M, s.w - M * 2, s.h - M - FOOT] as const;

const sheet = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const noise = (n: number) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

/* dots that grow along a direction: size(0 to 1 down the box) gives the share of a full dot */
function dots(g: G, x: number, y: number, w: number, h: number, step: number, color: string, size: (u: number, v: number) => number) {
  g.fillStyle = color; g.beginPath();
  for (let r = 0, py = y; py < y + h + step; py += step * .5, r++) for (let px = x + (r % 2) * step * .5; px < x + w + step; px += step) {
    const s = size((px - x) / w, (py - y) / h) * step * .5; if (s > .4) { g.moveTo(px + s, py); g.arc(px, py, s, 0, 7); }
  }
  g.fill();
}

/* ---- title ---- */
const lines = (name: string) => {
  const words = name.split(/\s+/); if (words.length < 2 || name.length < 9) return [name];
  let best = 1, gap = 99; for (let i = 1; i < words.length; i++) { const d = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length); if (d < gap) { gap = d; best = i; } }
  return [words.slice(0, best).join(' '), words.slice(best).join(' ')];
};
/* top and bottom edge of the lettering across its width, 0 to 1 of the box */
const SHAPE: ((u: number) => [number, number])[] = [
  u => { const c = 4 * u * (1 - u); return [.24 - .24 * c, 1 - .22 * c]; },
  u => [.42 - .42 * u, .96 - .1 * u + .1 * u * u],
  u => { const c = (2 * u - 1) ** 2; return [.0 + .06 * (1 - c), .70 + .30 * c]; },
];

/** the name as a thick block of letters, bent to a shape. `box` is how much room it has, `k` the sharpness */
function lettering(name: string, shape: number, W: number, H: number, k: number, fill: string, side: string) {
  const out = sheet(W * k, H * k), g = out.getContext('2d')!, rows = lines(name), F = 300, pad = 46, depth = 26;
  const pen = sheet(1, 1).getContext('2d')!; const bold = /[^\u0000-\u024f]/.test(name) ? '900 ' : ''; pen.font = `${bold}${F}px ${FACE}`;
  const size = rows.map(t => { const m = pen.measureText(t); /* a dash or a dot alone must not be blown up to letter height */ return {t, l: m.actualBoundingBoxLeft, a: Math.max(m.actualBoundingBoxAscent, F * .68), d: Math.max(m.actualBoundingBoxDescent, 0), w: m.actualBoundingBoxLeft + m.actualBoundingBoxRight}; });
  const share = rows.length === 1 ? [1] : [.5, .5];
  const flat = (paint: (p: G, t: string, x: number, y: number, v: {top: number; h: number; sx: number; sy: number}) => void) => {
    const c = sheet(W * k, H * k), p = c.getContext('2d')!; p.scale(k, k); p.lineJoin = 'round';
    let top = pad; const room = H - pad * 2 - depth - (rows.length - 1) * 18;
    size.forEach((m, i) => {
      const h = room * share[i], sy = h / (m.a + m.d), wide = Math.min(W - pad * 2 - depth, m.w * sy * 1.3), sx = wide / m.w;
      /* a short name stays letters, not wallpaper */
      p.save(); p.translate((W - depth - wide) / 2, top); p.scale(sx, sy); p.font = `${bold}${F}px ${FACE}`; paint(p, m.t, m.l, m.a, {top, h, sx, sy}); p.restore(); top += h + 18;
    });
    return c;
  };
  const bend = (src: HTMLCanvasElement) => {
    const c = sheet(W * k, H * k), p = c.getContext('2d')!, step = 2;
    for (let x = 0; x < c.width; x += step) { const [t, b] = SHAPE[shape]((x + 1) / c.width); p.drawImage(src, x, 0, step, src.height, x, t * c.height, step + .6, (b - t) * c.height); }
    return c;
  };
  const stroke = (px: number, color: string) => bend(flat((p, t, x, y, v) => { p.strokeStyle = p.fillStyle = color; p.lineWidth = px * 2 / Math.sqrt(v.sx * v.sy); p.strokeText(t, x, y); p.fillText(t, x, y); }));
  const ink = stroke(19, INK), block = stroke(12, side), rim = stroke(12, PAPER);
  for (let i = depth; i >= 0; i -= 1 / k) g.drawImage(ink, i * k * .55, i * k);
  for (let i = depth; i > 0; i -= 1 / k) g.drawImage(block, i * k * .55, i * k);
  g.drawImage(rim, 0, 0);
  /* face of the letters: lighter on top, print dots growing toward the foot, one hard shine */
  g.drawImage(bend((() => {
    const c = flat((p, t, x, y) => { p.fillStyle = fill; p.fillText(t, x, y); }), p = c.getContext('2d')!; p.setTransform(k, 0, 0, k, 0, 0); p.globalCompositeOperation = 'source-atop';
    let top = pad; const room = H - pad * 2 - depth - (rows.length - 1) * 18;
    share.forEach(s => { const h = room * s, a = p.createLinearGradient(0, top, 0, top + h); a.addColorStop(0, 'rgba(255,120,96,.75)'); a.addColorStop(.42, 'rgba(255,92,82,0)'); p.fillStyle = a; p.fillRect(0, top, W, h);
      dots(p, 0, top + h * .4, W, h * .62, 15, 'rgba(90,4,22,.62)', (_, v) => v * 1.05); top += h + 18; });
    return c;
  })()), 0, 0);
  return out;
}

/* ---- behind him ---- */
function backdrop(g: G, s: Sheet) {
  const [x, y, w, h] = frame(s);
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  if (s.art) {
    const k = w / s.art.width, ah = s.art.height * k; g.drawImage(s.art, x, y - Math.max(0, ah - h) * (tall(s) ? .5 : s.place.cut), w, ah);
  } else webbing(g, x, y, w, h);
  if (s.print === 1) { g.globalCompositeOperation = 'saturation'; g.fillStyle = '#808080'; g.fillRect(x, y, w, h); g.globalCompositeOperation = 'overlay'; g.fillStyle = 'rgba(128,128,128,1)'; g.globalCompositeOperation = 'soft-light'; g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x, y, w, h); }
  g.globalCompositeOperation = 'source-over';
  const cx = x + w * .5, cy = y + h * .6, shade = tall(s) ? 900 : 470;
  if (s.rush) {
    /* hard wedges toward him, kept clear of the middle */
    const n = s.rush === 'burst' ? 60 : 84, far = Math.hypot(w, h);
    for (let i = 0; i < n; i++) {
      const a = (i + noise(i) * .8) / n * Math.PI * 2, r = (s.rush === 'burst' ? .36 : .44) * w * (1 + noise(i + 50) * .7), t = (s.rush === 'burst' ? .013 : .006) * (.4 + noise(i + 90)), light = noise(i + 7) < .62;
      g.fillStyle = light ? 'rgba(255,245,225,.8)' : 'rgba(13,11,26,.72)'; g.beginPath(); g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.lineTo(cx + Math.cos(a - t) * far, cy + Math.sin(a - t) * far); g.lineTo(cx + Math.cos(a + t) * far, cy + Math.sin(a + t) * far); g.fill();
    }
  }
  /* shade above and below, as print dots */
  const top = g.createLinearGradient(0, y, 0, y + shade); top.addColorStop(0, 'rgba(13,11,26,.62)'); top.addColorStop(1, 'rgba(13,11,26,0)'); g.fillStyle = top; g.fillRect(x, y, w, shade);
  dots(g, x, y, w, shade - 50, 13, 'rgba(13,11,26,.5)', (_, v) => 1 - v);
  dots(g, x, y + h - 420, w, 420, 13, 'rgba(13,11,26,.62)', (_, v) => v * 1.1);
  g.restore();
}

/* no city, only a web on red */
function webbing(g: G, x: number, y: number, w: number, h: number) {
  const cx = x + w * .5, cy = y + h * .56, far = Math.hypot(w, h) * .62, n = 18, at = (i: number) => (i + (noise(i % n) - .5) * .42) / n * Math.PI * 2;
  const bg = g.createRadialGradient(cx, cy, 40, cx, cy, far); bg.addColorStop(0, '#ff6a57'); bg.addColorStop(.4, '#d81f30'); bg.addColorStop(1, '#4d0716'); g.fillStyle = bg; g.fillRect(x, y, w, h);
  for (let i = 0; i < n; i += 2) { g.fillStyle = 'rgba(77,7,22,.34)'; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(at(i)) * far * 1.4, cy + Math.sin(at(i)) * far * 1.4); g.lineTo(cx + Math.cos(at(i + 1)) * far * 1.4, cy + Math.sin(at(i + 1)) * far * 1.4); g.fill(); }
  dots(g, x, y, w, h, 17, 'rgba(60,4,18,.55)', (u, v) => Math.max(0, Math.hypot((u - .5) * w, (v - .56) * h) / far - .32) * 1.2);
  const draw = () => {
    g.beginPath(); for (let i = 0; i < n; i++) { g.moveTo(cx, cy); g.lineTo(cx + Math.cos(at(i)) * far * 1.4, cy + Math.sin(at(i)) * far * 1.4); }
    for (let r = 70, k = 0; r < far * 1.4; r *= 1.3, k++) for (let i = 0; i < n; i++) {
      const a = at(i), b = at(i + 1) + (i === n - 1 ? Math.PI * 2 : 0), m = (a + b) / 2, q = r * (.80 + noise(i * 7 + k) * .06);
      g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.quadraticCurveTo(cx + Math.cos(m) * q, cy + Math.sin(m) * q, cx + Math.cos(b) * r, cy + Math.sin(b) * r);
    }
    g.stroke();
  };
  g.lineCap = 'round'; g.save(); g.translate(5, 7); g.strokeStyle = 'rgba(40,2,12,.6)'; g.lineWidth = 7; draw(); g.restore(); g.strokeStyle = PAPER; g.lineWidth = 4; draw();
}

export const twoRows = (name: string) => lines(name).length > 1;
const box = (s: Sheet) => ({x: M + 12, y: tall(s) ? 440 : M + 62, w: s.w - M * 2 - 24, h: twoRows(s.name) ? 450 : 372});

/** paper, city and title: everything he stands in front of */
export function behind(s: Sheet, k: number) {
  const c = sheet(s.w * k, s.h * k), g = c.getContext('2d')!; g.scale(k, k);
  g.fillStyle = PAPER; g.fillRect(0, 0, s.w, s.h); backdrop(g, s); return c;
}
export function masthead(s: Sheet, k: number) {
  const b = box(s), noir = s.print === 2;
  if (!s.name) return {...b, art: null};
  return {...b, art: lettering(s.name.toLocaleUpperCase(), s.title, b.w, b.h, k, noir ? '#c81628' : RED, DEEP)};
}

/** the stickers on top: issue strip, his line, barcode, credits, frame */
export function front(s: Sheet, k: number, face: HTMLCanvasElement | null) {
  const c = sheet(s.w * k, s.h * k), g = c.getContext('2d')!; g.scale(k, k);
  const [x, y, w, h] = frame(s); g.lineJoin = 'round'; g.textBaseline = 'middle';
  const wall = tall(s), low = wall ? 236 : 0;

  if (!wall) {
  g.strokeStyle = INK; g.lineWidth = 9; g.strokeRect(x, y, w, h);
  /* issue strip along the top edge */
  const ty = y, sh = 56;
  g.fillStyle = PAPER; g.fillRect(x + 4, ty + 4, w - 8, sh); g.fillStyle = INK; g.fillRect(x + 4, ty + sh + 1, w - 8, 6);
  g.fillStyle = RED; g.fillRect(x + 4, ty + 4, 132, sh); g.fillStyle = PAPER; g.font = `38px ${FACE}`; g.textAlign = 'center'; g.fillText('No. 1', x + 68, ty + 35);
  g.fillStyle = INK; g.font = `700 32px ${HEAD}`; g.textAlign = 'left'; g.fillText(new Date().toLocaleDateString('en-GB', {month: 'long', year: 'numeric'}), x + 156, ty + 34);
  g.textAlign = 'right'; g.fillText('spidy.amegh.me', x + w - 22, ty + 34);
  }

  /* barcode: the bars are the visitor's own name, with a spider sitting on them */
  const bw = 186, bh = 128, side = wall ? 52 : 26, bx = x + w - bw - side, by = y + h - bh - 26 - low;
  g.fillStyle = PAPER; g.fillRect(bx, by, bw, bh); g.strokeStyle = INK; g.lineWidth = 5; g.strokeRect(bx, by, bw, bh);
  let seed = 7; for (const ch of s.name + s.line) seed = (seed * 31 + ch.codePointAt(0)!) % 999983; g.fillStyle = INK;
  for (let px = bx + 14, i = 0; px < bx + bw - 16; i++) { const t = 2 + Math.floor(noise(seed + i) * 3) * 2; g.fillRect(px, by + 14, Math.min(t, bx + bw - 14 - px), bh - 48); px += t + 2 + Math.floor(noise(seed + i + 400) * 3) * 2; }
  g.font = `700 24px ${HEAD}`; g.textAlign = 'center'; g.fillText(String(seed).padStart(6, '0').replace(/(...)/, '$1 '), bx + bw / 2, by + bh - 17);
  spider(g, bx + bw - 46, by + 44, 24);

  /* his face in a corner box, and the line he says */
  let left = x + side; const cap = 128;
  if (face) {
    const fy = y + h - cap - 26 - low; g.fillStyle = HOT; g.fillRect(left, fy, cap, cap); g.save(); g.beginPath(); g.rect(left, fy, cap, cap); g.clip(); dots(g, left, fy, cap, cap, 11, 'rgba(125,13,30,.55)', (_, v) => v); g.drawImage(face, left, fy, cap, cap); g.restore(); g.strokeStyle = INK; g.lineWidth = 5; g.strokeRect(left, fy, cap, cap); left += cap;
  }
  if (s.line) {
    const most = bx - left - 34; let px = 50, rows: string[] = [];
    for (; px > 20; px -= 2) {
      g.font = `700 ${px}px ${HEAD}`; const len = (r: string) => g.measureText(r).width, words = s.line.split(/\s+/);
      /* one row, or the two most even ones */
      rows = [s.line]; if (len(s.line) > most - 44) for (let i = 1, best = 1e9; i < words.length; i++) { const two = [words.slice(0, i).join(' '), words.slice(i).join(' ')], m = Math.max(...two.map(len)); if (m < best) { best = m; rows = two; } }
      if (rows.every(r => len(r) <= most - 44)) break;
    }
    const wide = Math.max(...rows.map(r => g.measureText(r).width)) + 44, fy = y + h - cap - 26 - low;
    g.fillStyle = PAPER; g.fillRect(left, fy, wide, cap); g.strokeStyle = INK; g.lineWidth = 5; g.strokeRect(left, fy, wide, cap);
    g.fillStyle = INK; g.textAlign = 'left'; rows.forEach((r, i) => g.fillText(r, left + 22, fy + cap / 2 + (i - (rows.length - 1) / 2) * px * 1.04 + 2));
  }

  /* credits in the margin */
  if (wall) { g.fillStyle = PAPER; g.font = `700 32px ${HEAD}`; g.textAlign = 'center'; g.fillText('spidy.amegh.me', s.w / 2, y + h - 176); return c; }
  const fy = s.h - FOOT / 2 + 4; g.fillStyle = INK; g.font = `700 32px ${HEAD}`; g.textAlign = 'left'; g.fillText('Drawn by Amegh T S, full-stack developer', x + 2, fy); g.fillStyle = '#a01022'; g.textAlign = 'right'; g.fillText('hey@amegh.me', x + w - 2, fy);
  return c;
}
function spider(g: G, x: number, y: number, r: number) {
  g.save(); g.translate(x, y); g.scale(r, r); g.lineCap = g.lineJoin = 'round';
  const legs = () => { g.beginPath(); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const a = -.5 + i * .34; g.moveTo(s * .2, a * .5); g.lineTo(s * .75, a * 1.2 - .25); g.lineTo(s * 1.1, a * 1.9 + .12); } g.stroke(); };
  g.strokeStyle = PAPER; g.lineWidth = .52; legs(); g.beginPath(); g.ellipse(0, .22, .5, .66, 0, 0, 7); g.arc(0, -.45, .46, 0, 7); g.fillStyle = PAPER; g.fill();
  g.strokeStyle = INK; g.lineWidth = .15; legs(); g.fillStyle = RED; g.beginPath(); g.ellipse(0, .25, .34, .5, 0, 0, 7); g.fill(); g.beginPath(); g.arc(0, -.42, .28, 0, 7); g.fill(); g.restore();
}

export interface Layers {back: HTMLCanvasElement; title: ReturnType<typeof masthead>; front: HTMLCanvasElement}

/** One finished cover. `hero` is as wide as the sheet, clear where he is not. `ahead` prints the title over him */
export function press(out: HTMLCanvasElement, s: Sheet, l: Layers, hero: HTMLCanvasElement | HTMLImageElement | null, k: number, ahead = false) {
  const W = Math.round(s.w * k), H = Math.round(s.h * k); if (out.width !== W || out.height !== H) { out.width = W; out.height = H; }
  const g = out.getContext('2d')!, [x, y, w, h] = frame(s), t = l.title;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.drawImage(l.back, 0, 0);
  g.setTransform(k, 0, 0, k, 0, 0); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  const letters = () => { if (t.art) g.drawImage(t.art, t.x, t.y, t.w, t.h); }; if (!ahead) letters();
  if (hero) {
    const hh = s.w * hero.height / hero.width, hy = (s.h - hh) * .7, he = () => g.drawImage(hero, 0, hy, s.w, hh);
    /* he stands off the title like a cut-out: a flat shadow on the letters only */
    if (!ahead && t.art) { g.save(); g.beginPath(); g.rect(t.x, t.y, t.w, t.h * .92); g.clip(); g.shadowColor = 'rgba(13,11,26,.5)'; g.shadowOffsetX = 13 * k; g.shadowOffsetY = 15 * k; he(); g.restore(); }
    he(); if (ahead) letters();
  }
  const wash = (how: GlobalCompositeOperation, color: string) => { g.globalCompositeOperation = how; g.fillStyle = color; g.fillRect(x, y, w, h); };
  if (s.print === 2) { wash('saturation', '#808080'); wash('soft-light', 'rgba(255,255,255,.25)'); wash('overlay', '#e01c30'); wash('multiply', PAPER); }
  if (s.print === 3) {
    wash('saturation', 'rgba(128,128,128,.45)'); wash('screen', 'rgb(46,30,28)'); wash('multiply', '#f3dcae');
    g.globalCompositeOperation = 'source-over';
  }
  g.restore(); g.globalCompositeOperation = 'source-over'; g.drawImage(l.front, 0, 0, s.w, s.h);
  if (s.print === 3) worn(g, s);
}

/* a copy that has been read a lot: yellow sheet, soft folds, rubbed corners */
function worn(g: G, s: Sheet) {
  g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = '#f6e3bb'; g.fillRect(0, 0, s.w, s.h);
  const v = g.createRadialGradient(s.w / 2, s.h / 2, s.w * .5, s.w / 2, s.h / 2, s.h * .72); v.addColorStop(0, 'rgba(150,96,40,0)'); v.addColorStop(1, 'rgba(120,70,30,.5)'); g.fillStyle = v; g.fillRect(0, 0, s.w, s.h);
  g.globalCompositeOperation = 'source-over'; g.lineCap = 'round';
  /* the ink has come off along the folds */
  const fold = (x0: number, y0: number, x1: number, y1: number, n: number, seed: number) => {
    const L = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / L, ny = (x1 - x0) / L; g.strokeStyle = 'rgba(60,34,16,.2)'; g.lineWidth = 9; g.beginPath(); g.moveTo(x0 + nx * 5, y0 + ny * 5); g.lineTo(x1 + nx * 5, y1 + ny * 5); g.stroke();
    g.fillStyle = 'rgba(250,236,204,.6)'; for (let i = 0; i < n; i++) { const t = noise(i + seed), o = (noise(i + seed + 500) - .5) * 7, r = .6 + noise(i + seed + 900) ** 3 * 3.4; g.beginPath(); g.ellipse(x0 + (x1 - x0) * t + nx * o, y0 + (y1 - y0) * t + ny * o, r * 2.2, r * .8, Math.atan2(y1 - y0, x1 - x0) + noise(i) - .5, 0, 7); g.fill(); }
  };
  fold(0, s.h * .5, s.w, s.h * .503, 330, 1); fold(s.w * .5, 0, s.w * .497, s.h, 260, 2000); fold(s.w - 150, 0, s.w, 170, 160, 4000); fold(0, s.h - 120, 105, s.h, 120, 5000);
  g.fillStyle = 'rgba(250,236,204,.8)'; for (let i = 0; i < 420; i++) { const e = Math.floor(noise(i + 9000) * 4), t = noise(i + 9500), d = noise(i + 9900) ** 3 * 26, r = 1 + noise(i + 9700) * 3.4, px = e < 2 ? t * s.w : e === 2 ? d : s.w - d, py = e === 0 ? d : e === 1 ? s.h - d : t * s.h; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill(); }
  g.restore();
}
