/* the ground of headland, hills and spit: the same shape, with a damp edge, drier and greener ground above it */
import * as THREE from 'three';
import {smoothstep as ss} from '@/engine/lib/math';
import {heightOf, type Shape} from '@/stops/travalet/coast/land';

export {heightOf, waterline, type Shape} from '@/stops/travalet/coast/land';

const SAND = new THREE.Color(0xcdb088),
  DRY = new THREE.Color(0xdcc49c),
  WET = new THREE.Color(0x6e583c),
  GRASS = new THREE.Color(0x66782f),
  BRUSH = new THREE.Color(0x44602a),
  WOOD = new THREE.Color(0x23401f),
  SOIL = new THREE.Color(0x6e4a30),
  ROCK = new THREE.Color(0x77706a);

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

export function land(shape: Shape, fine: number) {
  const height = heightOf(shape),
    cells = Math.round(fine * 1.1),
    geo = new THREE.PlaneGeometry(shape.long * 3, shape.deep * 3, cells, Math.round(cells * 0.6)).rotateX(-Math.PI / 2),
    pos = geo.attributes.position,
    colors: number[] = [],
    c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      h = height(x, z),
      steep = Math.hypot(height(x + 0.8, z) - h, height(x, z + 0.8) - h) / 0.8,
      broad = soft(x * 0.23 + shape.seed, z * 0.23),
      close = soft(x * 0.9, z * 0.9 + shape.seed);
    pos.setY(i, Math.max(-1.5, h));
    /* wet sand darkest at the water, a ragged tide mark, then dry */
    c.copy(WET).lerp(SAND, ss(0.08, 0.32, h + (close - 0.5) * 0.14));
    c.lerp(DRY, ss(0.45, 0.8, h));
    c.lerp(GRASS, ss(0.85, 1.6, h + (broad - 0.5) * 1.1));
    c.lerp(BRUSH, ss(0.42, 0.66, close) * ss(1.1, 2.2, h));
    c.lerp(WOOD, ss(1.6, 3.4, h + (broad - 0.5) * 3) * 0.85);
    c.lerp(SOIL, ss(0.6, 1.1, steep) * ss(0.55, 0.75, broad));
    c.lerp(ROCK, ss(0.8, 1.35, steep) * ss(0.6, 1.4, h));
    c.multiplyScalar(0.8 + 0.3 * close + 0.12 * hash(i, 3));
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return {geo, height};
}
