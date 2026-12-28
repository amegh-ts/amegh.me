import * as THREE from 'three';
import {describe, expect, it} from 'vitest';
import {burst, LIFT, PROUD, standOff} from '@/engine/webs/burst';
import {makeThread, THREAD_GRAVITY} from './thread';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
type Thread = ReturnType<typeof makeThread>;
const length = (t: Thread) => {
  let sum = 0;
  for (let i = 1; i < t.count; i++) sum += t.read(i, V()).distanceTo(t.read(i - 1, V()));
  return sum;
};
const run = (t: Thread, seconds: number, fps: number, each?: () => void) => {
  for (let f = 0; f < Math.round(seconds * fps); f++) {
    t.step(1 / fps);
    each?.();
  }
};

describe('thread', () => {
  it('holds its length within 5 percent, loose or hung slack between two pins', () => {
    const loose = makeThread();
    loose.lay(V(0, 40, 0), V(20, 28, 5), 18, false, V(30, 10, -15));
    const whole = loose.rest;
    run(loose, 3, 60, () => expect(Math.abs(length(loose) / whole - 1)).toBeLessThan(0.05));
    const slung = makeThread();
    slung.lay(V(0, 20, 0), V(10, 20, 0), 20, true);
    slung.rest = 12;
    run(slung, 4, 60);
    expect(Math.abs(length(slung) / 12 - 1)).toBeLessThan(0.05);
    expect(slung.read(10, V()).y).toBeLessThan(18);
  });

  it('gains no energy', () => {
    const t = makeThread();
    t.lay(V(0, 30, 0), V(15, 30, 0), 16, false);
    let before = [...Array(16)].map((_, i) => t.read(i, V()));
    const energy = () => {
      const now = [...Array(16)].map((_, i) => t.read(i, V()));
      const e = now.reduce((s, p, i) => s + THREAD_GRAVITY * p.y + (p.distanceTo(before[i]!) * 60) ** 2 / 2, 0);
      before = now;
      return e;
    };
    const start = energy();
    run(t, 6, 60, () => expect(energy()).toBeLessThan(start * 1.02));
    expect(energy()).toBeLessThan(start * 0.8);
  });

  it('is the same at 30, 60 and 120 frames a second', () => {
    const ends = [30, 60, 120].map(fps => {
      const t = makeThread();
      t.lay(V(), V(12, -3, 4), 16, false, V(5, 8, -6));
      run(t, 1.5, fps);
      return t.read(15, V());
    });
    expect(ends[0]!.distanceTo(ends[1]!)).toBeLessThan(1e-6);
    expect(ends[2]!.distanceTo(ends[1]!)).toBeLessThan(1e-6);
  });

  it('pays out and reels in', () => {
    const t = makeThread();
    t.lay(V(0, 30, 0), V(0, 20, 0), 12, false);
    t.rest = 14;
    run(t, 3, 60);
    expect(length(t)).toBeGreaterThan(13.3);
    t.rest = 6;
    run(t, 3, 60);
    expect(length(t)).toBeLessThan(6.4);
  });

  it('strikes a wall with its loose end and stays out of it', () => {
    const t = makeThread(),
      wall = [0, -5, 40, 10, 0, 60];
    t.lay(V(0, 20, 0.5), V(0, 20, 12), 16, false, V(0, 0, -30));
    t.solids([wall]);
    run(t, 4, 60, () => {
      for (let i = 1; i < t.count; i++) expect(t.read(i, V()).z).toBeGreaterThan(-0.05);
    });
  });
});

describe('a web on a face', () => {
  /* a house 4 wide and 4 high whose front is at z = 0, with a seed and a style like the city's own */
  const house = [0, -2, 4, 4, 0, 4, 1, 0, 0],
    prop = house.slice(0, 6);
  it('stands off only where a built front is', () => {
    const at = V(0, 2, 0),
      out = V(0, 0, 1);
    expect(standOff(at, out, [house], 30, 150)).toBe(PROUD);
    expect(standOff(at, out, [house], 30, 0)).toBe(LIFT);
    expect(standOff(at, out, [prop], 30, 150)).toBe(LIFT);
  });
  it.each([V(1.8, 3.7, 0), V(-1.95, 2, 0), V(0, 3.95, 0), V(0, 2, 0)])('hangs nothing past an edge (%j)', hit => {
    for (let go = 0; go < 20; go++)
      for (const {way} of burst(hit, V(0, 0, 1), 1.5, [house]))
        for (const p of way) {
          /* on the front, or round a corner on the side or the roof: never out in the air beyond the house */
          expect(Math.abs(p.x)).toBeLessThan(2 + PROUD + 0.01);
          expect(p.y).toBeLessThan(4 + PROUD + 0.08);
          expect(p.z).toBeLessThan(PROUD + 0.15);
        }
  });
});
