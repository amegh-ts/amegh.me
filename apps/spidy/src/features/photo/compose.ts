/* lays out the front page on a sheet 1600 by 2000: masthead, headline, the picture, a second story and the gags */
import {PAPER_SIZE, PICTURE} from './sizes';
import {PAPERS, printPicture, type Look} from './picture';
import {dots, FACE, HEAD, noise, sheet, type G} from '@/features/cover-maker/print/sheet';
import {bugle} from '@/content/bugle';
import {paper as words, type Story} from '@/content/frontpage';

const BODY = 'Barlow, system-ui, -apple-system, "Segoe UI", sans-serif';
const {w: W, h: H} = PAPER_SIZE,
  M = 64,
  WIDE = W - M * 2;

export interface Edition {
  headline: string;
  kicker: string;
  caption: string;
  story: Story;
  price: string;
  date: string;
  /** number of the issue, printed under the barcode */ issue: number;
}

export const fonts = () =>
  Promise.race([
    Promise.allSettled(
      ['100px Bangers', `700 40px "Barlow Condensed"`, '400 30px Barlow', '600 30px Barlow'].map(f =>
        document.fonts.load(f),
      ),
    ),
    new Promise(done => setTimeout(done, 1500)),
  ]);

const css = ([r, g, b]: readonly number[], a = 1) => `rgba(${r},${g},${b},${a})`;

function text(
  g: G,
  words_: string,
  x: number,
  y: number,
  font: string,
  color: string,
  align: CanvasTextAlign = 'left',
) {
  g.font = font;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = 'alphabetic';
  g.fillText(words_, x, y);
}

function wrap(g: G, all: string, wide: number) {
  const rows: string[] = [];
  for (const word of all.split(/\s+/)) {
    const last = rows.at(-1);
    if (last !== undefined && g.measureText(`${last} ${word}`).width <= wide) rows[rows.length - 1] = `${last} ${word}`;
    else rows.push(word);
  }
  return rows;
}

/** the largest letters that set the headline in one or two even rows inside the box */
function fit(g: G, headline: string, face: (size: number) => string, wide: number, high: number) {
  const list = headline.toLocaleUpperCase().split(/\s+/);
  let best = {size: 0, long: Infinity, rows: [headline]};
  for (let cut = 0; cut < list.length; cut++) {
    const rows = cut ? [list.slice(0, cut).join(' '), list.slice(cut).join(' ')] : [list.join(' ')];
    g.font = face(100);
    const long = Math.max(...rows.map(r => g.measureText(r).width)),
      size = Math.min((wide / long) * 100, high / (rows.length * 0.93), 250);
    /* as large as can be, and of the cuts that allow it, the most even */
    if (size > best.size + 0.5 || (size > best.size - 0.5 && long < best.long)) best = {size, long, rows};
  }
  return best;
}

function rule(g: G, y: number, thick: number, color: string, x = M, wide = WIDE) {
  g.fillStyle = color;
  g.fillRect(x, y, wide, thick);
}

function barcode(g: G, x: number, y: number, wide: number, high: number, seed: number, color: string) {
  g.fillStyle = color;
  for (let at = 0, i = 0; at < wide - 8; i++) {
    const bar = 3 + Math.floor(noise(seed + i) * 3) * 3;
    g.fillRect(x + at, y, Math.min(bar, wide - at), high);
    at += bar + 3 + Math.floor(noise(seed + i + 400) * 2) * 3;
  }
}

let speckle: HTMLCanvasElement | null = null;
/** the tooth of cheap paper, the same on every copy */
function grain(g: G, look: Look) {
  if (!speckle) {
    speckle = sheet(400, 400);
    const p = speckle.getContext('2d')!,
      img = p.createImageData(400, 400);
    let seed = 7;
    for (let i = 0; i < img.data.length; i += 4) {
      seed = (seed * 48271) % 2147483647;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = seed & 1 ? 255 : 0;
      img.data[i + 3] = (seed >> 8) % 17;
    }
    p.putImageData(img, 0, 0);
  }
  g.fillStyle = g.createPattern(speckle, 'repeat')!;
  g.fillRect(0, 0, W, H);
  /* one fold across the middle, and edges that have seen the light */
  const fold = g.createLinearGradient(0, H / 2 - 26, 0, H / 2 + 26);
  fold.addColorStop(0, 'rgba(0,0,0,0)');
  fold.addColorStop(0.48, 'rgba(0,0,0,.08)');
  fold.addColorStop(0.52, 'rgba(255,255,255,.1)');
  fold.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = fold;
  g.fillRect(0, H / 2 - 26, W, 52);
  const age = g.createRadialGradient(W / 2, H / 2, W * 0.55, W / 2, H / 2, H * 0.68);
  age.addColorStop(0, 'rgba(120,80,30,0)');
  age.addColorStop(1, look === 'night' ? 'rgba(0,0,0,.45)' : 'rgba(120,80,30,.2)');
  g.fillStyle = age;
  g.fillRect(0, 0, W, H);
}

/** screening takes a moment, so each look of one photograph is printed once */
export function makePress(shot: ImageData, him: Uint8Array) {
  const printed = new Map<Look, HTMLCanvasElement>();
  const picture = (look: Look) => {
    let c = printed.get(look);
    if (!c) {
      c = sheet(shot.width, shot.height);
      c.getContext('2d')!.putImageData(printPicture(shot, him, look), 0, 0);
      printed.set(look, c);
    }
    return c;
  };
  return (out: HTMLCanvasElement, look: Look, e: Edition) => {
    if (out.width !== W) out.width = W;
    if (out.height !== H) out.height = H;
    const g = out.getContext('2d')!,
      tone = PAPERS[look],
      ink = css(tone.ink),
      red = css(tone.spot),
      paper = css(tone.paper),
      comic = look === 'comic';
    g.fillStyle = paper;
    g.fillRect(0, 0, W, H);

    /* top strip and masthead */
    const strip = `700 34px ${HEAD}`;
    text(g, bugle.edition, M, 74, strip, ink);
    text(g, e.date, W / 2, 74, strip, ink, 'center');
    text(g, `${words.city} · No. ${e.issue}`, W - M, 74, strip, ink, 'right');
    rule(g, 94, 9, ink);
    rule(g, 109, 3, ink);
    const title = bugle.title.toLocaleUpperCase();
    g.font = `100px ${FACE}`;
    const size = Math.min(236, ((WIDE - 20) / g.measureText(title).width) * 100);
    g.save();
    g.translate(W / 2, 296);
    if (comic) {
      text(g, title, 9, 9, `${size}px ${FACE}`, ink, 'center');
      g.strokeStyle = ink;
      g.lineWidth = 12;
      g.lineJoin = 'round';
      g.strokeText(title, 0, 0);
      text(g, title, 0, 0, `${size}px ${FACE}`, red, 'center');
    } else text(g, title, 0, 0, `${size}px ${FACE}`, ink, 'center');
    g.restore();
    rule(g, 326, 3, ink);
    rule(g, 335, 9, ink);

    /* the headline, with its little red flag */
    const face = comic ? (s: number) => `${s}px ${FACE}` : (s: number) => `700 ${s}px ${HEAD}`,
      top = 372,
      room = 300,
      head = fit(g, e.headline, face, WIDE - 12, room),
      lead = head.size * 0.93,
      first = top + (room - lead * head.rows.length) / 2 + head.size * 0.8;
    head.rows.forEach((row, i) => {
      const y = first + i * lead,
        font = face(head.size);
      if (comic) {
        text(g, row, W / 2 - 7, y, font, 'rgba(0,160,220,.75)', 'center');
        text(g, row, W / 2 + 7, y + 4, font, 'rgba(230,30,120,.75)', 'center');
      }
      text(g, row, W / 2, y, font, ink, 'center');
    });
    g.font = `700 34px ${HEAD}`;
    const kicker = e.kicker.toLocaleUpperCase(),
      flag = g.measureText(kicker).width + 44;
    g.save();
    g.translate(M + 6, 335);
    g.rotate(-0.035);
    g.fillStyle = red;
    g.fillRect(0, -6, flag, 52);
    text(g, kicker, flag / 2, 32, `700 34px ${HEAD}`, look === 'night' ? css(PAPERS.night.paper) : '#fff5e1', 'center');
    g.restore();

    /* the picture */
    const {x, y, w, h} = PICTURE;
    if (comic) {
      g.fillStyle = ink;
      g.fillRect(x + 12, y + 12, w, h);
    }
    g.drawImage(picture(look), x, y, w, h);
    g.strokeStyle = ink;
    g.lineWidth = comic ? 9 : 4;
    g.strokeRect(x, y, w, h);
    const under = y + h + 46;
    g.font = `600 31px ${BODY}`;
    const room_ = WIDE - g.measureText(words.credit).width - 60,
      wide = g.measureText(e.caption).width;
    text(g, e.caption, M, under, `600 ${Math.min(31, (31 * room_) / wide)}px ${BODY}`, ink);
    text(g, words.credit, W - M, under, `700 34px ${HEAD}`, red, 'right');
    rule(g, under + 24, 4, ink);

    /* second story */
    const foot = under + 28,
      column = 1010,
      left = M + column + 40,
      side = W - M - left;
    g.font = `700 62px ${HEAD}`;
    const big = Math.min(62, (62 * column) / g.measureText(e.story.title).width);
    text(g, e.story.title, M, foot + 66, `700 ${big}px ${HEAD}`, ink);
    let body = 33,
      rows: string[];
    do {
      g.font = `400 ${body}px ${BODY}`;
      rows = wrap(g, e.story.body, column);
    } while ((rows.length - 1) * body * 1.28 > 98 && --body > 22);
    rows.forEach((row, i) => text(g, row, M, foot + 114 + i * body * 1.28, `400 ${body}px ${BODY}`, ink));
    text(g, `More at ${words.site}`, M, H - 82, `700 40px ${HEAD}`, red);

    /* price and barcode */
    g.fillStyle = ink;
    g.fillRect(left - 22, foot + 22, 3, H - 82 - foot - 22);
    g.fillStyle = red;
    g.save();
    g.translate(left + side / 2, foot + 78);
    g.rotate(0.03);
    g.fillRect(-side / 2 + 4, -44, side - 8, 96);
    const light = look === 'night' ? css(PAPERS.night.paper) : '#fff5e1';
    text(g, 'PRICE', 0, -10, `700 28px ${HEAD}`, light, 'center');
    g.font = `40px ${FACE}`;
    const tag = e.price.toLocaleUpperCase(),
      tall = Math.min(46, (40 * (side - 44)) / g.measureText(tag).width);
    text(g, tag, 0, 36, `${tall}px ${FACE}`, light, 'center');
    g.restore();
    const code = foot + 156,
      high = H - 116 - code;
    /* a barcode is always dark on light, whatever the paper */
    if (look === 'night') {
      g.fillStyle = css(PAPERS.night.ink);
      g.fillRect(left, code - 12, side, high + 54);
    }
    const dark = look === 'night' ? css(PAPERS.night.paper) : ink;
    barcode(g, left + 14, code, side - 28, high, e.issue, dark);
    text(
      g,
      `8 901026 ${String(e.issue).padStart(5, '0')}`,
      left + side / 2,
      code + high + 32,
      `700 28px ${HEAD}`,
      dark,
      'center',
    );

    rule(g, H - 62, 3, ink);
    text(g, words.small, W / 2, H - 28, `400 23px ${BODY}`, ink, 'center');
    if (comic) {
      g.globalCompositeOperation = 'multiply';
      dots(g, 0, 0, W, 360, 14, 'rgba(216,31,48,.28)', (_, v) => 0.7 * (1 - v));
      g.globalCompositeOperation = 'source-over';
    }
    grain(g, look);
  };
}
