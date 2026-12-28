import * as THREE from 'three';
import {describe, expect, it} from 'vitest';
import {makeDrift, SINK, type Drift} from './drift';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const all = (c: Drift) => Array.from({length: c.count}, (_, i) => c.read(i, V()));
const length = (c: Drift) => all(c).reduce((sum, p, i, l) => sum + (i ? p.distanceTo(l[i - 1]!) : 0), 0);
const run = (c: Drift, seconds: number, fps = 60, each?: () => void) => {
  for (let f = 0; f < Math.round(seconds * fps); f++) {
    c.step(1 / fps);
    each?.();
  }
};
const loose = (hand: THREE.Vector3, pin: THREE.Vector3, moving = V(), stuck = true, coarse = false) => {
  const c = makeDrift();
  c.let(hand, pin, moving, stuck, coarse);
  return c;
};

describe('a line he has let go of', () => {
  it('does not spring back: its end sinks, and is never drawn toward what it is stuck to', () => {
    const c = loose(V(0, 0, 0), V(20, 25, 0));
    let y = 0;
    run(c, 0.5, 60, () => {
      const at = c.read(0, V());
      expect(at.y).toBeLessThan(y + 0.03);
      y = at.y;
      expect(at.distanceTo(V(20, 25, 0))).toBeGreaterThan(32 * 0.95);
    });
  });

  it('keeps its length, whatever it does', () => {
    for (const coarse of [false, true]) {
      const c = loose(V(20, 22, 0), V(0, 30, 0), V(50, 10, 0), true, coarse),
        whole = length(c);
      run(c, 4, 60, () => expect(Math.abs(length(c) / whole - 1)).toBeLessThan(0.015));
    }
  });

  it('sinks no faster than the air lets it', () => {
    const c = loose(V(0, 60, 0), V(20, 60, 0), V(), false);
    run(c, 1);
    const from = c.read(8, V()).y;
    run(c, 1);
    const fallen = from - c.read(8, V()).y;
    expect(fallen).toBeGreaterThan(SINK * 0.6);
    expect(fallen).toBeLessThan(SINK * 1.4);
  });

  it('loses the speed of his hand almost at once, and does not swing past under its pin', () => {
    const pin = V(0, 40, 0),
      c = loose(V(-20, 12, 0), pin, V(50, 0, 0));
    run(c, 0.5);
    const before = c.read(0, V());
    run(c, 0.1);
    expect(c.read(0, V()).distanceTo(before)).toBeLessThan(2);
    run(c, 12, 60, () => expect(c.read(0, V()).x).toBeLessThan(6));
    expect(c.read(0, V()).distanceTo(V(0, 40 - Math.hypot(20, 28), 0))).toBeLessThan(6);
  });

  it('falls the same at 30, 60 and 120 frames a second', () => {
    const [a, b, d] = [30, 60, 120].map(fps => {
      const c = loose(V(12, -3, 4), V());
      run(c, 1.5, fps);
      return c.read(0, V());
    });
    expect(a!.distanceTo(b!)).toBeLessThan(1e-6);
    expect(d!.distanceTo(b!)).toBeLessThan(1e-6);
  });

  it('goes with the wind', () => {
    const c = loose(V(0, 10, 0), V(0, 30, 0));
    for (let i = 0; i < 300; i++) c.step(1 / 60, {x: 8, y: 0, z: 0});
    expect(c.read(0, V()).x).toBeGreaterThan(3);
  });

  it('strikes a wall with its loose end and stays out of it', () => {
    const c = loose(V(0, 20, 12), V(0, 20, 0.5));
    c.solids([[0, -5, 40, 10, 0, 60]]);
    run(c, 4, 60, () => {
      for (const p of all(c)) expect(p.z).toBeGreaterThan(-0.05);
    });
  });
});
