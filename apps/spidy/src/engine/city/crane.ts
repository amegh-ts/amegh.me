import type {Leg} from '@/engine/flight/leg';
import * as THREE from 'three';
import {toon} from '@/engine/lib/materials';
import {box} from '@/engine/lib/props';
import {ink, mesh} from '@/engine/lib/shapes';

/* cranes that carry the swing anchors, so every thread is tied to something */
export function crane(scene: THREE.Scene, leg: Leg, n: number) {
  const g = new THREE.Group(),
    an = leg.anchors[n],
    s = leg.sides[n];
  scene.add(g);
  g.position.set(an.x, 0, an.z);
  g.rotation.y = Math.atan2(-leg.left.z * s, leg.left.x * s);
  const steel = toon(0xb8202c),
    X = 9,
    H = an.y + 0.9;
  for (const x of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) box(0.16, H + 3, 0.16, steel, X + x, H / 2 - 1, z, g, 1);
  for (let y = 1.5; y < H; y += 2.2) {
    box(1.1, 0.1, 0.1, steel, X, y, 0.5, g, 0.7);
    const d = box(0.08, 2.3, 0.08, steel, X, y + 1.1, 0.5, g, 0.7);
    d.rotation.z = ((y / 2.2) | 0) % 2 ? 0.45 : -0.45;
  }
  box(X + 5, 0.18, 0.18, steel, X / 2 + 1.5, H, -0.35, g, 1);
  box(X + 5, 0.18, 0.18, steel, X / 2 + 1.5, H, 0.35, g, 1);
  box(X + 3, 0.14, 0.14, steel, X / 2 + 1, H + 1.1, 0, g, 1);
  for (let x = 0; x < X + 3; x += 1.5) {
    const d = box(0.07, 1.5, 0.07, steel, x, H + 0.55, 0, g, 0.6);
    d.rotation.z = (x / 1.5) % 2 ? 0.75 : -0.75;
  }
  box(1.5, 1.3, 1.3, 0x1b1820, X, H - 0.8, 0, g);
  box(1.4, 1.2, 1.2, 0x56607c, X + 3.8, H - 0.5, 0, g);
  box(0.5, 0.6, 0.9, 0x1b1820, 0, H - 0.45, 0, g);
  ink(mesh(new THREE.TorusGeometry(0.24, 0.07, 8, 18), toon(0xc8202c), 0, H - 0.9, 0, g));
  return g;
}
