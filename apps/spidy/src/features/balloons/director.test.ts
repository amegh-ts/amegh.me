import {expect, test} from 'vitest';
import {arrivals, chips} from '@/content/quips';
import {ARRIVE, makeDirector, type Line, type Setting} from './director';

const setting = (o: Partial<Setting> = {}): Setting => ({
  phone: false,
  hour: 14,
  returning: false,
  heard: [],
  random: () => 0.3,
  ...o,
});
/** runs the director at one stop and collects what it says, with the second it started */
function listen(d: ReturnType<typeof makeDirector>, from: number, to: number, at: number | null = 1) {
  const heard: [number, Line][] = [];
  for (let t = from; t < to; t += 0.1) {
    const line = d.step(t, at);
    if (line && heard.at(-1)?.[1].id !== line.id) heard.push([t, line]);
  }
  return heard;
}

test('greets a few seconds after arriving, then stays mostly quiet', () => {
  const said = listen(makeDirector(setting()), 0, 120);
  expect(said[0][0]).toBeCloseTo(ARRIVE, 0);
  expect(arrivals.oppam).toContainEqual(expect.objectContaining({text: said[0][1].text}));
  for (let i = 2; i < said.length; i++) expect(said[i][0] - said[i - 1][0]).toBeGreaterThanOrEqual(20);
  expect(said.length).toBeLessThanOrEqual(6);
  expect(new Set(said.map(s => s[1].text)).size).toBe(said.length);
});
test('says nothing in the air or behind a window', () => {
  const d = makeDirector(setting());
  listen(d, 0, 3);
  expect(d.step(3.1, null)).toBeNull();
  expect(listen(d, 3.2, 60, null)).toEqual([]);
});
test('answers a hover once, and not again right after', () => {
  const d = makeDirector(setting());
  listen(d, 0, 10);
  d.point(10, chips.Playwright);
  expect(listen(d, 10, 16).map(s => s[1].text)).toEqual([chips.Playwright[0].text]);
  d.point(16, chips.AWS);
  expect(listen(d, 16, 19)).toEqual([]);
});
test('comments on many webs, and greets somebody who came on another day', () => {
  const d = makeDirector(setting({returning: true}));
  const [first] = listen(d, 0, 8);
  expect(arrivals.oppam.map(q => q.text)).not.toContain(first[1].text);
  for (let i = 0; i < 5; i++) d.web(8 + i * 0.2);
  expect(listen(d, 9, 12)).toHaveLength(1);
});
test('does not repeat itself when he comes back to a stop', () => {
  const d = makeDirector(setting()),
    a = listen(d, 0, 6, 1);
  listen(d, 40, 46, 2);
  const b = listen(d, 80, 86, 1);
  expect(b[0][1].text).not.toBe(a[0][1].text);
});
test('takes the line down when he flips, and has one for the flip after', () => {
  const d = makeDirector(setting());
  const [first] = listen(d, 0, 3);
  d.flip(3);
  expect(d.step(3.1, 1)).toBeNull();
  const [after] = listen(d, 3.2, 8);
  expect(after[1].id).not.toBe(first[1].id);
  expect(after[0]).toBeGreaterThanOrEqual(4.3);
});
test('is silent while a scene plays by itself, and greets once it is over', () => {
  const d = makeDirector(setting());
  for (let t = 0; t < 12; t += 0.1) expect(d.step(t, 2, t > 1)).toBeNull();
  d.poke(12, 'bird');
  expect(d.step(12.1, 2, true)).toBeNull();
  const after = listen(d, 12.2, 14, 2);
  expect(arrivals.trace).toContainEqual(expect.objectContaining({text: after[0][1].text}));
});
test('takes down what is up when a scene starts', () => {
  const d = makeDirector(setting());
  expect(listen(d, 0, 3)).toHaveLength(1);
  expect(d.step(3.1, 1, true)).toBeNull();
});
