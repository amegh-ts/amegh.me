/* how words are cut into rows so that no letter is squeezed or shrunk past reading. Nothing here draws */

const segmenter = new Intl.Segmenter();
/** letters as a reader counts them: a vowel sign or a joined emoji stays with its letter */
const letters = (text: string) => Array.from(segmenter.segment(text), s => s.segment);

/** wide letters count for more, thin ones for less */
const weight = (text: string) =>
  letters(text).reduce((sum, c) => sum + (/[MW@%]/i.test(c) ? 1.5 : /[Iil1.,'!|: ]/.test(c) ? 0.5 : 1), 0);
/** the heaviest row of a title that stays readable when it is squeezed to the width of the cover */
const TITLE_ROW = 16;

/** the rows of a title: one, or two between words, or through a word too long for one row */
export function titleRows(name: string): string[] {
  const words = name.split(/\s+/);
  let rows = [name];
  if (words.length > 1 && name.length >= 9) rows = evenest(words, t => t.length);
  if (rows.every(r => weight(r) <= TITLE_ROW)) return rows;
  const all = letters(name),
    half = Math.ceil(all.length / 2);
  return [all.slice(0, half).join('').trim(), all.slice(half).join('').trim()];
}

/** the two rows, broken between words, whose longer one is shortest */
function evenest(words: string[], long: (text: string) => number) {
  let rows = [words.join(' ')],
    best = Infinity;
  for (let i = 1; i < words.length; i++) {
    const two = [words.slice(0, i).join(' '), words.slice(i).join(' ')],
      most = Math.max(...two.map(long));
    if (most < best) {
      best = most;
      rows = two;
    }
  }
  return rows;
}

/** a word cut into pieces that `fits` */
export function breakWord(word: string, fits: (text: string) => boolean): string[] {
  const out = [''];
  for (const c of letters(word)) {
    const last = out.at(-1)!;
    if (last && !fits(last + c)) out.push(c);
    else out[out.length - 1] = last + c;
  }
  return out;
}

/** caption sizes on a sheet 1080 wide: the largest, the smallest for two rows, and the floor for three */
const BIG = 50,
  SMALL = 32,
  FLOOR = 30,
  ROWS = 3;

/** size and rows of a caption `width` wide: smaller first, then more rows, never below the floor */
export function fitLine(text: string, width: number, measure: (text: string, px: number) => number) {
  const words = text.split(/\s+/);
  for (let px = BIG; px >= SMALL; px -= 2) {
    const long = (t: string) => measure(t, px);
    if (long(text) <= width) return {px, rows: [text]};
    const two = evenest(words, long);
    if (two.length > 1 && two.every(r => long(r) <= width)) return {px, rows: two};
  }
  const fits = (t: string) => measure(t, FLOOR) <= width,
    rows: string[] = [];
  for (const word of words)
    breakWord(word, fits).forEach(piece => {
      const last = rows.at(-1);
      if (last !== undefined && fits(`${last} ${piece}`)) rows[rows.length - 1] = `${last} ${piece}`;
      else rows.push(piece);
    });
  if (rows.length > ROWS) {
    rows.length = ROWS;
    let end = letters(rows[ROWS - 1]);
    while (end.length > 1 && !fits(end.join('') + '…')) end = end.slice(0, -1);
    rows[ROWS - 1] = end.join('') + '…';
  }
  return {px: FLOOR, rows};
}
