/* prints that went wrong on purpose: colours beside each other, or a picture that falls apart */
import {dots, noise, sheet, type G} from './sheet';

type Box = readonly [number, number, number, number];
let copy: HTMLCanvasElement | null = null,
  plate: HTMLCanvasElement | null = null;

/** the picture as three plates, red, green and blue, each printed a little beside the others */
function plates(out: HTMLCanvasElement, g: G, [x, y, w, h]: Box, k: number, apart: [number, number][]) {
  copy ||= sheet(1, 1);
  plate ||= sheet(1, 1);
  for (const c of [copy, plate])
    if (c.width !== out.width || c.height !== out.height) {
      c.width = out.width;
      c.height = out.height;
    }
  const from = copy.getContext('2d')!,
    p = plate.getContext('2d')!;
  from.globalCompositeOperation = 'copy';
  from.drawImage(out, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = '#000';
  g.fillRect(x, y, w, h);
  ['#f00', '#0f0', '#00f'].forEach((color, i) => {
    p.globalCompositeOperation = 'copy';
    p.drawImage(copy!, 0, 0);
    p.globalCompositeOperation = 'multiply';
    p.fillStyle = color;
    p.fillRect(0, 0, plate!.width, plate!.height);
    g.globalCompositeOperation = 'lighter';
    g.drawImage(plate!, apart[i][0], apart[i][1], out.width / k, out.height / k);
  });
  g.globalCompositeOperation = 'source-over';
  return copy;
}

export function misprint(out: HTMLCanvasElement, g: G, box: Box, k: number) {
  plates(out, g, box, k, [
    [-6, -2],
    [0, 0],
    [6, 3],
  ]);
  const [x, y, w, h] = box;
  g.globalCompositeOperation = 'soft-light';
  dots(g, x, y, w, h, 9, 'rgba(13,11,26,.55)', () => 0.62);
  g.globalCompositeOperation = 'source-over';
}

const COLORS = ['#22c7ff', '#ff2e88', '#ffd23f', '#18e0b0'];
export function glitch(out: HTMLCanvasElement, g: G, box: Box, k: number) {
  const from = plates(out, g, box, k, [
      [-8, 0],
      [0, 0],
      [8, 0],
    ]),
    [x, y, w, h] = box;
  /* strips that slid sideways, most of them away from his face */
  for (let i = 0; i < 12; i++) {
    const v = noise(i + 21),
      high = 8 + noise(i + 41) ** 2 * 40,
      top = y + v * h,
      slide = (noise(i + 61) - 0.5) * (v < 0.5 ? 24 : 90);
    g.drawImage(from, x * k, top * k, w * k, high * k, x + slide, top, w, high);
    if (i % 2) {
      g.globalCompositeOperation = 'screen';
      g.fillStyle = COLORS[i % 4] + '44';
      g.fillRect(x, top, w, high);
      g.globalCompositeOperation = 'source-over';
    }
  }
  /* blocks of colour that belong to another picture */
  for (let i = 0; i < 16; i++) {
    const left = noise(i + 5) < 0.5,
      bw = 30 + noise(i + 90) * 150,
      bh = 7 + noise(i + 110) * 30,
      bx = left ? x + noise(i + 130) * w * 0.2 - 20 : x + w - noise(i + 130) * w * 0.2 - bw + 20,
      by = y + noise(i + 150) * h;
    if (i % 3) {
      g.fillStyle = COLORS[i % 4];
      g.fillRect(bx, by, bw, bh);
    } else dots(g, bx, by, bw, bh * 3, 10, COLORS[i % 4], () => 0.8);
  }
}
