/* a coconut palm: a ringed trunk, and fronds of many narrow hanging leaflets on an arching rib */
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {makeRandom} from '@/engine/lib/random';

const paint = (geo: THREE.BufferGeometry, from: number, to: number, along: (i: number) => number) => {
  const a = new THREE.Color(from),
    b = new THREE.Color(to),
    c = new THREE.Color(),
    out: number[] = [];
  for (let i = 0; i < geo.attributes.position!.count; i++) {
    c.copy(a).lerp(b, along(i));
    out.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(out, 3));
  return geo;
};

function frond(length: number, droop: number, pairs: number, rnd: ReturnType<typeof makeRandom>) {
  const pos: number[] = [],
    rib = (f: number) => new THREE.Vector3(0, length * (0.42 * f - droop * f * f), length * f * (1 - 0.22 * f * f)),
    tri = (...p: THREE.Vector3[]) => p.forEach(v => pos.push(v.x, v.y, v.z));
  for (let i = 0; i < pairs; i++) {
    const f = 0.08 + (0.92 * i) / pairs,
      a = rib(f),
      b = rib(f + 0.62 / pairs),
      long = length * 0.33 * Math.sin(Math.PI * Math.min(1, 0.14 + f * 0.86)) + 0.03 * length;
    for (const s of [-1, 1]) {
      /* each leaflet lies out flat at first and then hangs */
      const reach = long * rnd(0.8, 1.15),
        hang = rnd(0.35, 0.85),
        mid = a.clone().add(new THREE.Vector3(s * reach * 0.6, -reach * hang * 0.3, reach * 0.24)),
        mid2 = b.clone().add(new THREE.Vector3(s * reach * 0.56, -reach * hang * 0.34, reach * 0.22)),
        tip = a.clone().add(new THREE.Vector3(s * reach * 0.95, -reach * hang, reach * 0.55));
      if (s > 0) {
        tri(a, mid, mid2);
        tri(a, mid2, b);
        tri(mid, tip, mid2);
      } else {
        tri(a, mid2, mid);
        tri(a, b, mid2);
        tri(mid, mid2, tip);
      }
    }
  }
  /* the rib itself, a narrow strip */
  for (let i = 0; i < 8; i++) {
    const a = rib(i / 8),
      b = rib((i + 1) / 8),
      w = (k: number) => new THREE.Vector3(length * 0.012 * (1 - k / 8), 0, 0),
      u = new THREE.Vector3(0, length * 0.008, 0);
    tri(a.clone().sub(w(i)), a.clone().add(u), b.clone().add(u));
    tri(a.clone().add(u), a.clone().add(w(i)), b.clone().add(u));
    tri(a.clone().sub(w(i)), b.clone().add(u), b.clone().sub(w(i + 1)));
    tri(a.clone().add(w(i)), b.clone().add(w(i + 1)), b.clone().add(u));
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
    rows = fine ? 30 : 5,
    sides = fine ? 12 : 5,
    trunk = new THREE.TubeGeometry(curve, rows, 1, sides, false),
    p = trunk.attributes.position!,
    at = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const row = Math.floor(i / (sides + 1)),
      f = row / rows,
      mid = curve.getPointAt(f);
    const r = high * (0.021 + 0.022 * (1 - f) ** 4) * (fine && row % 2 ? 0.86 : 1.02);
    at.fromBufferAttribute(p, i).sub(mid).multiplyScalar(r).add(mid);
    p.setXYZ(i, at.x, at.y, at.z);
  }
  const parts = [paint(trunk.toNonIndexed(), 0x4e3c2e, 0x8d7a62, i => (fine ? ((i * 7) % 11) / 11 : 0.5))];
  const count = fine ? 21 : 10;
  for (let i = 0; i < count; i++) {
    const old = i / count,
      leaf = frond(high * rnd(0.37, 0.48), 0.3 + 0.62 * old, fine ? 22 : 6, rnd);
    leaf
      .rotateZ(rnd(-0.25, 0.25))
      .rotateX(-0.55 + 0.8 * old)
      .rotateY(i * 2.4 + rnd(-0.2, 0.2))
      .translate(lean, high, 0);
    parts.push(
      paint(leaf, old > 0.82 ? 0x7d6a2e : 0x214a1d, old > 0.82 ? 0xa58c48 : 0x5f8a2e, k => ((k % 9) / 8) * 0.8),
    );
  }
  if (fine)
    for (let i = 0; i < 7; i++) {
      const nut = new THREE.SphereGeometry(high * 0.022, 10, 8).scale(1, 1.2, 1).toNonIndexed();
      nut.translate(lean + Math.sin(i) * high * 0.035, high * 0.972 - (i % 2) * 0.1, Math.cos(i) * high * 0.035);
      parts.push(paint(nut, 0x5f6e28, 0x8a6a30, () => i / 7));
    }
  for (const g of parts) g.deleteAttribute('uv');
  const geo = mergeGeometries(parts.map(g => (g.deleteAttribute('normal'), g)));
  geo.computeVertexNormals();
  return geo;
}
