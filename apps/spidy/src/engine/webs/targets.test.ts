import * as THREE from 'three';
import {describe, expect, it} from 'vitest';
import type {Solid} from '@/engine/core/types';
import {V} from '@/engine/lib/math';
import {makeTargets} from './targets';

/* from over the inlet, looking down and across it */
const eye = V(-27, 12, -280),
  aim = (x: number, y: number, z: number) => new THREE.Ray(eye.clone(), V(x, y, z).sub(eye).normalize());

describe('a web and water', () => {
  it('finds nothing with only the sea around', () => {
    expect(makeTargets([]).find(aim(-120, 0.5, -280))).toBeNull();
  });

  it('goes on to the bank, never the water, in the inlet', () => {
    const {point} = makeTargets([]).find(aim(-40, 0.5, -270))!;
    expect(point.z > -238 || point.z < -320 || point.x > -14).toBe(true);
  });

  it('goes to the closest wall instead', () => {
    const bank: Solid[] = [[-40, -236, 40, 4, 0.5, 30]],
      hit = makeTargets(bank).find(aim(-40, 0.5, -270))!;
    expect(hit.point.z).toBeCloseTo(-238);
    expect(hit.point.y).toBeGreaterThan(0.5);
  });

  it('still sticks to the street on land', () => {
    expect(makeTargets([]).find(aim(0, 0.5, -280))!.point.y).toBeCloseTo(0.5);
  });
});
