import {describe, expect, it, vi} from 'vitest';
import {live} from '@/engine/core/shared';
import {drawnRatio, LEVEL, makeQuality, modest, type Mode} from './quality';

const make = (options: {mode?: Mode; weak?: boolean; patient?: boolean; known?: number} = {}) => {
  const changed = vi.fn();
  return {changed, q: makeQuality(1.5, changed, options)};
};
/** `seconds` of frames, each `ms` long, or taken in turn from a list */
function run(q: ReturnType<typeof makeQuality>, ms: number | number[], seconds: number, work = 0) {
  const list = [ms].flat();
  for (let t = 0, i = 0; t < seconds * 1000; t += list[i % list.length], i++) q.measure(list[i % list.length], work);
}

/** the level is named again whenever the sharpness is asked for */
const tierOf = (q: ReturnType<typeof makeQuality>) => (void q.ratio, live.tier);

describe('quality', () => {
  it('leaves a smooth machine alone', () => {
    const {q, changed} = make();
    run(q, 16.7, 60);
    expect(q.level).toBe(0);
    expect(changed).not.toHaveBeenCalled();
  });
  it('does not take a steady 30 a second for a weak machine', () => {
    const {q} = make();
    run(q, [33.3, 33.4, 33.2], 60, 5);
    expect(q.level).toBe(0);
  });
  it('does step down at 30 a second when drawing takes the whole time', () => {
    const {q} = make();
    run(q, 33.3, 6, 28);
    expect(q.level).toBeGreaterThan(0);
  });
  it('ignores the first seconds, and the moments after an interruption', () => {
    const {q} = make();
    run(q, 80, 2.9);
    expect(q.level).toBe(0);
    run(q, 16.7, 2);
    /* a tab shown again, a resize, a stop arrived at */
    q.pause(2000);
    run(q, 80, 2);
    expect(q.level).toBe(0);
  });
  it('leaves a single long frame out, however often', () => {
    const {q} = make();
    run(q, 16.7, 4);
    for (let i = 0; i < 30; i++) {
      q.measure(400);
      run(q, 16.7, 0.3);
    }
    expect(q.level).toBe(0);
    run(q, 120, 6);
    expect(q.level).toBeGreaterThan(0);
  });
  it('steps down after about two slow seconds on a phone, one level at a time, to the end of the ladder', () => {
    const {q} = make();
    run(q, 16.7, 3);
    run(q, 40, 1.2);
    expect(q.level).toBe(0);
    run(q, 40, 1.8);
    expect(q.level).toBe(LEVEL.soft);
    expect(q.ratio).toBeCloseTo(1.125);
    run(q, 40, 30);
    expect(q.level).toBe(LEVEL.lazy);
    expect(q.ratio).toBeGreaterThanOrEqual(0.7);
  });
  it('wants three slow stretches of five on a desktop', () => {
    const {q} = make({patient: true});
    run(q, 16.7, 3);
    run(q, 40, 2.1);
    run(q, 16.7, 8);
    expect(q.level).toBe(0);
    for (const ms of [40, 16.7, 40]) run(q, ms, 1.05);
    expect(q.level).toBe(0);
    run(q, 40, 1.1);
    expect(q.level).toBe(LEVEL.soft);
  });
  it('is not fooled by one slow stretch among smooth ones', () => {
    const {q} = make();
    run(q, 16.7, 4);
    for (let i = 0; i < 10; i++) {
      run(q, 40, 1);
      run(q, 16.7, 3);
    }
    expect(q.level).toBe(0);
  });
  it('judges mixed frames by their average', () => {
    const smooth = make().q,
      rough = make().q;
    run(smooth, [16.7, 16.7, 16.7, 33.3], 20);
    run(rough, [16.7, 50, 40], 8);
    expect(smooth.level).toBe(0);
    expect(rough.level).toBeGreaterThan(0);
  });
  it('recovers from a spike of load, one level at a time, after a long steady stretch', () => {
    const {q} = make({patient: true});
    run(q, 16.7, 3);
    run(q, 40, 7);
    expect(q.level).toBe(2);
    run(q, 16.7, 4);
    expect(q.level).toBe(2);
    run(q, 16.7, 7);
    expect(q.level).toBe(1);
    run(q, 16.7, 11);
    expect(q.level).toBe(0);
  });
  it('does not climb while frames are on time but the page is busy', () => {
    const {q} = make();
    run(q, 16.7, 3);
    run(q, 40, 3.2);
    run(q, 16.7, 90, 14);
    expect(q.level).toBe(1);
  });
  it('waits longer after each fall from a level it climbed back to, and at last stays down', () => {
    const {q} = make();
    /* stretches of comfort it takes to climb, after being made to step down */
    const climb = () => {
      run(q, 40, 2.1);
      expect(q.level).toBe(1);
      let seconds = 0;
      while (q.level === 1 && seconds < 300) {
        run(q, 16.7, 1);
        seconds++;
      }
      return seconds;
    };
    run(q, 16.7, 4);
    const waits = [climb(), climb(), climb(), climb()];
    expect(waits[0]).toBeGreaterThanOrEqual(7);
    expect(waits[0]).toBeLessThan(13);
    expect(waits[1]).toBeGreaterThan(15);
    expect(waits[2]).toBeGreaterThan(31);
    expect(waits[3]).toBe(300);
  });
  it('stays down while the slowness persists', () => {
    const {q} = make({patient: true});
    run(q, 40, 120, 30);
    expect(q.level).toBe(LEVEL.lazy);
  });
  it('starts a modest machine one level down', () => {
    expect(make({weak: true}).q.level).toBe(1);
    expect(modest({hardwareConcurrency: 4, deviceMemory: 4})).toBe(true);
    expect(modest({hardwareConcurrency: 4})).toBe(false);
    expect(modest({hardwareConcurrency: 8, connection: {saveData: true}})).toBe(true);
  });
  it('starts where it came to rest on an earlier visit, never at the last level, and climbs from there', () => {
    const {q} = make({known: 2});
    expect(q.level).toBe(2);
    run(q, 16.7, 13);
    expect(q.level).toBe(1);
    expect(make({known: 4}).q.level).toBe(LEVEL.sparse);
  });
  it('goes down two levels at a time where it is far too slow, but not past the third', () => {
    const {q} = make();
    run(q, 16.7, 3);
    run(q, 70, 2.3);
    expect(q.level).toBe(LEVEL.flat);
    run(q, 70, 2.3);
    expect(q.level).toBe(LEVEL.sparse);
  });
  it('keeps a manual choice whatever the frames do', () => {
    const low = make({mode: 'low'}).q,
      high = make({mode: 'high', weak: true}).q;
    run(low, 16.7, 30);
    run(high, 60, 30);
    expect(low.level).toBe(LEVEL.lazy);
    expect(high.level).toBe(0);
    expect(high.ratio).toBe(1.5);
  });
  it('changes over at once when the choice changes', () => {
    const {q, changed} = make();
    q.set('low');
    expect(q.level).toBe(LEVEL.lazy);
    q.set('auto');
    expect(q.level).toBe(0);
    expect(changed).toHaveBeenCalledTimes(2);
  });
  it('never gives Auto the extras, however fast the machine', () => {
    const {q, changed} = make();
    run(q, 8, 60, 2);
    expect(q.extras).toBe(false);
    expect(changed).not.toHaveBeenCalled();
  });
  it('gives them by choice, and never with the other choices', () => {
    const {q} = make({mode: 'cine'});
    expect(q.extras).toBe(true);
    run(q, 60, 10);
    expect(q.extras).toBe(true);
    q.set('high');
    expect([q.level, q.extras]).toEqual([0, false]);
    q.set('low');
    expect(q.extras).toBe(false);
    q.set('cine');
    expect([q.level, q.extras, q.ratio]).toEqual([0, true, 1.5]);
  });
  it('holds a level or the top tier for the panel until let go or the choice changes', () => {
    const {q} = make();
    q.hold!(LEVEL.flat);
    run(q, 16.7, 30);
    expect([q.level, q.extras, q.held!()]).toEqual([LEVEL.flat, false, LEVEL.flat]);
    q.hold!('cine');
    run(q, 60, 10);
    expect([q.level, q.extras, q.mode]).toEqual([0, true, 'auto']);
    q.hold!(0);
    expect([q.level, q.extras]).toEqual([0, false]);
    q.hold!(4);
    q.set('high');
    expect([q.level, q.held!()]).toEqual([0, null]);
    q.hold!(2);
    q.hold!(null);
    expect([q.level, q.extras]).toEqual([0, false]);
  });
  it('names the device level: full, medium, low', () => {
    const {q} = make();
    expect(tierOf(q)).toBe('full');
    q.hold!(LEVEL.flat);
    expect(tierOf(q)).toBe('medium');
    q.set('low');
    expect(tierOf(q)).toBe('low');
    q.set('high');
    expect(tierOf(q)).toBe('full');
  });
  /** a machine at the last level by its own judging, not held there */
  const atLast = () => {
    const made = make();
    run(made.q, 16.7, 4);
    run(made.q, 40, 30);
    expect([made.q.level, tierOf(made.q)]).toEqual([LEVEL.lazy, 'low']);
    return made;
  };
  it('judges the low level by the time between pictures, two frames to each', () => {
    const {q} = atLast();
    /* 30 pictures a second on a 60 Hz screen is keeping up, and it climbs */
    run(q, 33.3, 60);
    expect(q.level).toBeLessThan(LEVEL.lazy);
    /* 20 a second is neither too slow to draw nor fast enough to climb */
    const other = atLast().q;
    run(other, 50, 90);
    expect([other.level, tierOf(other)]).toEqual([LEVEL.lazy, 'low']);
  });
  it('goes still after five seconds too slow even for the last level', () => {
    const {q} = atLast();
    run(q, 100, 4);
    expect(tierOf(q)).toBe('low');
    run(q, 100, 2);
    expect(tierOf(q)).toBe('still');
  });
  it('tries low again after a minute of standing still, and the ladder does not move meanwhile', () => {
    const {q, changed} = atLast();
    run(q, 100, 6);
    changed.mockClear();
    run(q, 16.7, 55);
    expect([q.level, tierOf(q)]).toEqual([LEVEL.lazy, 'still']);
    expect(changed).not.toHaveBeenCalled();
    run(q, 16.7, 6);
    expect(tierOf(q)).toBe('low');
    expect(changed).toHaveBeenCalled();
  });
  it('leaves standing still when the choice changes', () => {
    const {q} = atLast();
    run(q, 100, 6);
    q.set('high');
    expect(tierOf(q)).toBe('full');
    q.set('auto');
    expect(tierOf(q)).toBe('low');
  });
  it('counts nothing toward standing still while paused', () => {
    const {q} = atLast();
    for (let i = 0; i < 20; i++) {
      q.pause(1000);
      /* 1 s paused, under a stretch counted */
      run(q, 100, 1.8);
    }
    expect(tierOf(q)).toBe('low');
  });
  it('takes the level share of what the screen is drawn at, not of the screen density', () => {
    const laptop = 1512 * 860,
      full = drawnRatio(1.75, 1.75, laptop, 'full', false);
    expect(full).toBeCloseTo(1.467, 2);
    expect(drawnRatio(1.75, 1.75 * 0.75, laptop, 'full', false)).toBeCloseTo(full * 0.75);
    /* unlimited screens are as before */
    expect(drawnRatio(1.75, 1.3125, 800 * 600, 'full', false)).toBeCloseTo(1.3125);
  });
  it('lets the floor give way where the screen is too large for the budget', () => {
    const area = 3840 * 2160,
      ratio = drawnRatio(1.75, 1.12, area, 'low', false);
    expect(ratio).toBeLessThan(0.55);
    expect(ratio * ratio * area).toBeCloseTo(0.7e6, -2);
    expect(drawnRatio(1.75, 1.3125, area, 'full', false)).toBeCloseTo(0.55);
  });
});
