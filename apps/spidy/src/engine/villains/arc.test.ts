import * as THREE from 'three';
import {describe, expect, it} from 'vitest';
import {makeArc} from './arc';

describe('arc', () => {
  it('matches what three.js gives', () => {
    const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z),
      curve = new THREE.CubicBezierCurve3(v(0, 0, 0), v(2, 3, 1), v(4, -2, 0), v(5, 1, 2));
    curve.arcLengthDivisions = 40;
    const arc = makeArc(curve, 40),
      point = v(0, 0, 0),
      tangent = v(0, 0, 0);
    expect(arc.measure()).toBeCloseTo(curve.getLength(), 10);
    for (let i = 0; i <= 33; i++) {
      arc.at(i / 33, point, tangent);
      expect(point.distanceTo(curve.getPointAt(i / 33))).toBeLessThan(1e-9);
      expect(tangent.distanceTo(curve.getTangentAt(i / 33))).toBeLessThan(1e-9);
    }
  });
});
