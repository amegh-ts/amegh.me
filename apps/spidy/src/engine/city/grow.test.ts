import {describe, expect, it} from 'vitest';
import {CROWN, grownTree, MAX_TRIANGLES, skeleton} from './grow';

const SEEDS = [1, 2, 3, 41, 500, 9001];

describe('the grown tree', () => {
  it('is one connected skeleton from the foot', () => {
    for (const seed of SEEDS) {
      const joints = skeleton(seed);
      expect(joints[0].from).toBe(-1);
      expect(joints[0].at.length()).toBe(0);
      expect(joints.length).toBeGreaterThan(8);
      joints.slice(1).forEach((j, i) => {
        expect(j.from).toBeGreaterThanOrEqual(0);
        expect(j.from).toBeLessThan(i + 1);
      });
    }
  });
  it('keeps its branches inside the crown', () => {
    for (const seed of SEEDS)
      for (const {at} of skeleton(seed).slice(3)) {
        const out = Math.hypot(at.x / CROWN.rx, (at.y - CROWN.y) / CROWN.ry, at.z / CROWN.rx);
        expect(out).toBeLessThan(1.15);
      }
  });
  it('is the same for the same seed', () => {
    expect(grownTree(7).attributes.position.array).toEqual(grownTree(7).attributes.position.array);
  });
  it('keeps to its triangles, its foot and its height', () => {
    for (const seed of SEEDS) {
      const g = grownTree(seed);
      g.computeBoundingBox();
      expect(g.attributes.position.count / 3).toBeLessThanOrEqual(MAX_TRIANGLES);
      expect(g.boundingBox!.min.y).toBeGreaterThan(-0.1);
      expect(g.boundingBox!.max.y).toBeLessThan(5.2);
      expect(Math.max(g.boundingBox!.max.x, -g.boundingBox!.min.x)).toBeLessThan(2.2);
    }
  });
});
