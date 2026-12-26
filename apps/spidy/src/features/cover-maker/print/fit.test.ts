import {describe, expect, it} from 'vitest';
import {breakWord, fitLine, titleRows} from './fit';

/* every letter as wide as half the size */
const measure = (t: string, px: number) => (t.length * px) / 2;

describe('title rows', () => {
  it('keeps a short name on one row', () => expect(titleRows('AMEGH')).toEqual(['AMEGH']));
  it('splits two words between them', () => expect(titleRows('AMEGH THE FIRST')).toEqual(['AMEGH', 'THE FIRST']));
  it('cuts one endless word in half', () =>
    expect(titleRows('W'.repeat(24))).toEqual(['W'.repeat(12), 'W'.repeat(12)]));
  it('never cuts a vowel sign from its letter', () => {
    const rows = titleRows('അമേഘ്'.repeat(6));
    expect(rows.join('')).toBe('അമേഘ്'.repeat(6));
    for (const row of rows) expect(row).not.toMatch(/^\p{M}/u);
  });
});

describe('caption', () => {
  it('stays large when it fits', () => expect(fitLine('HELLO', 576, measure)).toEqual({px: 50, rows: ['HELLO']}));
  it('takes a second row before it gets small', () => {
    const {px, rows} = fitLine('one two three four five six seven', 576, measure);
    expect(rows).toHaveLength(2);
    expect(px).toBeGreaterThanOrEqual(32);
  });
  it('wraps a word that is too long, at the floor and inside the width', () => {
    const {px, rows} = fitLine('W'.repeat(60), 576, measure);
    expect(px).toBe(30);
    expect(rows.join('')).toBe('W'.repeat(60));
    for (const row of rows) expect(measure(row, px)).toBeLessThanOrEqual(576);
  });
  it('cuts what three rows cannot hold', () => {
    const {rows} = fitLine('W'.repeat(400), 576, measure);
    expect(rows).toHaveLength(3);
    expect(rows[2].endsWith('…')).toBe(true);
  });
  it('breaks a word into pieces that fit', () =>
    expect(breakWord('abcdefg', t => t.length <= 3)).toEqual(['abc', 'def', 'g']));
});
