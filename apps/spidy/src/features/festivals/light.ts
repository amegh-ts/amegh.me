/* what gives light in the dressings: clay lamps and their flames, little glass bulbs, and the cable they hang on */
import * as THREE from 'three';
import {v} from './shapes';

/** where the wick burns: how high over the foot of a lamp, and how far out in its spout */
export const WICK = 0.062,
  SPOUT = 0.068;

/** a chirath, 9 cm across: thrown on a wheel, its lip pinched into a spout for the wick, oil standing in it */
export function chirath(round: number) {
  const profile = [
      /* outside, up */ [0.0, 0],
      [0.038, 0],
      [0.045, 0.006],
      [0.068, 0.026],
      [0.08, 0.052],
      /* the lip */ [0.077, 0.057],
      [0.07, 0.052],
      /* inside, down to the oil */ [0.062, 0.041],
      [0.0, 0.041],
    ],
    g = new THREE.LatheGeometry(
      profile.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y)),
      round,
    ).toNonIndexed(),
    p = g.attributes.position,
    color = new Float32Array(p.count * 3),
    c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      r = Math.hypot(x, z),
      /* the pinch, toward +z */
      pinch = Math.pow(Math.max(0, z / Math.max(0.001, r)), 10) * (y / 0.057) * Math.min(1, r / 0.05);
    p.setXYZ(i, x * (1 - 0.35 * pinch), y + pinch * 0.004, z * (1 + 0.32 * pinch));
    const oil = y > 0.0405 && y < 0.0415 && r < 0.0625;
    if (oil) c.set(0x3a2408);
    else {
      c.set(0xb2603a).multiplyScalar(0.72 + (y / 0.057) * 0.4);
      /* turning marks, and soot where the flame licks the lip */
      c.multiplyScalar(1 + 0.07 * Math.sin(y * 900));
      if (pinch > 0.35) c.multiplyScalar(0.35);
    }
    c.toArray(color, i * 3);
  }
  g.deleteAttribute('uv');
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  return g;
}

/** a flame from the wick up: a blue foot, a dark heart round the wick, a pale body, an orange tip drawn out thin */
export function flameShape() {
  const rings: [number, number, number][] = [
      [0.001, -0.004, 0x2a2018],
      [0.008, 0.002, 0x3a55ff],
      [0.0135, 0.012, 0xc89a60],
      [0.016, 0.024, 0xffe9a8],
      [0.0145, 0.038, 0xfff2c8],
      [0.0095, 0.056, 0xffd050],
      [0.0045, 0.074, 0xff9a26],
      [0.0006, 0.092, 0xff6a10],
    ],
    geo = new THREE.LatheGeometry(
      rings.map(([r, y]) => new THREE.Vector2(r, y)),
      9,
    ),
    colors = new Float32Array(geo.attributes.position.count * 3),
    c = new THREE.Color();
  for (let i = 0; i < geo.attributes.position.count; i++) c.set(rings[i % rings.length][2]).toArray(colors, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/** a small coloured bulb hanging in its holder: the glass white, for each copy to colour, the holder nearly black.
 * `r`: how thick. The top of the holder is 0.06 over the origin, where the wire is */
export function bulbShape(r: number, round: number) {
  const top = 0.062,
    glass = [
      [r * 0.55, top - r * 0.75],
      [r * 0.95, top - r * 1.35],
      [r * 1.0, top - r * 1.9],
      [r * 0.78, top - r * 2.6],
      [r * 0.36, top - r * 3.15],
      [0.0006, top - r * 3.35],
    ],
    cap = [
      [0.0006, top],
      [r * 0.5, top],
      [r * 0.62, top - r * 0.3],
      [r * 0.6, top - r * 0.85],
    ],
    parts = [cap, glass].map((line, i) => {
      const g = new THREE.LatheGeometry(
          /* from the foot up, so that the outside is the front */
          [...line].reverse().map(([x, y]) => new THREE.Vector2(x, y)),
          round,
        ).toNonIndexed(),
        n = g.attributes.position.count,
        color = new Float32Array(n * 3).fill(i ? 1 : 0.012);
      g.setAttribute('color', new THREE.BufferAttribute(color, 3));
      return g;
    });
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) {
    const a = parts.flatMap(g => [...(g.attributes[name].array as Float32Array)]);
    out.setAttribute(name, new THREE.Float32BufferAttribute(a, 3));
  }
  return out;
}

/** thin round cable along the pieces of wire that begin at `from`, swaying as they do */
export function cable(points: THREE.Vector3[], sway: number[], from: number[], r = 0.011) {
  const pos: number[] = [],
    swing: number[] = [],
    way = v(0, 0, 0),
    side = v(0, 0, 0),
    up = v(0, 0, 0),
    p = v(0, 0, 0),
    SIDES = 4;
  for (const i of from) {
    const ends = [points[i], points[i + 1]];
    way.copy(ends[1]).sub(ends[0]).normalize();
    side.set(way.z, 0, -way.x);
    if (side.lengthSq() < 0.001) side.set(1, 0, 0);
    side.normalize();
    up.crossVectors(way, side);
    const put = (end: number, k: number) => {
      const a = (k / SIDES) * Math.PI * 2;
      p.copy(ends[end])
        .addScaledVector(side, Math.cos(a) * r)
        .addScaledVector(up, Math.sin(a) * r);
      pos.push(p.x, p.y, p.z);
      for (let n = 0; n < 4; n++) swing.push(sway[(i + end) * 4 + n]);
    };
    for (let k = 0; k < SIDES; k++) {
      put(0, k);
      put(1, k);
      put(1, k + 1);
      put(0, k);
      put(1, k + 1);
      put(0, k + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aSway', new THREE.Float32BufferAttribute(swing, 4));
  return g;
}
