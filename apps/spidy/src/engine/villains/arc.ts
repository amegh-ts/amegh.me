/* even steps along a cubic curve. The same arithmetic as THREE.Curve's getPointAt and getTangentAt, which make new
   vectors on every call */
import * as THREE from 'three';

export function makeArc(curve: THREE.CubicBezierCurve3, divisions: number) {
  const lengths = new Float64Array(divisions + 1),
    last = new THREE.Vector3(),
    next = new THREE.Vector3(),
    before = new THREE.Vector3();

  /** how far along the curve's own parameter the share `u` of its length lies */
  function toT(u: number) {
    const target = u * lengths[divisions];
    let low = 0,
      high = divisions;
    while (low <= high) {
      const i = Math.floor(low + (high - low) / 2);
      if (lengths[i] < target) low = i + 1;
      else if (lengths[i] > target) high = i - 1;
      else return i / divisions;
    }
    return (high + (target - lengths[high]) / (lengths[high + 1] - lengths[high])) / divisions;
  }

  /* the curve at `t`, written out: curve.getPoint hands every number back through a call, which boxes it */
  function on(t: number, out: THREE.Vector3) {
    const {v0, v1, v2, v3} = curve,
      k = 1 - t,
      a = k * k * k,
      b = 3 * k * k * t,
      c = 3 * k * t * t,
      d = t * t * t;
    out.x = a * v0.x + b * v1.x + c * v2.x + d * v3.x;
    out.y = a * v0.y + b * v1.y + c * v2.y + d * v3.y;
    out.z = a * v0.z + b * v1.z + c * v2.z + d * v3.z;
    return out;
  }

  return {
    /** call when the curve has changed. Returns its length */
    measure() {
      on(0, last);
      let sum = 0;
      for (let p = 1; p <= divisions; p++) {
        sum += on(p / divisions, next).distanceTo(last);
        lengths[p] = sum;
        last.copy(next);
      }
      return sum;
    },
    /** the point and the heading at the share `u` of the length */
    at(u: number, point: THREE.Vector3, tangent: THREE.Vector3) {
      const t = toT(u);
      on(t, point);
      on(Math.max(0, t - 0.0001), before);
      on(Math.min(1, t + 0.0001), tangent)
        .sub(before)
        .normalize();
    },
  };
}
