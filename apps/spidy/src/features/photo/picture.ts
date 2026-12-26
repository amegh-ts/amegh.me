/* turns the caught frame into a printed news picture: screened, on the paper of the chosen look */

export type Look = 'news' | 'comic' | 'night';
type RGB = readonly [number, number, number];

const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const luma = (d: Uint8ClampedArray, i: number) => (d[i] * 0.3 + d[i + 1] * 0.56 + d[i + 2] * 0.14) / 255;

/** softens a grey picture, so that each pixel can be compared with its surroundings */
function soften(src: Float32Array, w: number, h: number, r: number) {
  const run = (from: Float32Array, len: number, rows: number, step: number, stride: number) => {
    const to = new Float32Array(from.length);
    for (let y = 0; y < rows; y++) {
      const at = (x: number) => from[y * stride + Math.max(0, Math.min(len - 1, x)) * step];
      let sum = 0;
      for (let x = -r; x <= r; x++) sum += at(x);
      for (let x = 0; x < len; x++) {
        to[y * stride + x * step] = sum / (2 * r + 1);
        sum += at(x + r + 1) - at(x - r);
      }
    }
    return to;
  };
  return run(run(src, w, h, 1, w), h, w, w, 1);
}

/** grey values stretched from black to white and lifted: a night scene must still read on paper */
function tones(src: ImageData, middle: number) {
  const {data, width: w, height: h} = src,
    grey = new Float32Array(w * h),
    count = new Uint32Array(256);
  for (let p = 0; p < grey.length; p++) {
    grey[p] = luma(data, p * 4);
    count[Math.round(grey[p] * 255)]++;
  }
  const at = (share: number) => {
    let seen = 0,
      v = 0;
    while (v < 255 && (seen += count[v]) < share * grey.length) v++;
    return v / 255;
  };
  const low = at(0.01),
    span = Math.max(0.25, at(0.99) - low),
    mean = clamp((at(0.5) - low) / span),
    bend = Math.max(0.5, Math.min(1.25, Math.log(middle) / Math.log(Math.max(0.05, Math.min(0.95, mean))))),
    near = soften(grey, w, h, 14),
    out = new Float32Array(grey.length);
  for (let p = 0; p < grey.length; p++) {
    const level = clamp((grey[p] - low) / span) ** bend;
    out[p] = clamp(level + (grey[p] - near[p]) * 0.9);
  }
  return out;
}

/** how much of a pixel the spot colour takes: the red of his suit, and whatever is as red as that */
const redness = (r: number, g: number, b: number) =>
  clamp((r - Math.max(g * 1.55, b * 1.3) - 14) / 34) * clamp((r - 60) / 30);

/** a screen of round dots at an angle: how much ink lands on this pixel for a wanted darkness */
function screen(cell: number, angle: number) {
  const c = (Math.cos(angle) * Math.PI * 2) / cell,
    s = (Math.sin(angle) * Math.PI * 2) / cell,
    edge = cell / 3.2;
  return (x: number, y: number, dark: number) =>
    clamp((dark - 0.5 + (Math.cos(x * c + y * s) + Math.cos(y * c - x * s)) / 4) * edge + 0.5);
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k;

export const PAPERS: Record<Look, {paper: RGB; ink: RGB; spot: RGB}> = {
  news: {paper: [238, 231, 214], ink: [24, 20, 27], spot: [190, 24, 40]},
  comic: {paper: [255, 249, 234], ink: [16, 12, 30], spot: [216, 31, 48]},
  night: {paper: [23, 21, 33], ink: [240, 229, 203], spot: [255, 74, 76]},
};

export function printPicture(src: ImageData, him: Uint8Array, look: Look) {
  const {width: w, height: h, data} = src,
    out = new ImageData(w, h),
    to = out.data,
    {paper, ink, spot} = PAPERS[look];
  if (look === 'comic') {
    const dots = [screen(7, 0.26), screen(7, 1.31), screen(7, 0)],
      /* one plate landed a hair to the side */
      slip = [-1, 0, 0],
      lift = tones(src, 0.68);
    for (let y = 0, p = 0; y < h; y++)
      for (let x = 0; x < w; x++, p++) {
        const i = p * 4,
          light = luma(data, i),
          gain = Math.min(2.2, (lift[p] + 0.05) / (light + 0.05));
        for (let c = 0; c < 3; c++) {
          const from = (y * w + Math.max(0, Math.min(w - 1, x + slip[c]))) * 4,
            grey = luma(data, from),
            /* the colours of the scene, a touch richer, with the shadows opened up */
            raw = clamp((grey + (data[from + c] / 255 - grey) * 1.1) * (0.2 + 0.8 * gain)),
            open = 0.05 + 0.95 * raw ** 0.86,
            flat = mix(open, Math.round(open * 6) / 6, 0.2),
            dotted = 1 - dots[c](x, y, 1 - flat);
          to[i + c] = mix(flat, dotted, 0.17) * paper[c] * 0.97 + ink[c] * 0.03;
        }
        to[i + 3] = 255;
      }
    return out;
  }
  const night = look === 'night',
    grey = tones(src, night ? 0.33 : 0.6),
    black = screen(9, Math.PI / 4),
    red = screen(8, 0.26);
  for (let y = 0, p = 0; y < h; y++)
    for (let x = 0; x < w; x++, p++) {
      const i = p * 4,
        /* the spot colour belongs to him alone */
        r = him[p] ? redness(data[i], data[i + 1], data[i + 2]) : 0,
        /* on white paper the ink is the shadow, on black paper it is the light */
        want = night ? grey[p] ** 1.15 : 1 - grey[p],
        cover = mix(want, black(x, y, want), 0.55),
        hot = r ? clamp(night ? 0.3 + grey[p] * 0.9 : 1.08 - grey[p] * 0.55) : 0,
        hotCover = r ? mix(hot, red(x, y, hot), 0.4) : 0;
      for (let c = 0; c < 3; c++) {
        const plain = mix(paper[c], ink[c], cover),
          spotted = mix(paper[c], spot[c], hotCover),
          /* the darkest parts of the suit still carry black, so its lines stay */
          lined = night ? spotted : mix(spotted, ink[c], clamp((0.2 - grey[p]) * 4));
        to[i + c] = mix(plain, lined, r);
      }
      to[i + 3] = 255;
    }
  return out;
}
