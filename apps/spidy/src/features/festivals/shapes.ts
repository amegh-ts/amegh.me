/* the shapes the dressings are cut from: painted geometry that can be merged, so a whole stop is a few drawing calls */
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export function paint(g: THREE.BufferGeometry, color: number) {
  const flat = g.index ? g.toNonIndexed() : g,
    c = new THREE.Color(color),
    n = flat.attributes.position.count,
    a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  flat.setAttribute('color', new THREE.BufferAttribute(a, 3));
  flat.deleteAttribute('uv');
  return flat;
}

export const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: number) =>
  paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
export const cyl = (r0: number, r1: number, h: number, x: number, y: number, z: number, c: number, n = 10) =>
  paint(new THREE.CylinderGeometry(r0, r1, h, n).translate(x, y, z), c);
export const ball = (r: number, x: number, y: number, z: number, c: number, detail = 0) =>
  paint(new THREE.IcosahedronGeometry(r, detail).translate(x, y, z), c);
/** a round bar from one point to another */
export function rod(a: THREE.Vector3, b: THREE.Vector3, r: number, c: number, n = 6) {
  const g = new THREE.CylinderGeometry(r, r, a.distanceTo(b), n),
    m = new THREE.Matrix4().compose(
      a.clone().add(b).multiplyScalar(0.5),
      new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), b.clone().sub(a).normalize()),
      v(1, 1, 1),
    );
  return paint(g.applyMatrix4(m), c);
}
export const lathe = (points: number[][], c: number, n = 14) =>
  paint(
    new THREE.LatheGeometry(
      points.map(([r, y]) => new THREE.Vector2(r, y)),
      n,
    ),
    c,
  );
export const merge = (list: THREE.BufferGeometry[]) => mergeGeometries(list);

/** points along a line that hangs a little between its ends */
export function swag(a: THREE.Vector3, b: THREE.Vector3, sag: number, steps: number) {
  return Array.from({length: steps + 1}, (_, i) => {
    const f = i / steps,
      p = a.clone().lerp(b, f);
    p.y -= sag * 4 * f * (1 - f);
    return p;
  });
}

/** flowers threaded on a string: `colors` take turns in runs of three */
export function garland(points: THREE.Vector3[], r: number, colors: number[]) {
  const out: THREE.BufferGeometry[] = [];
  let left = 0,
    n = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i],
      long = a.distanceTo(b);
    for (; left < long; left += r * 1.45, n++) {
      const p = a.clone().lerp(b, left / long);
      out.push(
        ball(r * (n % 2 ? 1 : 0.86), p.x, p.y + (n % 2 ? 0.012 : -0.012), p.z, colors[((n / 3) | 0) % colors.length]),
      );
    }
    left -= long;
  }
  return merge(out);
}
