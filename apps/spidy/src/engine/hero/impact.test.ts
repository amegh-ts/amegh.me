import {describe, expect, it} from 'vitest';
import {V} from '@/engine/lib/math';
import {makeCatch, runOut, squat} from './impact';

describe('a landing on his feet', () => {
  it('starts at the speed he came down with and loses it evenly', () => {
    for (const down of [6, 20, 40]) {
      const frame = 1 / 60;
      let last = 0,
        speed = down;
      for (let t = frame; squat(down, t).sink > last; t += frame) {
        const now = (squat(down, t).sink - last) / frame;
        expect(speed - now).toBeLessThan(down * 0.4);
        speed = now;
        last = squat(down, t).sink;
      }
    }
  });
  it('sinks as deep as the fall is fast, and ends on the resting height', () => {
    expect(squat(6, 0.2).depth).toBeLessThan(0.2);
    expect(squat(40, 0.2).depth).toBeGreaterThan(1);
    expect(squat(40, squat(40, 0).end).sink).toBeCloseTo(0, 5);
  });
  it('takes an easy landing in the knees and is up again in a quarter of a second', () => {
    for (const down of [6, 12, 20, 25]) {
      const {hard, end} = squat(down, 0);
      expect(hard).toBe(0);
      expect(end).toBeLessThanOrEqual(0.25);
    }
  });
  it('goes down to three points only for the hardest, and starts up within 0.3 s', () => {
    const {hard, depth} = squat(40, 0);
    expect(hard).toBe(1);
    expect(squat(40, 0.3).sink).toBeLessThan(depth);
  });
  it('runs the last of the way out without going past', () => {
    let left = 1;
    for (let t = 0; t < 0.4; t += 0.01) {
      const now = runOut(2, 16, t);
      expect(now).toBeLessThanOrEqual(left);
      expect(now).toBeGreaterThanOrEqual(0);
      left = now;
    }
    expect(left).toBe(0);
  });
});

describe('a catch on a thread', () => {
  const velocity = V(0, -24, -10);
  const at = (fps: number) => {
    const caught = makeCatch(15);
    let out = caught(velocity, true, 0);
    for (let i = 1; i <= fps * 2; i++) out = caught(velocity, true, i / fps);
    return out;
  };
  it('is the same at any frame rate', () => {
    for (const fps of [30, 120]) {
      expect(at(fps).angle).toBeCloseTo(at(60).angle, 3);
      expect(at(fps).down).toBeCloseTo(at(60).down, 3);
    }
  });
  it('takes the fall in his arm, without bobbing on the line', () => {
    const caught = makeCatch(15);
    let least = 0;
    for (let t = 0; t < 2; t += 1 / 60) {
      const {down} = caught(velocity, true, t);
      expect(down).toBeLessThan(0.005);
      least = Math.min(least, down);
    }
    expect(least).toBeGreaterThan(-0.5);
    expect(Math.abs(caught(velocity, true, 2).down)).toBeLessThan(0.005);
  });
  it('swings no further than the card and the balloon allow, and dies away', () => {
    const caught = makeCatch(15);
    let most = 0,
      late = 0;
    for (let t = 0; t < 8; t += 1 / 60) {
      const {angle} = caught(velocity, true, t);
      most = Math.max(most, Math.abs(angle));
      if (t > 6) late = Math.max(late, Math.abs(angle));
    }
    expect((most * 180) / Math.PI).toBeLessThan(20);
    expect((late * 180) / Math.PI).toBeLessThan(0.5);
  });
});
