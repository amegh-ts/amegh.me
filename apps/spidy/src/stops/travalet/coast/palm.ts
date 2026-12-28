import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {makeRandom} from '@/engine/lib/random';

const paint = (geo: THREE.BufferGeometry, from: number, to: number, along: (i: number) => number) => {
  const a = new THREE.Color(from),
    b = new THREE.Color(to),
    c = new THREE.Color(),
    out: number[] = [];
  for (let i = 0; i < geo.attributes.position.count; i++) {
    c.copy(a).lerp(b, along(i));
    out.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(out, 3));
  return geo;
};

/** one leaf: a rib that arches over and hangs, with narrow leaflets drooping on both sides */
function frond(length: number, droop: number, pairs: number) {
  const pos: number[] = [],
    rib = (f: number) => new THREE.Vector3(0, length * (0.42 * f - droop * f * f), length * f * (1 - 0.22 * f * f)),
    tri = (...p: THREE.Vector3[]) => p.forEach(v => pos.push(v.x, v.y, v.z));
  for (let i = 0; i < pairs; i++) {
    const f = 0.12 + (0.88 * i) / pairs,
      a = rib(f),
      b = rib(f + 0.92 / pairs),
      long = length * 0.3 * Math.sin(Math.PI * Math.min(1, 0.16 + f * 0.86)) + 0.04 * length;
    for (const s of [-1, 1]) {
      const tip = a
        .clone()
        .lerp(b, 1.6)
        .add(new THREE.Vector3(s * long, -long * 0.55, long * 0.35));
      if (s > 0) tri(a, tip, b);
      else tri(a, b, tip);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return geo;
}

/** a coconut palm with its foot at the origin. `fine`: near the camera */
export function palm(high: number, lean: number, fine: boolean, seed: number) {
  const rnd = makeRandom(seed),
    curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(),
      new THREE.Vector3(lean * 0.25, high * 0.5, 0),
      new THREE.Vector3(lean, high, 0),
    ),
    rows = fine ? 16 : 5,
    sides = fine ? 9 : 5,
    trunk = new THREE.TubeGeometry(curve, rows, 1, sides, false),
    p = trunk.attributes.position,
    at = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const f = Math.floor(i / (sides + 1)) / rows,
      mid = curve.getPointAt(f);
    /* thick foot, slim neck, a ring where every old leaf fell off */
    const r = high * (0.021 + 0.022 * (1 - f) ** 4) * (fine && Math.floor(i / (sides + 1)) % 2 ? 0.88 : 1);
    at.fromBufferAttribute(p, i).sub(mid).multiplyScalar(r).add(mid);
    p.setXYZ(i, at.x, at.y, at.z);
  }
  const parts = [paint(trunk.toNonIndexed(), 0x6b5140, 0xa08a70, i => (i % 5) / 5)];
  const count = fine ? 19 : 10;
  for (let i = 0; i < count; i++) {
    const old = i / count,
      leaf = frond(high * rnd(0.36, 0.46), 0.32 + 0.6 * old, fine ? 17 : 6);
    leaf
      .rotateX(-0.5 + 0.75 * old)
      .rotateY(i * 2.4 + rnd(-0.2, 0.2))
      .translate(lean, high, 0);
    parts.push(paint(leaf, old > 0.8 ? 0x8a7a34 : 0x2f6a2c, old > 0.8 ? 0xa8934a : 0x86ab45, k => ((k % 3) / 2) * 0.8));
  }
  if (fine)
    for (let i = 0; i < 6; i++) {
      const nut = new THREE.SphereGeometry(high * 0.022, 8, 6).toNonIndexed();
      nut.translate(lean + Math.sin(i) * high * 0.035, high * 0.975 - (i % 2) * 0.1, Math.cos(i) * high * 0.035);
      parts.push(paint(nut, 0x7a8a34, 0x9a7a3a, () => i / 6));
    }
  for (const g of parts) g.deleteAttribute('uv');
  const geo = mergeGeometries(parts.map(g => (g.deleteAttribute('normal'), g)));
  geo.computeVertexNormals();
  return geo;
}
