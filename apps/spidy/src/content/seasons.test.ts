import {describe, expect, it} from 'vitest';
import {boatsAshore, dateThere, SEASON_IDS, seasonOn, seasonShown, weightsOn, type Weights} from './seasons';

const total = (w: Weights) => Object.values(w).reduce((a, b) => a + b, 0);
const W = 'winter',
  S = 'summer',
  M = 'monsoon',
  T = 'thulavarsham';

describe('seasonOn', () => {
  it('names the first of every month of 2026 and 2027', () => {
    const year = [W, W, S, S, S, M, M, M, M, T, T, W];
    for (const y of [2026, 2027])
      year.forEach((id, i) => expect(seasonOn(`${y}-${String(i + 1).padStart(2, '0')}-01`)).toBe(id));
  });
  it('turns on the boundary days', () => {
    expect(
      ['2026-11-30', '2026-12-01', '2027-02-28', '2027-03-01', '2026-05-31', '2026-06-01', '2026-09-30', '2026-10-01']
        .map(seasonOn)
        .join(),
    ).toBe([T, W, W, S, S, M, M, T].join());
    expect(seasonOn('2028-02-29')).toBe(W);
    expect(seasonOn('2026-12-31')).toBe(W);
    expect(seasonOn('2027-01-01')).toBe(W);
  });
});

describe('weightsOn', () => {
  it('is one season away from a boundary', () => {
    expect(weightsOn('2026-12-25')).toEqual({winter: 1});
    expect(weightsOn('2026-05-27')).toEqual({summer: 1});
    expect(weightsOn('2026-06-06')).toEqual({monsoon: 1});
  });
  it('turns gently across a boundary', () => {
    const k = ['28', '29', '30', '31'].map(d => weightsOn(`2026-05-${d}`).monsoon!);
    k.push(...['01', '02', '03', '04', '05'].map(d => weightsOn(`2026-06-${d}`).monsoon!));
    k.forEach((v, i) => i && expect(v).toBeGreaterThan(k[i - 1]));
    expect(weightsOn('2026-06-01').monsoon).toBeCloseTo(0.5);
    expect(weightsOn('2026-06-01').summer).toBeCloseTo(0.5);
  });
  it('always adds up to 1', () => {
    for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2028, 0, 1); t += 86_400_000)
      expect(total(weightsOn(new Date(t).toISOString().slice(0, 10)))).toBeCloseTo(1);
  });
});

describe('seasonShown', () => {
  it('can be forced, or left out', () => {
    for (const id of SEASON_IDS) expect(seasonShown('2026-12-25', id).weights).toEqual({[id]: 1});
    expect(seasonShown('2026-12-25', 'off').weights).toEqual({});
    expect(seasonShown('2026-12-25', 'auto').main).toBe(W);
    expect(seasonShown('2026-12-25', 'spring').main).toBe(W);
  });
  it('keeps the boats ashore during the trawling ban', () => {
    expect(['06-08', '06-09', '07-31', '08-01'].map(d => boatsAshore(`2026-${d}`))).toEqual([false, true, true, false]);
    expect(seasonShown('2026-07-01', null).ashore).toBe(true);
    expect(seasonShown('2026-09-01', null).ashore).toBe(false);
  });
});

describe('dateThere', () => {
  it('is the date in India', () => {
    expect(dateThere(new Date('2026-05-31T18:29:00Z'))).toBe('2026-05-31');
    expect(dateThere(new Date('2026-05-31T18:30:00Z'))).toBe('2026-06-01');
  });
});
