import {describe, expect, it} from 'vitest';
import {statusItems, type Seen} from './strip';

const seen: Seen = {
  words: '',
  stop: 'cover',
  hour: 9,
  weather: 'clear',
  season: 'winter',
  festivals: ['christmas'],
  graphics: {mode: 'auto', level: 0, extras: false, held: null},
  frameMs: 1000 / 60,
  paused: false,
  speed: 1,
  overlays: 0,
};
const item = (s: Partial<Seen>, id: string) => statusItems({...seen, ...s}).find(i => i.id === id);

describe('statusItems', () => {
  it('marks nothing on the live site', () => {
    expect(statusItems(seen).some(i => i.forced)).toBe(false);
    expect(item({}, 'hour')?.value).toBe('9:00');
    expect(item({}, 'frame')?.value).toBe('16.7 ms');
    expect(item({}, 'clock')).toBeUndefined();
  });
  it('marks what is forced', () => {
    const words = '?weather=rain&hour=22&festival=onam';
    expect(item({words}, 'hour')).toMatchObject({value: '22:00', forced: true});
    expect(item({words}, 'weather')).toMatchObject({value: 'rain', forced: true});
    expect(item({words}, 'festival')?.forced).toBe(true);
    expect(item({words}, 'season')?.forced).toBe(false);
  });
  it('shows noon for a forced sky with no hour', () => {
    expect(item({words: '?weather=rain'}, 'hour')).toMatchObject({value: '12:00', forced: false});
  });
  it('tells a held level and the extras', () => {
    const graphics = {mode: 'auto', level: 0, extras: true, held: 'cine' as const};
    expect(item({graphics}, 'graphics')).toMatchObject({value: 'held L0 + cine', forced: true});
  });
  it('adds the clock, motion and overlays only when changed', () => {
    expect(item({paused: true}, 'clock')?.value).toBe('paused');
    expect(item({speed: 0.25}, 'clock')?.value).toBe('0.25x');
    expect(item({words: '?calm=1'}, 'calm')?.value).toBe('on');
    expect(item({overlays: 2}, 'overlays')?.value).toBe('2');
  });
});
