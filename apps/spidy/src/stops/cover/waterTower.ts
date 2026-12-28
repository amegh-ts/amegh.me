import * as THREE from 'three';
import {flat, toon} from '@/engine/lib/materials';
import {box, cyl} from '@/engine/lib/props';
import {ink, mesh} from '@/engine/lib/shapes';

export function waterTower(g: THREE.Group) {
  cyl(1.55, 1.55, 0.22, 0x2c2730, 0, -0.11, 0, g, 28);
  mesh(new THREE.CircleGeometry(1.3, 28), toon(0x3d3640), 0, 0.004, 0, g).rotation.x = -Math.PI / 2;
  for (const [r, c] of [
    [1.42, 0xc8202c],
    [0.62, 0x8a8088],
  ])
    mesh(new THREE.RingGeometry(r - 0.06, r, 40), flat(c), 0, 0.008, 0, g).rotation.x = -Math.PI / 2;
  cyl(0.3, 0.3, 0.1, 0x0d0b1a, -0.85, 0.05, -0.55, g, 14);
  cyl(1.45, 1.4, 2.3, 0x9a6240, 0, -1.37, 0, g, 28);
  for (const y of [-0.55, -1.4, -2.25])
    ink(mesh(new THREE.TorusGeometry(1.46, 0.07, 6, 40), toon(0x3a3140), 0, y, 0, g)).rotation.x = Math.PI / 2;
  for (const x of [-0.22, 0.22]) box(0.05, 3, 0.05, 0xfff5e1, x, -1.4, 1.52, g, 0.8);
  for (let y = -2.8; y < 0; y += 0.34) box(0.48, 0.04, 0.04, 0xfff5e1, 0, y, 1.52, g, 0.6);
  cyl(1.65, 1.65, 0.22, 0x0d0b1a, 0, -2.63, 0, g, 28);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.6,
      x = Math.cos(a) * 1.15,
      z = Math.sin(a) * 1.15;
    box(0.2, 2.9, 0.2, 0x0d0b1a, x, -4.15, z, g, 1);
  }
}
