import * as THREE from 'three';
import {toon} from '@/engine/lib/materials';
import {ink, mesh} from '@/engine/lib/shapes';

/* long suspension bridge over the river, seen from the pier */
export function bridge(scene: THREE.Scene) {
  const g = new THREE.Group();
  g.position.set(0, 0, -372);
  scene.add(g);
  const stone = toon(0xa8674a),
    steel = toon(0x5a5f7c),
    b = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) =>
      ink(mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z, g), 1);
  b(260, 1.1, 8, -190, 13, 0, steel);
  b(260, 0.25, 0.25, -190, 14.6, 4, steel);
  b(260, 0.25, 0.25, -190, 14.6, -4, steel);
  const T = [-112, -232];
  for (const x of T) {
    for (const z of [-4.6, 0, 4.6]) b(4, 40, 1.9, x, 19, z, stone);
    b(4.6, 3, 12.4, x, 39.5, 0, stone);
    b(4.4, 2, 12, x, 26, 0, stone);
    b(6, 8, 14, x, 1, 0, stone);
  }
  const cable = (x: number) =>
    x > T[0]
      ? 15 + 25 * ((x + 62) / (T[0] + 62))
      : x < T[1]
        ? 15 + 25 * Math.max(0, 1 - (T[1] - x) / 60)
        : 16 + 24 * ((x + 172) / 60) ** 2;
  const pts: number[] = [];
  for (const z of [-4.2, 4.2])
    for (let x = -62; x > -292; x -= 4) {
      const a = new THREE.Vector3(x, cable(x), z),
        c = new THREE.Vector3(x - 4, cable(x - 4), z);
      const m = mesh(new THREE.CylinderGeometry(0.22, 0.22, a.distanceTo(c), 5), steel, 0, 0, 0, g);
      m.position.copy(a).add(c).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), c.sub(a).normalize());
      pts.push(x, cable(x), z, x, 13.5, z);
    }
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({color: 0x3c4058})));
}
