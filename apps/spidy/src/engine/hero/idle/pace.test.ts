import {describe, expect, it} from 'vitest';
import type {Stance} from '@/engine/core/types';
import {ACTS, type ActName} from './acts';
import {GAPS, KIND, makePace, SHARED, SLOWER} from './pace';

const big = (a: ActName) => KIND[a] === 'big' || KIND[a] === 'exercise';
/* the lists the stops have, written out: the engine does not import them */
const place = (stance: Stance, ...acts: ActName[]) => ({stance, acts});
const places = [
  place('stand', 'shooters', 'ball', 'dance', 'selfie', 'phone'),
  place('seat', 'lounge', 'beamPhone'),
  place('hang', 'twirl', 'pullUps', 'threadPhone'),
  place('stand', 'selfie', 'pushUps', 'phone'),
  place('stand', 'kalari', 'stretch', 'phone', 'selfie'),
  place('cling', 'swingOut', 'crawl', 'wave'),
  place('stand', 'phone', 'meditate', 'selfie'),
  place('stand', 'namaste', 'salute', 'selfie', 'phone'),
];
const SEEDS = Array.from({length: 40}, (_, i) => i * 37 + 1);

/** what he does at one stop, left alone, with the plain idle before each */
function run(acts: readonly ActName[], stance: keyof typeof SHARED, seed: number, n = 60) {
  const pace = makePace(acts, stance, seed);
  return Array.from({length: n}, () => {
    const gap = pace.wait;
    pace.tick(gap, true);
    expect(pace.due).toBe(true);
    const name = pace.next();
    expect(pace.next()).toBe(name);
    pace.start(name);
    pace.end();
    return {name, gap};
  });
}

describe('pace', () => {
  it('draws only acts of the stance, from the stop or the shared ones', () => {
    for (const {acts, stance} of places)
      for (const seed of SEEDS)
        for (const {name} of run(acts, stance, seed)) {
          expect([...acts, ...SHARED[stance].small, ...SHARED[stance].recovery]).toContain(name);
          expect(ACTS[name].stance, name).toBe(stance);
        }
  }, 30_000);

  it('never does two big things in a row, or the same thing twice', () => {
    for (const {acts, stance} of places)
      for (const seed of SEEDS)
        run(acts, stance, seed).forEach(({name}, i, all) => {
          if (!i) return expect(big(name)).toBe(false);
          expect(name).not.toBe(all[i - 1].name);
          if (big(name)) expect(big(all[i - 1].name)).toBe(false);
        });
  });

  it('shows every big act of a stop before any comes again', () => {
    for (const {acts, stance} of places) {
      const own = acts.filter(big);
      for (const seed of SEEDS) {
        const played = run(acts, stance, seed, 120)
          .map(x => x.name)
          .filter(big);
        for (let i = 0; i + own.length <= played.length; i += own.length)
          expect(new Set(played.slice(i, i + own.length)).size).toBe(own.length);
        if (own.length > 1) played.forEach((a, i) => i && expect(a).not.toBe(played[i - 1]));
      }
    }
  });

  it('keeps its gaps: settle, then longer after big things, longest after exercise', () => {
    for (const {acts, stance} of places)
      for (const seed of SEEDS)
        run(acts, stance, seed).forEach(({name, gap}, i, all) => {
          const within = ([a, b]: readonly [number, number]) => {
            expect(gap).toBeGreaterThanOrEqual(a);
            expect(gap).toBeLessThanOrEqual(b * (1 + SLOWER.most));
          };
          if (!i) return within(GAPS.settle);
          if (KIND[name] === 'recovery') return within(GAPS.breather);
          const before = KIND[all[i - 1].name];
          within(before === 'small' ? GAPS.small : before === 'big' ? GAPS.big : GAPS.rest);
        });
  });

  it('gets its breath back after exercise, unless it was cut short', () => {
    const pace = makePace(['pushUps'], 'stand', 5);
    pace.start('pushUps');
    pace.end();
    expect(KIND[pace.next()]).toBe('recovery');
    pace.start('pushUps');
    pace.end(true);
    expect(KIND[pace.next()]).toBe('small');
    expect(pace.wait).toBeGreaterThanOrEqual(GAPS.rest[0]);
  });

  it('holds back while something else wants him', () => {
    const pace = makePace(['phone'], 'stand', 9);
    pace.tick(100, true);
    pace.tick(0.1, false);
    expect(pace.due).toBe(false);
    expect(pace.wait).toBe(3);
  });

  it('slows down the longer he waits', () => {
    const late = makePace(['selfie'], 'stand', 3),
      soon = makePace(['selfie'], 'stand', 3);
    late.tick(1000, true);
    for (const p of [late, soon]) {
      p.start('lookAround');
      p.end();
    }
    expect(late.wait).toBeCloseTo(soon.wait * (1 + SLOWER.most));
  });

  it('is the same for the same seed and differs between seeds', () => {
    const {acts, stance} = places[0];
    expect(run(acts, stance, 11)).toEqual(run(acts, stance, 11));
    expect(run(acts, stance, 11)).not.toEqual(run(acts, stance, 12));
  });
});
