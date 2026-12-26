import {expect, test} from 'vitest';
import * as q from './quips';
import {oppam} from './oppam';
import {trace} from './trace';
import {travalet} from './travalet';
import {unitide} from './unitide';
import {powers} from './skills';
import {socials} from './contact';
import {STOP_IDS} from './types';

const groups: q.Quip[][] = [
  ...Object.values(q.arrivals),
  ...Object.values(q.nexts),
  ...Object.values(q.chips),
  ...Object.values(q.buttons),
  q.otherButton,
  q.idle,
  q.back,
  q.flips,
  q.manyWebs,
  q.tabBack,
  q.again,
  q.night,
  q.morning,
  q.phone,
  ...Object.values(q.pokes),
];
const all = groups.flat();

test('keeps every line short, and has plenty of them', () => {
  expect(all.length).toBeGreaterThanOrEqual(90);
  for (const {text} of all) {
    expect(text.split(/\s+/).length, text).toBeLessThanOrEqual(12);
    expect(text.length, text).toBeLessThanOrEqual(70);
    expect(text, text).not.toMatch(/\p{Extended_Pictographic}/u);
  }
});
test('never says the same thing in two places', () => {
  expect(new Set(all.map(x => x.text.toLowerCase())).size).toBe(all.length);
});
test('has enough to say at every stop, and about what comes next', () => {
  for (const id of STOP_IDS) expect(q.arrivals[id].length, id).toBeGreaterThanOrEqual(3);
  for (const id of STOP_IDS.slice(0, -1)) expect(q.nexts[id]?.length, id).toBeGreaterThan(0);
});
test('knows every chip, skill and social link', () => {
  for (const m of [oppam, trace, travalet, unitide]) {
    for (const chip of m.stack) expect(q.chips[`${m.id}:${chip}`] ?? q.chips[chip], chip).toBeDefined();
    for (const a of m.actions) expect(q.buttons[a.label], a.label).toBeDefined();
  }
  for (const [name] of powers) expect(q.chips[name], name).toBeDefined();
  for (const a of socials) expect(q.buttons[a.label], a.label).toBeDefined();
});
test('has something new to say about each thing that can be touched', () => {
  const things = ['chai', 'auto', 'pizza', 'pumpkin', 'lighthouse', 'news', 'lamps', 'tiffin'];
  expect(Object.keys(q.pokes).sort()).toEqual([...things].sort());
  for (const id of things) expect(q.pokes[id].length, id).toBeGreaterThanOrEqual(4);
});
