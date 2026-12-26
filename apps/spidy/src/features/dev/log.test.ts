import {describe, expect, it, vi} from 'vitest';
import {makeLog, stamp} from './log';

describe('makeLog', () => {
  it('keeps only the newest entries, oldest first', () => {
    const log = makeLog(3);
    for (let i = 0; i < 5; i++) log.add(`e${i}`, i);
    expect(log.all().map(e => e.text)).toEqual(['e2', 'e3', 'e4']);
  });
  it('tells its listeners, and clears', () => {
    const log = makeLog(3),
      heard = vi.fn(),
      off = log.subscribe(heard);
    log.add('a');
    log.clear();
    expect(log.all()).toEqual([]);
    expect(heard).toHaveBeenCalledTimes(2);
    off();
    log.add('b');
    expect(heard).toHaveBeenCalledTimes(2);
  });
  it('stamps with milliseconds', () => {
    expect(stamp(new Date(2026, 0, 1, 4, 5, 6, 7).getTime())).toBe('04:05:06.007');
  });
});
