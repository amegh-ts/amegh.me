import * as THREE from 'three';
import {toon} from '@/engine/lib/materials';
import {V} from '@/engine/lib/math';
import {NARROW, box, label} from '@/engine/lib/props';
import {ink, mesh} from '@/engine/lib/shapes';

/* a steel beam slung over the avenue, with a sign under it */
export function beam(g: THREE.Group, yaw: number) {
  const b = new THREE.Group();
  b.rotation.y = yaw;
  g.add(b);
  const steel = 0xc8202c,
    X = 3.6,
    SX = NARROW ? 0.7 : 1.9;
  box(8.4, 0.12, 1.05, steel, 0, -0.06, 0, b, 1.4);
  box(8.4, 0.42, 0.2, steel, 0, -0.33, 0, b, 1);
  box(8.4, 0.12, 1.05, steel, 0, -0.6, 0, b, 1.4);
  for (const x of [-3.9, -2.6, -1.3, 0, 1.3, 2.6, 3.9]) box(0.08, 0.42, 0.9, 0x8c1420, x, -0.33, 0, b, 0.6);
  const rope = (p: THREE.Vector3, q: THREE.Vector3, r: number) => {
    const m = ink(mesh(new THREE.CylinderGeometry(r, r, p.distanceTo(q), 7), toon(0x4a4a58), 0, 0, 0, b), 0.8);
    m.position.copy(p).add(q).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(V(0, 1, 0), q.clone().sub(p).normalize());
  };
  const top = V(0, 9.5, -0.35);
  for (const s of [-1, 1]) {
    rope(V(s * X, 0, -0.35), top, 0.045);
    box(0.3, 0.34, 1.2, 0x4a4a58, s * X, -0.33, 0, b, 0.8);
  }
  rope(top, V(0, 46, -0.35), 0.07);
  ink(mesh(new THREE.TorusGeometry(0.26, 0.08, 8, 18), toon(0xfff5e1), 0, 9.6, -0.35, b), 1);
  for (const s of [-1, 1]) rope(V(SX + s * 1.1, -0.66, 0), V(SX + s * 1.1, -1.35, 0), 0.03);
  const l = label('BOOK A SESSION', 3, '#1b1820', '#fff5e1');
  l.position.set(SX, -1.8, 0.06);
  b.add(l);
}
