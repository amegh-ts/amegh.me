import {describe, expect, it, vi} from 'vitest';
import {LEVEL, makeQuality, modest, type Mode} from './quality';

const make = (options: {mode?: Mode; weak?: boolean; patient?: boolean} = {}) => {
  const changed = vi.fn();
  return {changed, q: makeQuality(1.5, changed, options)};
};
/** `seconds` of frames, each `ms` long, or taken in turn from a list */
function run(q: ReturnType<typeof makeQuality>, ms: number | number[], seconds: number, work = 0) {
  const list = [ms].flat();
  for (let t = 0, i = 0; t < seconds * 1000; t += list[i % list.length], i++) q.measure(list[i % list.length], work);
}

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
    run(q, 16.7, 20);
    expect(q.level).toBe(2);
    run(q, 16.7, 8);
    expect(q.level).toBe(1);
    run(q, 16.7, 28);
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
    expect(waits[0]).toBeGreaterThanOrEqual(24);
    expect(waits[0]).toBeLessThan(30);
    expect(waits[1]).toBeGreaterThan(45);
    expect(waits[2]).toBeGreaterThan(95);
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
});
