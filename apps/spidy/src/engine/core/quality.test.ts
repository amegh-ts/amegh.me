import {describe, expect, it, vi} from 'vitest';
import {LEVEL, makeQuality, modest, type Mode} from './quality';

const make = (options: {mode?: Mode; weak?: boolean; earns?: boolean} = {}) => {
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
    run(q, 33.3, 4, 28);
    expect(q.level).toBeGreaterThan(0);
  });
  it('ignores the first second', () => {
    const {q} = make();
    run(q, 90, 1);
    expect(q.level).toBe(0);
  });
  it('steps down after about two slow seconds, one level at a time, to the end of the ladder', () => {
    const {q} = make();
    run(q, 40, 2);
    expect(q.level).toBe(0);
    run(q, 40, 1.2);
    expect(q.level).toBe(LEVEL.soft);
    expect(q.ratio).toBeCloseTo(1.125);
    run(q, 40, 30);
    expect(q.level).toBe(LEVEL.lazy);
    expect(q.ratio).toBeGreaterThanOrEqual(0.7);
  });
  it('is not fooled by one slow stretch among smooth ones', () => {
    const {q} = make();
    run(q, 16.7, 2);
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
    run(rough, [16.7, 50, 40], 5);
    expect(smooth.level).toBe(0);
    expect(rough.level).toBeGreaterThan(0);
  });
  it('comes back after ten clear seconds, and stops flickering', () => {
    const {q} = make();
    run(q, 40, 3.5);
    run(q, 16.7, 8);
    expect(q.level).toBe(1);
    run(q, 16.7, 4);
    expect(q.level).toBe(0);
    run(q, 40, 3);
    expect(q.level).toBe(1);
    run(q, 16.7, 60);
    expect(q.level).toBe(1);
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
  it('earns the extras after holding the beat with time to spare', () => {
    const {q, changed} = make({earns: true});
    run(q, 16.7, 5, 4);
    expect(q.extras).toBe(false);
    run(q, 16.7, 2, 4);
    expect(q.extras).toBe(true);
    expect(q.level).toBe(0);
    expect(changed).toHaveBeenCalledTimes(1);
  });
  it('does not give them to a busy, uneven, capped or ineligible machine', () => {
    const busy = make({earns: true}).q,
      uneven = make({earns: true}).q,
      capped = make({earns: true}).q,
      phone = make().q,
      weak = make({earns: true, weak: true}).q;
    run(busy, 16.7, 30, 12);
    run(uneven, [12, 12, 27], 30, 4);
    run(capped, 33.3, 30, 4);
    run(phone, 16.7, 30, 4);
    run(weak, 16.7, 8, 4);
    for (const q of [busy, uneven, capped, phone, weak]) expect(q.extras).toBe(false);
  });
  it('takes them away first, at the first slow stretch, and not for ever more than twice', () => {
    const {q} = make({earns: true});
    run(q, 16.7, 8, 4);
    run(q, 25, 1.1);
    expect(q.extras).toBe(false);
    expect(q.level).toBe(0);
    run(q, 16.7, 8, 4);
    expect(q.extras).toBe(true);
    /* a slow 30 under them is no cap */
    run(q, 33.3, 1.1, 4);
    expect(q.extras).toBe(false);
    run(q, 16.7, 60, 4);
    expect(q.extras).toBe(false);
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
    const {q} = make({earns: true});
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
