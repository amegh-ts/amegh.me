import {describe, expect, it, vi} from 'vitest';
import {live} from '@/engine/core/shared';
import {ABOVE, drawnRatio, finerRatio, LEVEL, makeQuality, type Mode} from './quality';

const make = (options: Parameters<typeof makeQuality>[2] & {mode?: Mode} = {}) => {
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
  it('starts where the device is told to, and a level it is known by goes first', () => {
    expect(make({start: LEVEL.soft}).q.level).toBe(LEVEL.soft);
    const weak = make({start: LEVEL.lazy}).q;
    expect([weak.level, tierOf(weak)]).toEqual([LEVEL.lazy, 'low']);
    expect(make({start: LEVEL.lazy, known: 1}).q.level).toBe(1);
    expect(make({start: LEVEL.lazy, known: 4}).q.level).toBe(LEVEL.lazy);
  });
  it('lets a weak device that keeps up climb from low to high', () => {
    const {q} = make({start: LEVEL.lazy});
    run(q, 33.3, 60);
    run(q, 16.7, 60);
    expect([q.level, tierOf(q)]).toEqual([0, 'full']);
  });
  it('starts where it came to rest on an earlier visit, never below low, and climbs from there', () => {
    const {q} = make({known: 2});
    expect(q.level).toBe(2);
    run(q, 16.7, 13);
    expect(q.level).toBe(1);
    expect(make({known: LEVEL.lazy}).q.level).toBe(LEVEL.lazy);
    expect(make({known: LEVEL.bare}).q.level).toBe(LEVEL.lazy);
  });
  it('goes down two levels at a time on a computer that is far too slow, but not past the third', () => {
    const {q} = make({patient: true});
    run(q, 16.7, 3);
    run(q, 70, 3.3);
    expect(q.level).toBe(LEVEL.flat);
    run(q, 70, 3.3);
    expect(q.level).toBe(LEVEL.sparse);
  });
  it('goes straight to low on a phone that is far too slow', () => {
    const {q, changed} = make();
    run(q, 16.7, 3);
    run(q, 60, 2.3);
    expect([q.level, tierOf(q)]).toEqual([LEVEL.lazy, 'low']);
    expect(changed).toHaveBeenCalledTimes(1);
  });
  it('says when it climbed and could not stay, and tries only once more on the next visit', () => {
    const fell = vi.fn(),
      first = make({start: LEVEL.lazy, fell}).q;
    run(first, 16.7, 13);
    expect(first.level).toBe(LEVEL.sparse);
    expect(fell).not.toHaveBeenCalled();
    run(first, 40, 3);
    expect(first.level).toBe(LEVEL.lazy);
    expect(fell).toHaveBeenCalledTimes(1);
    const next = make({known: LEVEL.lazy, wary: true}).q;
    run(next, 16.7, 25);
    expect(next.level).toBe(LEVEL.lazy);
    run(next, 16.7, 15);
    expect(next.level).toBe(LEVEL.sparse);
    run(next, 40, 3);
    run(next, 16.7, 300);
    expect(next.level).toBe(LEVEL.lazy);
  });
  it('keeps a manual choice whatever the frames do', () => {
    const low = make({mode: 'low'}).q,
      high = make({mode: 'high', start: 1}).q;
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
  it('gives Auto the extras after a long time with speed to spare, and only where it may', () => {
    const refused = vi.fn(),
      {q} = make({best: ABOVE, refused});
    run(q, 16.7, 15, 3);
    expect(q.extras).toBe(false);
    run(q, 16.7, 15, 3);
    expect([q.level, q.extras, q.own]).toEqual([0, true, ABOVE]);
    run(q, 16.7, 60, 3);
    expect(q.extras).toBe(true);
    expect(refused).not.toHaveBeenCalled();
    const other = make().q,
      busy = make({best: ABOVE}).q;
    run(other, 8, 60, 2);
    run(busy, 16.7, 60, 11);
    expect([other.extras, busy.extras]).toEqual([false, false]);
  });
  it.each([
    ['24 ms', 16.7, 24],
    ['a steady 30 a second', 16.7, 33.3],
    ['60 a second where it had 120', 8.3, 16.7],
  ])('gives the extras up at %s, once and for the visit, and falls no further', (_, usual, slow) => {
    const refused = vi.fn(),
      {q} = make({best: ABOVE, patient: true, refused});
    run(q, usual, 30, 2);
    expect(q.extras).toBe(true);
    run(q, slow, 6, 2);
    expect([q.level, q.extras]).toEqual([0, false]);
    expect(refused).toHaveBeenCalledTimes(1);
    run(q, usual, 90, 2);
    expect(q.extras).toBe(false);
  });
  it('begins with the extras where they were held on the last visit', () => {
    expect(make({best: ABOVE, known: ABOVE}).q.extras).toBe(true);
    expect(make({known: ABOVE}).q.extras).toBe(false);
  });
  it('steps up only at a good moment', () => {
    let free = false;
    const {q} = make({best: ABOVE, start: 1, free: () => free});
    run(q, 16.7, 60, 2);
    expect(q.level).toBe(1);
    free = true;
    run(q, 16.7, 2, 2);
    expect(q.level).toBe(0);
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
  it('takes medium by hand, and lays out again on the way to high', () => {
    const {q, changed} = make({mode: 'medium'});
    expect([q.level, tierOf(q)]).toEqual([0, 'medium']);
    run(q, 60, 30);
    expect(tierOf(q)).toBe('medium');
    q.set('high');
    expect(tierOf(q)).toBe('full');
    expect(changed).toHaveBeenCalledTimes(1);
  });
  it('keeps a phone at medium, lets a strong one rise to high, and never to the extras by itself', () => {
    vi.stubGlobal('matchMedia', () => ({matches: true}));
    vi.stubGlobal('innerWidth', 390);
    vi.stubGlobal('innerHeight', 844);
    try {
      const {q} = make({best: ABOVE}),
        ratio = q.ratio;
      expect(tierOf(q)).toBe('medium');
      run(q, 16.7, 30, 3);
      expect(tierOf(q)).toBe('full');
      expect(q.ratio).toBeCloseTo(ratio);
      q.set('cine');
      expect(q.ratio).toBeGreaterThan(ratio);
    } finally {
      vi.unstubAllGlobals();
      vi.stubGlobal('matchMedia', () => ({matches: false}));
    }
  });
  it('draws the extras sharper than high, within their own budget', () => {
    const laptop = 1512 * 860;
    expect(finerRatio(1.75, laptop, false)).toBeCloseTo(2, 1);
    expect(finerRatio(1, 1920 * 1080, false)).toBeCloseTo(1.4);
    expect(finerRatio(1.75, 3840 * 2160, false)).toBeGreaterThan(drawnRatio(1.75, 1.75, 3840 * 2160, 'full', false));
  });
  /** a machine at the last level by its own judging, not held there */
  const atLast = () => {
    const made = make();
    run(made.q, 16.7, 4);
    run(made.q, 44, 30);
    expect([made.q.level, tierOf(made.q)]).toEqual([LEVEL.bare, 'low']);
    return made;
  };
  it('judges the low level by the time between pictures, two frames to each', () => {
    const {q} = atLast();
    /* 30 pictures a second on a 60 Hz screen is keeping up, and it climbs */
    run(q, 33.3, 60);
    expect(q.level).toBeLessThan(LEVEL.bare);
    /* 20 a second is neither too slow to draw nor fast enough to climb */
    const other = atLast().q;
    run(other, 50, 90);
    expect([other.level, tierOf(other)]).toEqual([LEVEL.bare, 'low']);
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
    expect([q.level, tierOf(q)]).toEqual([LEVEL.bare, 'still']);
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
