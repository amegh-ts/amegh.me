import * as THREE from 'three';
import {inkMat} from '@/engine/lib/materials';

/* building blocks: meshes with an ink edge, lathed bodies, tubes */
export function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, parent?: THREE.Object3D) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent && parent.add(m);
  return m;
}
export function ink(m: THREE.Mesh, width = 1) {
  const o = new THREE.Mesh(m.geometry, inkMat(width));
  o.name = 'ink';
  o.frustumCulled = m.frustumCulled;
  m.add(o);
  return m;
}
export const im = (
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  parent: THREE.Object3D,
  w = 1,
) => ink(mesh(geo, mat, x, y, z, parent), w);

/* normals, evened out across a wrapped seam */
export function smooth(g: THREE.BufferGeometry, cols: number, rows: number) {
  g.computeVertexNormals();
  if (!cols) return;
  const N = g.attributes.normal,
    a = new THREE.Vector3(),
    b = new THREE.Vector3();
  for (let i = 0; i < rows; i++) {
    const p = i * cols,
      q = p + cols - 1;
    a.fromBufferAttribute(N, p).add(b.fromBufferAttribute(N, q)).normalize();
    N.setXYZ(p, a.x, a.y, a.z);
    N.setXYZ(q, a.x, a.y, a.z);
  }
}
export function loft(
  rings: number[][],
  o: {
    n?: number;
    caps?: boolean;
    from?: number;
    to?: number;
    pow?: number;
    ripple?: number;
    ripples?: number;
    /** its own column of points at the seam, so a wrapped picture meets itself cleanly */ wrap?: boolean;
  } = {},
) {
  const {n = 28, caps = true, from = 0, to = Math.PI * 2, pow = 2, ripple = 0, ripples = 8, wrap = false} = o;
  const R = rings.slice().sort((a, b) => a[0] - b[0]),
    closed = to - from >= Math.PI * 2 - 1e-4,
    cols = closed && !wrap ? n : n + 1,
    pos: number[] = [],
    idx: number[] = [],
    uv: number[] = [];
  const sp = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 2 / pow);
  for (let i = 0; i < R.length; i++) {
    const [y, rx, rz, cx = 0, cz = 0] = R[i],
      v = i / Math.max(1, R.length - 1);
    for (let j = 0; j < cols; j++) {
      const t = from + ((to - from) * j) / n,
        k = 1 + ripple * Math.cos(t * ripples);
      pos.push(cx + sp(Math.sin(t)) * rx * k, y, cz + sp(Math.cos(t)) * rz * k);
      uv.push(j / n, v);
    }
  }
  for (let i = 0; i < R.length - 1; i++)
    for (let j = 0; j < n; j++) {
      const a = i * cols + j,
        b = i * cols + ((j + 1) % cols),
        c = a + cols,
        d = b + cols;
      idx.push(a, b, c, b, d, c);
    }
  if (caps && closed)
    for (const [i, dir] of [
      [0, -1],
      [R.length - 1, 1],
    ]) {
      const [y, rx, rz, cx = 0, cz = 0] = R[i],
        c = pos.length / 3;
      pos.push(cx, y + dir * Math.min(rx, rz) * 0.35, cz);
      uv.push(0.5, dir > 0 ? 1 : 0);
      for (let j = 0; j < n; j++) {
        const a = i * cols + j,
          b = i * cols + ((j + 1) % cols);
        dir > 0 ? idx.push(a, b, c) : idx.push(b, a, c);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  smooth(g, wrap && closed ? cols : 0, R.length);
  g.userData.at = (t: number, y: number, lift = 0) => {
    let i = 0;
    while (i < R.length - 2 && y > R[i + 1][0]) i++;
    const a = R[i],
      b = R[i + 1],
      f = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0] || 1))),
      m = (k: number) => (a[k] || 0) + ((b[k] || 0) - (a[k] || 0)) * f;
    return new THREE.Vector3(m(3) + sp(Math.sin(t)) * (m(1) + lift), y, m(4) + sp(Math.cos(t)) * (m(2) + lift));
  };
  return g;
}
export function tube(points: THREE.Vector3[], r: number, seg = 2, rad = 5) {
  const path = new THREE.CurvePath<THREE.Vector3>();
  for (let i = 0; i < points.length - 1; i++) path.add(new THREE.LineCurve3(points[i], points[i + 1]));
  return new THREE.TubeGeometry(path, Math.max(1, (points.length - 1) * seg), r, rad, false);
}

/** cel-shaded things throw and catch shadows, except those marked airy */
export const shaded = (o: THREE.Object3D) =>
  o.traverse(child => {
    const m = child as THREE.Mesh;
    if (!m.isMesh || (m.material as THREE.Material)?.type !== 'MeshToonMaterial') return;
    m.receiveShadow = true;
    m.castShadow = !m.userData.airy;
  });
