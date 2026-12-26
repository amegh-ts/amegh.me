import {expect, test} from 'vitest';
import {overlap, place, torso} from './place';

const window = {width: 1440, height: 900},
  card = {left: 80, top: 200, right: 560, bottom: 700};
const ask = {a: 100, b: 40, radius: 30, window, keep: [card], last: null};

test('stays off the face and the card, and inside the window', () => {
  for (const head of [
    [700, 300],
    [1420, 100],
    [620, 450],
    [1000, 20],
  ] as [number, number][]) {
    const at = place({...ask, head})!;
    const box = {left: at.x - 100, top: at.y - 40, right: at.x + 100, bottom: at.y + 40};
    expect(overlap(box, card), `${head}`).toBe(0);
    expect(overlap(box, {left: head[0] - 30, top: head[1] - 30, right: head[0] + 30, bottom: head[1] + 30})).toBe(0);
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(window.width);
  }
});
test('flips to the other side near an edge', () => {
  expect(place({...ask, head: [1400, 300]})!.x).toBeLessThan(1400);
  expect(place({...ask, keep: [], head: [30, 300]})!.x).toBeGreaterThan(30);
});
test('gives up when there is no room', () => {
  expect(place({...ask, keep: [{left: 0, top: 0, right: 1440, bottom: 900}], head: [700, 300]})).toBeNull();
});
test('stays off his body, and goes beside his head when there is no room above', () => {
  const head: [number, number] = [195, 140],
    top = {left: 0, top: 0, right: 390, bottom: 118};
  const at = place({a: 70, b: 45, radius: 28, head, window: {width: 390, height: 844}, keep: [top], last: null})!;
  const box = {left: at.x - 70, top: at.y - 45, right: at.x + 70, bottom: at.y + 45};
  expect(overlap(box, torso(head, 28))).toBe(0);
  expect(Math.abs(at.y - head[1])).toBeLessThan(60);
});
