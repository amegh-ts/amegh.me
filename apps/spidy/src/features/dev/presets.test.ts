import {describe, expect, it} from 'vitest';
import {matches} from './find';
import {nextFestival, presets} from './presets';

describe('presets', () => {
  it('takes the festival on today, over New Year too', () => {
    expect(nextFestival({date: '2026-12-26', hour: 10})).toBe('christmas');
    expect(nextFestival({date: '2027-01-03', hour: 10})).toBe('christmas');
  });
  it('else takes the next to begin', () => {
    expect(nextFestival({date: '2026-07-01', hour: 10})).toBe('independence');
    expect(nextFestival({date: '2027-02-01', hour: 10})).toBe('eid');
  });
  it('gives every one a sky and an hour, and only the festival one a festival', () => {
    const list = presets({date: '2026-12-26', hour: 10});
    expect(list.every(p => p.words.weather && p.words.hour)).toBe(true);
    expect(list.filter(p => p.words.festival).map(p => p.id)).toEqual(['festival-night']);
    expect(new Set(list.map(p => p.id)).size).toBe(list.length);
  });
});

describe('the filter', () => {
  it('wants every word, in the name of the control or its row', () => {
    expect(matches('', 'anything')).toBe(true);
    expect(matches('RAIN', 'Weather', 'rain')).toBe(true);
    expect(matches('weather ra', 'Weather', 'rain')).toBe(true);
    expect(matches('season rain', 'Weather', 'rain')).toBe(false);
  });
});
