import * as THREE from 'three';
import {describe, expect, it} from 'vitest';
import {makeRope, ROPE_GRAVITY, ROPE_STEP} from './rope';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const length = (rope: ReturnType<typeof makeRope>) => {
  let sum = 0;
  for (let i = 1; i < rope.count; i++) sum += rope.read(i, V()).distanceTo(rope.read(i - 1, V()));
  return sum;
};
const run = (rope: ReturnType<typeof makeRope>, seconds: number, fps: number, each?: () => void) => {
  for (let f = 0; f < Math.round(seconds * fps); f++) {
    rope.step(1 / fps);
    each?.();
  }
};

describe('rope', () => {
  it('keeps its length while it falls and whips', () => {
    const rope = makeRope();
    rope.start(V(0, 30, 0), V(20, 18, 5), V(30, 10, -15), 14);
    const whole = length(rope);
    run(rope, 3, 60, () => expect(Math.abs(length(rope) / whole - 1)).toBeLessThan(0.03));
  });

  it('starts as the straight line it was, moving with its free end', () => {
    const rope = makeRope(),
      tip = V(10, 0, 0);
    rope.start(V(), tip, V(0, 0, 12), 12);
    rope.step(ROPE_STEP * 4);
    const end = rope.read(11, V());
    expect(end.x).toBeCloseTo(10, 1);
    expect(end.z).toBeCloseTo(12 * ROPE_STEP * 3, 1);
  });

  it('falls at gravity when let go', () => {
    const rope = makeRope();
    rope.start(V(), V(20, 0, 0), V(), 14);
    const y = () => rope.read(13, V()).y,
      t = 0.2;
    run(rope, t, 120);
    expect((-2 * y()) / (t * t)).toBeGreaterThan(ROPE_GRAVITY * 0.85);
    expect((-2 * y()) / (t * t)).toBeLessThan(ROPE_GRAVITY * 1.25);
  });

  it('comes to hang straight under its pin', () => {
    const rope = makeRope();
    rope.start(V(1, 20, 2), V(9, 20, 2), V(), 14);
    run(rope, 40, 60);
    const end = rope.read(13, V());
    expect(end.x).toBeCloseTo(1, 1);
    expect(end.z).toBeCloseTo(2, 1);
    expect(end.y).toBeCloseTo(12, 1);
  });

  it('is the same at 30, 60 and 120 frames a second', () => {
    const ends = [30, 60, 120].map(fps => {
      const rope = makeRope();
      rope.start(V(), V(12, -3, 4), V(5, 8, -6), 14);
      run(rope, 1.5, fps);
      return rope.read(13, V());
    });
    expect(ends[0].distanceTo(ends[1])).toBeLessThan(1e-6);
    expect(ends[2].distanceTo(ends[1])).toBeLessThan(1e-6);
  });

  it('stays on its side of the wall it is pinned to', () => {
    const rope = makeRope();
    rope.start(V(0, 20, 0), V(0, 20, 15), V(0, 0, -20), 14, V(0, 0, 1));
    run(rope, 4, 60, () => {
      for (let i = 0; i < rope.count; i++) expect(rope.read(i, V()).z).toBeGreaterThan(-0.05);
    });
  });
});
