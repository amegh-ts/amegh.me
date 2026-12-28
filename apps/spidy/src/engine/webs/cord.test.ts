import * as THREE from 'three';
import {describe, expect, it} from 'vitest';
import {CORD_GRAVITY, GIVE, makeCord, type Cord} from './cord';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const all = (c: Cord) => Array.from({length: c.count}, (_, i) => c.read(i, V()));
const length = (c: Cord) => all(c).reduce((sum, p, i, l) => sum + (i ? p.distanceTo(l[i - 1]!) : 0), 0);
const run = (c: Cord, seconds: number, fps = 60, each?: () => void) => {
  for (let f = 0; f < Math.round(seconds * fps); f++) {
    c.step(1 / fps);
    each?.();
  }
};
/** how far the line is off the straight way between its ends */
const off = (c: Cord) => {
  const l = all(c),
    way = new THREE.Line3(l[0]!, l[l.length - 1]!),
    on = V();
  return Math.max(...l.map(p => way.closestPointToPoint(p, true, on).distanceTo(p)));
};

describe('a web line', () => {
  it('hangs in a belly while it is slack, and is drawn straight by a load', () => {
    const c = makeCord();
    c.lay(V(0, 0, 0), V(20, 15, 0));
    c.rest = 25.5;
    run(c, 3);
    expect(length(c)).toBeCloseTo(25.5, 0);
    expect(off(c)).toBeGreaterThan(1.2);
    c.rest = 25 / (1 + GIVE);
    run(c, 0.6);
    expect(off(c)).toBeLessThan(0.25);
  });

  it('is pulled taut within a few frames, not eased', () => {
    const c = makeCord();
    c.lay(V(0, 0, 0), V(20, 15, 0));
    c.rest = 25.5;
    run(c, 2);
    c.rest = 25 / (1 + GIVE);
    run(c, 0.1);
    expect(length(c)).toBeLessThan(25.2);
  });

  it('snaps back toward what it is stuck to when he lets go of it under load', () => {
    const c = makeCord(),
      pin = V(0, 25, 0);
    c.lay(V(0, 0, 0), pin);
    c.rest = 25 / (1 + GIVE);
    run(c, 0.3);
    c.free('hand');
    c.rest = 25 / (1 + GIVE);
    run(c, 0.05);
    /* it cannot have fallen: it has gone up */
    expect(c.read(0, V()).y).toBeGreaterThan(0.2);
  });

  it('falls and swings from its pin, never longer than it is, and comes to rest under it', () => {
    const c = makeCord(),
      pin = V(0, 30, 0);
    c.lay(V(20, 22, 0), pin);
    const whole = c.rest;
    c.free('hand');
    run(c, 2.5, 60, () => expect(length(c)).toBeLessThan(whole * 1.03));
    run(c, 9);
    expect(c.read(0, V()).distanceTo(V(0, 30 - whole, 0))).toBeLessThan(2.5);
  });

  it('gains no energy', () => {
    const c = makeCord();
    c.lay(V(15, 30, 0), V(0, 30, 0));
    c.free('hand');
    let before = all(c);
    const energy = () => {
      const now = all(c),
        e = now.reduce((s, p, i) => s + CORD_GRAVITY * p.y + (p.distanceTo(before[i]!) * 60) ** 2 / 2, 0);
      before = now;
      return e;
    };
    const start = energy();
    run(c, 5, 60, () => expect(energy()).toBeLessThan(start * 1.02));
  });

  it('falls the same at 30, 60 and 120 frames a second', () => {
    const [a, b, d] = [30, 60, 120].map(fps => {
      const c = makeCord();
      c.lay(V(12, -3, 4), V());
      c.free('hand');
      run(c, 1.5, fps);
      return c.read(0, V());
    });
    expect(a!.distanceTo(b!)).toBeLessThan(1e-6);
    expect(d!.distanceTo(b!)).toBeLessThan(1e-6);
  });

  it('stays calm while its end is torn along as fast as he flies, and trails behind', () => {
    for (const coarse of [false, true]) {
      const c = makeCord(),
        hand = V(-20, 5, 0),
        pin = V(0, 30, 0);
      c.lay(hand, pin, coarse, 9);
      run(c, 0.7, 60, () => {
        hand.x += 50 / 60;
        c.hold(hand, pin);
        c.rest = Math.max(hand.distanceTo(pin) * 1.012, c.rest);
        for (const p of all(c)) expect(Number.isFinite(p.x) && p.length() < 60).toBe(true);
      });
      const l = all(c),
        middle = l[Math.floor(l.length / 2)]!;
      /* the air holds the middle back */
      expect(middle.x).toBeLessThan((hand.x + pin.x) / 2);
    }
  });

  it('is blown out by the wind', () => {
    const c = makeCord();
    c.lay(V(0, 10, 0), V(0, 30, 0));
    c.free('hand');
    for (let i = 0; i < 300; i++) c.step(1 / 60, {x: 8, y: 0, z: 0});
    expect(c.read(0, V()).x).toBeGreaterThan(1);
  });

  it('strikes a wall with its loose end and stays out of it', () => {
    const c = makeCord(),
      wall = [0, -5, 40, 10, 0, 60];
    c.lay(V(0, 20, 12), V(0, 20, 0.5));
    c.solids([wall]);
    c.free('hand');
    run(c, 4, 60, () => {
      for (const p of all(c)) expect(p.z).toBeGreaterThan(-0.05);
    });
  });
});
