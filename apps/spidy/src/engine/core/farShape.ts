/* the shape of one part of a far copy, where it stands in the city, carrying its own paint on its points */
import * as THREE from 'three';

type Geo = THREE.BufferGeometry;
type Values = number[] | ((i: number) => number[]);

export function fill(geo: Geo, name: string, size: number, values: Values) {
  const n = geo.attributes.position.count,
    all = new Float32Array(n * size);
  for (let i = 0; i < n; i++) all.set(typeof values === 'function' ? values(i) : values, i * size);
  geo.setAttribute(name, new THREE.BufferAttribute(all, size));
}

/** a copy of `from` with only the attributes in `keep`, always indexed */
export function cut(from: Geo, keep: string[]) {
  const geo = new THREE.BufferGeometry(),
    n = from.attributes.position.count;
  for (const name of keep) {
    const a = from.attributes[name];
    if (a) geo.setAttribute(name, a.clone());
  }
  geo.setIndex(from.index ? Array.from(from.index.array) : Array.from({length: n}, (_, i) => i));
  return geo;
}

function turn(index: number[], from = 0) {
  for (let i = from; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
}

/** moves `geo` into place; a mirrored part faces the other way round once it is there */
export function set(geo: Geo, matrix: THREE.Matrix4) {
  geo.applyMatrix4(matrix);
  if (matrix.determinant() < 0) {
    const index = Array.from(geo.index!.array);
    turn(index);
    geo.setIndex(index);
  }
  return geo;
}

/** so that front faces alone show what `side` would */
export function facing(geo: Geo, side: THREE.Side) {
  if (side === THREE.FrontSide) return geo;
  const index = Array.from(geo.index!.array),
    n = geo.attributes.position.count,
    normal = geo.attributes.normal;
  if (side === THREE.BackSide) {
    turn(index);
    for (let i = 0; i < n; i++) normal.setXYZ(i, -normal.getX(i), -normal.getY(i), -normal.getZ(i));
    geo.setIndex(index);
    return geo;
  }
  for (const [name, a] of Object.entries(geo.attributes) as [string, THREE.BufferAttribute][]) {
    const twice = new Float32Array(n * 2 * a.itemSize);
    for (let i = 0; i < n * a.itemSize; i++) {
      twice[i] = a.array[i];
      twice[n * a.itemSize + i] = name === 'normal' ? -a.array[i] : a.array[i];
    }
    geo.setAttribute(name, new THREE.BufferAttribute(twice, a.itemSize));
  }
  const back = index.map(i => i + n);
  turn(back);
  geo.setIndex(index.concat(back));
  return geo;
}

/** a sprite as four points that stay turned to the camera */
export function billboard(sprite: THREE.Sprite) {
  const geo = new THREE.BufferGeometry(),
    at = new THREE.Vector3().setFromMatrixPosition(sprite.matrixWorld),
    size = sprite.getWorldScale(new THREE.Vector3()),
    {rotation} = sprite.material,
    {x, y} = sprite.center,
    off: number[] = [];
  for (const [u, v] of [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ]) {
    const a = (u - x) * size.x,
      b = (v - y) * size.y;
    off.push(a * Math.cos(rotation) - b * Math.sin(rotation), a * Math.sin(rotation) + b * Math.cos(rotation), 0, 1);
  }
  const points = Array.from({length: 4}, () => at.toArray()).flat();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geo.setAttribute('aOff', new THREE.Float32BufferAttribute(off, 4));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  /* its points all lie at its middle: how big it is has to be said */
  geo.boundingSphere = new THREE.Sphere(at, Math.hypot(size.x, size.y) / 2);
  return geo;
}

/** line segments as ribbons a pixel wide */
export function ribbons(lines: THREE.LineSegments) {
  const from = lines.geometry.attributes.position,
    index = lines.geometry.index,
    count = index ? index.count : from.count,
    points: number[] = [],
    off: number[] = [],
    tris: number[] = [],
    ends = [new THREE.Vector3(), new THREE.Vector3()];
  for (let s = 0; s + 1 < count; s += 2) {
    ends.forEach((p, k) => p.fromBufferAttribute(from, index ? index.getX(s + k) : s + k));
    const [a, b] = ends.map(p => p.applyMatrix4(lines.matrixWorld).toArray()),
      n = points.length / 3;
    points.push(...a, ...a, ...b, ...b);
    off.push(...b, 2, ...b, -2, ...a, 2, ...a, -2);
    tris.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geo.setAttribute('aOff', new THREE.Float32BufferAttribute(off, 4));
  geo.setIndex(tris);
  fill(geo, 'normal', 3, [0, 0, 1]);
  fill(geo, 'uv', 2, [0, 0]);
  return facing(geo, THREE.DoubleSide);
}

/** the same shape with far fewer faces, where that cannot be told apart: a finely cut ground, and a small ball */
export function lean(geo: THREE.BufferGeometry, small: () => boolean) {
  const {parameters: p} = geo as THREE.PlaneGeometry & THREE.IcosahedronGeometry;
  if (geo.type === 'IcosahedronGeometry' && p.detail > 0 && small()) return new THREE.IcosahedronGeometry(p.radius, 0);
  if (geo.type !== 'PlaneGeometry' || p.widthSegments < 40 || p.heightSegments < 40) return geo;
  /* every other line of its grid, and both edges */
  const lines = (n: number) => [...Array.from({length: Math.ceil(n / 2)}, (_, i) => i * 2), n],
    across = lines(p.widthSegments),
    down = lines(p.heightSegments),
    index: number[] = [],
    at = (i: number, j: number) => down[j] * (p.widthSegments + 1) + across[i];
  for (let j = 0; j + 1 < down.length; j++)
    for (let i = 0; i + 1 < across.length; i++)
      index.push(at(i, j), at(i, j + 1), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j));
  const coarse = geo.clone();
  coarse.setIndex(index);
  return coarse;
}
