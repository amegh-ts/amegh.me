/* a strip of sand just off the jetty, for what has to stand on land at the bay. In the stop's own frame the jetty is at
 * y 0 and the sea 2.4 below it */
import * as THREE from 'three';
import {makeRandom} from '@/engine/lib/random';
import type {Stage, Zone} from './stage';

export const SEA = -2.4,
  SAND_TOP = -1.5;

/* out from the middle: how far (share of the radius), how high, what color */
const ROWS: [number, number, number][] = [
  [0, SAND_TOP + 0.06, 0xe6c48e],
  [0.55, SAND_TOP, 0xe9c993],
  [0.85, SAND_TOP - 0.14, 0xdfbb84],
  [1, SEA + 0.3, 0xa98659],
  [1.18, SEA - 0.5, 0x8d7150],
];

/** an uneven oval of sand, `rx` by `rz` units from its middle, in a stop's own frame */
export function sandbank(stage: Stage, key: Zone, frame: THREE.Matrix4, x: number, z: number, rx: number, rz: number) {
  const rnd = makeRandom(Math.round(x * 13 + z * 7) + 400),
    n = 28,
    wave = Array.from({length: n}, () => rnd(0.86, 1.14)),
    point = (row: number, i: number) => {
      const [out, y] = ROWS[row],
        a = (i / n) * Math.PI * 2,
        w = wave[i % n];
      return [x + Math.cos(a) * rx * out * w, y + (row && row < 3 ? (w - 1) * 0.2 : 0), z + Math.sin(a) * rz * out * w];
    },
    color = new THREE.Color();
  const pos: number[] = [],
    col: number[] = [],
    push = (row: number, i: number) => {
      pos.push(...point(row, i));
      color.set(ROWS[row][2]).multiplyScalar(0.93 + ((i * 7 + row * 3) % 5) * 0.03);
      col.push(color.r, color.g, color.b);
    };
  for (let r = 0; r + 1 < ROWS.length; r++)
    for (let i = 0; i < n; i++) {
      push(r, i);
      push(r + 1, i + 1);
      push(r + 1, i);
      if (!r) continue;
      push(r, i);
      push(r, i + 1);
      push(r + 1, i + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  stage.soft(key, g, frame);
}
