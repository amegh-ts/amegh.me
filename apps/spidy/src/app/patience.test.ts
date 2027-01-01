import {expect, it} from 'vitest';
import {verdict} from './patience';

it('waits while the city is on time', () => {
  expect(verdict(3000, null, 0)).toBe('wait');
  expect(verdict(5000, 3000, 0.4)).toBe('wait');
});
it('puts pictures up after 8 seconds and goes on fetching', () => {
  expect(verdict(8000, null, 0)).toBe('aside');
  expect(verdict(30_000, null, 0)).toBe('aside');
});
it('waits a little longer for a city that is nearly there, but not for ever', () => {
  expect(verdict(9000, 3000, 0.75)).toBe('wait');
  expect(verdict(13_000, 3000, 0.95)).toBe('aside');
});
it('gives up early on a device that will not make it', () => {
  expect(verdict(6000, 3000, 0.2)).toBe('stop');
  expect(verdict(6000, 3000, 0.1)).toBe('stop');
  /* one slow piece at the start says little */
  expect(verdict(5000, 3000, 0.11)).toBe('wait');
});
it('does not take one long piece for a slow device', () => {
  /* the compiling reports nothing for seconds */
  expect(verdict(7800, 2500, 0.3, 4400)).toBe('wait');
});
it('gives up on a city that has come to a stand', () => {
  expect(verdict(18_000, 3000, 0.05)).toBe('stop');
  expect(verdict(18_000, 3000, 0.95)).toBe('stop');
});
it('is more patient with one who asked for the city', () => {
  expect(verdict(6000, 3000, 0.2, 6000, true)).toBe('wait');
  expect(verdict(18_000, 3000, 0.5, 18_000, true)).toBe('aside');
  expect(verdict(64_000, 3000, 0.95, 64_000, true)).toBe('stop');
});
