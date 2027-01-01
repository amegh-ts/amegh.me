import * as THREE from 'three';
import {smoothstep as ss} from '@/engine/lib/math';

const hash = (x: number, z: number) => {
  const v = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const soft = (x: number, z: number) => {
  const i = Math.floor(x),
    j = Math.floor(z),
    u = ss(0, 1, x - i),
    v = ss(0, 1, z - j),
    row = (k: number) => hash(i, k) + (hash(i + 1, k) - hash(i, k)) * u;
  return row(j) + (row(j + 1) - row(j)) * v;
};
/** hills on hills, -0.5 to 0.5 */
const rough = (x: number, z: number) =>
  soft(x, z) * 0.55 + soft(x * 2.3, z * 2.3) * 0.3 + soft(x * 5.1, z * 5.1) * 0.15 - 0.5;

export interface Shape {
  /** half length, half depth, height */ long: number;
  deep: number;
  high: number;
  seed: number;
  /** width of the sand, as a share of the land */ sand: number;
}
/** height above the water at a point of the land's own frame; below 0 is under water */
export const heightOf =
  ({long, deep, high, seed, sand}: Shape) =>
  (x: number, z: number) => {
    const wide = 1 + 0.55 * rough(x / (long * 0.42) + seed, z / (deep * 0.6) + seed),
      inside = 1 - Math.hypot(x / long, z / deep) / wide;
    if (inside < 0) return inside * high;
    /* a flat beach first, then the slope */
    const hill = ss(sand * 0.7, 0.75, inside);
    return inside * 3 + hill * high * (1 + 0.8 * rough(x / (high * 1.6) + seed, z / (high * 1.6)));
  };

const SAND = new THREE.Color(0xe6c48e),
  WET = new THREE.Color(0xa98659),
  GRASS = new THREE.Color(0x6d8f3c),
  WOOD = new THREE.Color(0x2f5d33),
  ROCK = new THREE.Color(0x8a6a56);

/** ground with sand, grass, forest floor and bare rock where it is steep */
export function land(shape: Shape, fine: number) {
  const height = heightOf(shape),
    geo = new THREE.PlaneGeometry(shape.long * 3, shape.deep * 3, fine, Math.round(fine * 0.6)).rotateX(-Math.PI / 2),
    pos = geo.attributes.position,
    colors: number[] = [],
    c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      h = height(x, z),
      steep = Math.hypot(height(x + 0.8, z) - h, height(x, z + 0.8) - h) / 0.8;
    pos.setY(i, Math.max(-1.5, h));
    c.copy(WET).lerp(SAND, ss(0.05, 0.35, h));
    c.lerp(GRASS, ss(0.9, 1.5, h)).lerp(WOOD, ss(1.6, 3.2, h) * 0.8);
    c.lerp(ROCK, ss(0.75, 1.3, steep) * ss(0.6, 1.4, h));
    c.multiplyScalar(0.86 + 0.28 * hash(i, 3));
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return {geo, height};
}

/** the waterline all the way round, as distances from the middle */
export const waterline = (height: (x: number, z: number) => number, far: number, n = 120) =>
  Array.from({length: n}, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    let r = far;
    while (r > 0.5 && height(Math.sin(a) * r, Math.cos(a) * r) < 0.02) r -= far / 160;
    return [a, r];
  });
