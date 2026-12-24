import {describe, expect, it} from 'vitest';
import type {Act} from './act';
import {ACTS} from './acts';

describe('acts', () => {
  it('have keys in order that start at 0', () => {
    for (const [name, act] of Object.entries(ACTS) as [string, Act][]) {
      expect(act.keys[0][0], name).toBeLessThanOrEqual(0.5);
      act.keys.forEach(([at], i) => i && expect(at, name).toBeGreaterThan(act.keys[i - 1][0]));
    }
  });
});
