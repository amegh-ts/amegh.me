import {describe, expect, it} from 'vitest';
import {spring, ticker} from './give';

const run = (fps: number, seconds: number, rate = 0.6, damping = 0.35) => {
  const s = spring(rate, damping);
  s.kick(0.4);
  for (let i = 0; i < Math.round(seconds * fps); i++) s.advance(1 / fps);
  return s.value;
};

describe('what gives under him', () => {
  it('moves the same at any frame rate', () => {
    for (const t of [0.5, 2, 5]) {
      expect(run(30, t)).toBeCloseTo(run(144, t), 2);
      expect(run(60, t, 11, 0.4)).toBeCloseTo(run(24, t, 11, 0.4), 2);
    }
  });

  it('swings at the rate of its line', () => {
    const rate = Math.sqrt(16.7 / 46.33),
      s = spring(rate, 0);
    s.kick(1);
    let t = 0,
      last = 0;
    for (; t < 30; t += 1 / 60) {
      s.advance(1 / 60);
      if (last > 0 && s.value <= 0) break;
      last = s.value;
    }
    expect(t).toBeCloseTo(Math.PI / rate, 1);
  });

  it('comes back to exactly where it was', () => {
    expect(run(60, 60)).toBe(0);
  });

  it('counts a long gap as rest', () => {
    const tick = ticker();
    expect(tick(3)).toBe(0);
    expect(tick(3.016)).toBeCloseTo(0.016);
    expect(tick(9)).toBeNull();
  });
});
