import {expect, test} from 'vitest';
import {headlines, photoCaptions, stories, type Scoop} from './frontpage';
import {STOP_IDS} from './types';

const places: Scoop[] = [...STOP_IDS, 'flight'];

test('every stop and the air between them have at least six headlines', () => {
  expect(Object.keys(headlines).sort()).toEqual([...places].sort());
  for (const at of places) {
    expect(headlines[at].length, at).toBeGreaterThanOrEqual(6);
    expect(photoCaptions[at].length, at).toBeGreaterThan(0);
    expect(stories[at].body, at).not.toContain('undefined');
  }
});

test('a headline is short enough to shout: seven words at most, none used twice', () => {
  const all = places.flatMap(at => headlines[at]);
  for (const text of all) expect(text.trim().split(/\s+/).length, text).toBeLessThanOrEqual(7);
  expect(new Set(all).size).toBe(all.length);
});
