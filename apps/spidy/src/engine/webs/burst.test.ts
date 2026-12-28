import * as THREE from 'three';
import {describe, expect, it} from 'vitest';
import {burst, LIFT, PROUD, standOff} from './burst';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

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
