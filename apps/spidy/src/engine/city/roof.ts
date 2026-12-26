import type {Vec3} from '@/engine/lib/math';
import type {Lot} from './layout';
import * as THREE from 'three';
import {flat, toon} from '@/engine/lib/materials';
import {joined, place, still, type Part} from '@/engine/lib/merge';
import {mesh} from '@/engine/lib/shapes';

/* roof dressing for a stop */
export function roof(scene: THREE.Scene, l: Lot, y: number, ledge: Vec3 | null, color = 0x8d7f86) {
  const g = new THREE.Group();
  g.position.set(l.x, y, l.z);
  scene.add(g);
  /* none of it moves: it is painted and joined into one shape */
  const parts: Part[] = [];
  const b = (w: number, h: number, d: number, x: number, yy: number, z: number, c: number) =>
    parts.push({geo: new THREE.BoxGeometry(w, h, d).translate(x, yy, z), color: c, ink: 1.2});
  b(l.w + 0.5, 0.3, l.d + 0.5, 0, -0.15, 0, color);
  for (const s of [-1, 1]) {
    b(0.4, 0.5, l.d + 0.5, s * (l.w / 2 + 0.05), 0.25, 0, 0xd9c6a4);
    b(l.w + 0.5, 0.5, 0.4, 0, 0.25, s * (l.d / 2 + 0.05), 0xd9c6a4);
  }
  if (ledge) {
    b(2.6, 0.5, 2.6, ledge[0] - l.x, 0.25, ledge[2] - l.z, 0xd9c6a4);
    b(2.9, 0.3, 2.9, ledge[0] - l.x, -0.15, ledge[2] - l.z, 0xb9a27e);
  }
  const c = (r: number, h: number, x: number, y: number, z: number, k: number) =>
      parts.push({geo: new THREE.CylinderGeometry(r, r, h, 12).translate(x, y, z), color: k, ink: 1.1}),
    s = l.side;
  /* back corners stay clear of the hero and the camera */
  b(3, 2.6, 2.6, s * 5.6, 1.3, -4.8, 0x9c5f45);
  b(1.1, 1.9, 0.1, s * 5.6, 0.95, -3.46, 0x2f5f63);
  b(3.3, 0.2, 2.9, s * 5.6, 2.7, -4.8, 0xd9c6a4);
  for (const [x, z] of [
    [1.6, -5.6],
    [2.7, -5.6],
  ]) {
    c(0.2, 1.3, s * x, 0.65, z, 0xa9adba);
    c(0.32, 0.22, s * x, 1.4, z, 0x4a4a58);
  }
  b(1.7, 1, 1.4, s * 6, 0.5, 4.6, 0xa9adba);
  b(1.2, 0.1, 1, s * 6, 1.05, 4.6, 0x4a4a58);
  place(g, joined(parts), toon(0xffffff, {vertexColors: true}));
  /* the seams in the floor */
  const seams: Part[] = [];
  for (const z of [-2.3, 2.3]) seams.push({geo: new THREE.BoxGeometry(l.w - 0.6, 0.02, 0.08).translate(0, 0.012, z)});
  for (const x of [-4, 0, 4]) seams.push({geo: new THREE.BoxGeometry(0.08, 0.02, l.d - 0.6).translate(x, 0.012, 0)});
  mesh(joined(seams).body, flat(0x655b66), 0, 0, 0, g);
  still(g);
  return g;
}
