import {describe, expect, it} from 'vitest';
import * as THREE from 'three';
import {box, capsule, capsuleDistance, distance, keepOut, near, settle, shown} from './shapes';

const out = new THREE.Vector3(),
  v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

describe('solid shapes', () => {
  it('says how far a point is from a turned box, and the way out', () => {
    const s = settle(box(0, 0, 0, 2, 1, 4, {yaw: Math.PI / 2}));
    expect(distance(s, 3, 0, 0, out)).toBeCloseTo(1);
    expect(out.x).toBeCloseTo(1);
    expect(distance(s, 0, 0.4, 0, out)).toBeCloseTo(-0.1);
    expect(out.y).toBeCloseTo(1);
    expect(distance(s, 0, -0.4, 0, out)).toBeCloseTo(-0.1);
    expect(out.y).toBeCloseTo(-1);
  });

  it('goes with what carries it, into any space', () => {
    const on = new THREE.Group();
    on.position.set(5, 0, 0);
    const s = settle(box(0, 0, 0, 1, 1, 1, {on}), new THREE.Matrix4().makeTranslation(-5, 0, 0));
    expect(distance(s, 1, 0, 0, out)).toBeCloseTo(0.5);
    on.visible = false;
    expect(shown(s)).toBe(false);
  });

  it('measures capsules against capsules and boxes', () => {
    const c = settle(capsule(v(0, 0, 0), v(0, 1, 0), 0.1)),
      b = settle(box(0, 0, 0, 1, 1, 1));
    expect(capsuleDistance(c, v(1, 0.5, -1), v(1, 0.5, 1), 0.2, out)).toBeCloseTo(0.7);
    expect(capsuleDistance(b, v(-2, 1, 0), v(2, 1, 0), 0.2, out)).toBeCloseTo(0.3);
    expect(near(c, 0, 0.5, 3)).toBe(false);
    expect(near(c, 0, 0.5, 0.5)).toBe(true);
  });

  it('puts cloth back on the side it came from, however thin the thing and deep the step', () => {
    const flange = settle(box(0, 0, 0, 4, 0.12, 1)),
      /* one step, from above to below the middle */
      x = new Float32Array([0, -0.04, 0]),
      old = new Float32Array([0, 0.1, 0]);
    expect(keepOut(flange, x, old, 0, 0.004)).toBeGreaterThan(0);
    expect(x[1]).toBeCloseTo(0.064);
    /* and never out under a seat */
    const seat = settle(box(0, -0.3, 0, 4, 0.6, 1, {seat: true})),
      y = new Float32Array([0, -0.55, 0]);
    keepOut(seat, y, y.slice(), 0, 0.004);
    /* out in front instead */
    expect(y[1]).toBeCloseTo(-0.55);
    expect(y[2]).toBeCloseTo(0.504);
  });
});
