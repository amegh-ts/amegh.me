import {expect, test} from 'vitest';
import {pageBox} from './fit';

test('a wide window opens two pages side by side', () => {
  expect(pageBox(1424, 780, false)).toEqual({pw: 538, ph: 780, spread: true, scroll: false});
});
test('a wide, short window scrolls its two pages instead of squeezing them', () => {
  expect(pageBox(1008, 470, false)).toEqual({pw: 442, ph: 640, spread: true, scroll: true});
});
test('a tall phone fits one page', () => {
  expect(pageBox(374, 710, false)).toEqual({pw: 374, ph: 710, spread: false, scroll: false});
});
test('a small phone gets a taller page that scrolls, at the full width', () => {
  expect(pageBox(304, 440, false)).toEqual({pw: 304, ph: 640, spread: false, scroll: true});
});
test('a phone on its side gets one wide page that scrolls', () => {
  expect(pageBox(680, 378, true)).toEqual({pw: 540, ph: 783, spread: false, scroll: true});
});
