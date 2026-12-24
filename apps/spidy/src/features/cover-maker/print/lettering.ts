/* the title: thick letters bent to a shape */
import type {Tint} from '../looks';
import {INK, PAPER, FACE, sheet, dots, type G} from './sheet';
import {web} from './silk';

const lines = (name: string) => {
  const words = name.split(/\s+/);
  if (words.length < 2 || name.length < 9) return [name];
  let best = 1,
    gap = 99;
  for (let i = 1; i < words.length; i++) {
    const d = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length);
    if (d < gap) {
      gap = d;
      best = i;
    }
  }
  return [words.slice(0, best).join(' '), words.slice(best).join(' ')];
};
/* top and bottom edge of the lettering across its width, 0 to 1 of the box */
const SHAPE: ((u: number) => [number, number])[] = [
  u => {
    const c = 4 * u * (1 - u);
    return [0.24 - 0.24 * c, 1 - 0.22 * c];
  },
  u => [0.42 - 0.42 * u, 0.96 - 0.1 * u + 0.1 * u * u],
  u => {
    const c = (2 * u - 1) ** 2;
    return [0.0 + 0.06 * (1 - c), 0.7 + 0.3 * c];
  },
];

/** the name as a thick block of letters, bent to a shape. `box` is how much room it has, `k` the sharpness */
export function lettering(name: string, shape: number, W: number, H: number, k: number, tint: Tint, webbed: boolean) {
  const out = sheet(W * k, H * k),
    g = out.getContext('2d')!,
    rows = lines(name),
    F = 300,
    pad = 46,
    depth = 26;
  const pen = sheet(1, 1).getContext('2d')!;
  const bold = /[^\u0000-\u024f]/.test(name) ? '900 ' : '';
  pen.font = `${bold}${F}px ${FACE}`;
  const size = rows.map(t => {
    const m = pen.measureText(t);
    /* a dash or a dot alone must not be blown up to letter height */ return {
      t,
      l: m.actualBoundingBoxLeft,
      a: Math.max(m.actualBoundingBoxAscent, F * 0.68),
      d: Math.max(m.actualBoundingBoxDescent, 0),
      w: m.actualBoundingBoxLeft + m.actualBoundingBoxRight,
    };
  });
  const share = rows.length === 1 ? [1] : [0.5, 0.5];
  const flat = (
    paint: (p: G, t: string, x: number, y: number, v: {top: number; h: number; sx: number; sy: number}) => void,
  ) => {
    const c = sheet(W * k, H * k),
      p = c.getContext('2d')!;
    p.scale(k, k);
    p.lineJoin = 'round';
    let top = pad;
    const room = H - pad * 2 - depth - (rows.length - 1) * 18;
    size.forEach((m, i) => {
      const h = room * share[i],
        sy = h / (m.a + m.d),
        wide = Math.min(W - pad * 2 - depth, m.w * sy * 1.3),
        sx = wide / m.w;
      /* a short name stays letters, not wallpaper */
      p.save();
      p.translate((W - depth - wide) / 2, top);
      p.scale(sx, sy);
      p.font = `${bold}${F}px ${FACE}`;
      paint(p, m.t, m.l, m.a, {top, h, sx, sy});
      p.restore();
      top += h + 18;
    });
    return c;
  };
  const bend = (src: HTMLCanvasElement) => {
    const c = sheet(W * k, H * k),
      p = c.getContext('2d')!,
      step = 2;
    for (let x = 0; x < c.width; x += step) {
      const [t, b] = SHAPE[shape]((x + 1) / c.width);
      p.drawImage(src, x, 0, step, src.height, x, t * c.height, step + 0.6, (b - t) * c.height);
    }
    return c;
  };
  const stroke = (px: number, color: string) =>
    bend(
      flat((p, t, x, y, v) => {
        p.strokeStyle = p.fillStyle = color;
        p.lineWidth = (px * 2) / Math.sqrt(v.sx * v.sy);
        p.strokeText(t, x, y);
        p.fillText(t, x, y);
      }),
    );
  const ink = stroke(19, INK),
    block = stroke(12, tint.side),
    rim = stroke(12, PAPER);
  for (let i = depth; i >= 0; i -= 1 / k) g.drawImage(ink, i * k * 0.55, i * k);
  for (let i = depth; i > 0; i -= 1 / k) g.drawImage(block, i * k * 0.55, i * k);
  g.drawImage(rim, 0, 0);
  /* face of the letters: lighter on top, print dots growing toward the foot, one hard shine */
  g.drawImage(
    bend(
      (() => {
        const c = flat((p, t, x, y) => {
            p.fillStyle = tint.fill;
            p.fillText(t, x, y);
          }),
          p = c.getContext('2d')!;
        p.setTransform(k, 0, 0, k, 0, 0);
        p.globalCompositeOperation = 'source-atop';
        let top = pad;
        const room = H - pad * 2 - depth - (rows.length - 1) * 18;
        share.forEach(s => {
          const h = room * s,
            a = p.createLinearGradient(0, top, 0, top + h);
          a.addColorStop(0, tint.shine);
          a.addColorStop(0.42, tint.shine.replace(/[^,]+\)$/, '0)'));
          p.fillStyle = a;
          p.fillRect(0, top, W, h);
          dots(p, 0, top + h * 0.4, W, h * 0.62, 15, tint.dots, (_, v) => v * 1.05);
          top += h + 18;
        });
        /* threads across the letters, all from one corner, as on the oldest covers */
        if (webbed)
          web(
            p,
            W * 0.5,
            H * 1.32,
            Array.from({length: 19}, (_, i) => [Math.PI * (1.02 + (i / 18) * 0.96), W * 0.86] as [number, number]),
            [0.3, 0.38, 0.46, 0.54, 0.62, 0.7, 0.78, 0.86, 0.94],
            {width: 4, edge: 0, silk: tint.thread, sag: 0.93},
          );
        return c;
      })(),
    ),
    0,
    0,
  );
  return out;
}

export const twoRows = (name: string) => lines(name).length > 1;
