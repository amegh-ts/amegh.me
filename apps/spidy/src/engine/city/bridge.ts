import * as THREE from 'three/webgpu';
import {toon} from '@/engine/lib/materials';
import {joined, place, still, type Part} from '@/engine/lib/merge';

/* long suspension bridge over the river, seen from the pier */
export function bridge(scene: THREE.Scene) {
  const g = new THREE.Group();
  g.position.set(0, 0, -372);
  scene.add(g);
  const STONE = 0xa8674a,
    STEEL = 0x5a5f7c,
    /* deck, towers and cables never move: one shape */
    parts: Part[] = [],
    b = (w: number, h: number, d: number, x: number, y: number, z: number, color: number) =>
      parts.push({geo: new THREE.BoxGeometry(w, h, d).translate(x, y, z), color, ink: 1});
  b(260, 1.1, 8, -190, 13, 0, STEEL);
  b(260, 0.25, 0.25, -190, 14.6, 4, STEEL);
  b(260, 0.25, 0.25, -190, 14.6, -4, STEEL);
  const T = [-112, -232];
  for (const x of T) {
    for (const z of [-4.6, 0, 4.6]) b(4, 40, 1.9, x, 19, z, STONE);
    b(4.6, 3, 12.4, x, 39.5, 0, STONE);
    b(4.4, 2, 12, x, 26, 0, STONE);
    b(6, 8, 14, x, 1, 0, STONE);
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
      const mid = a.clone().add(c).multiplyScalar(0.5),
        long = a.distanceTo(c),
        turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), c.sub(a).normalize());
      parts.push({
        geo: new THREE.CylinderGeometry(0.22, 0.22, long, 5).applyQuaternion(turn).translate(mid.x, mid.y, mid.z),
        color: STEEL,
      });
      pts.push(x, cable(x), z, x, 13.5, z);
    }
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({color: 0x3c4058})));
  place(g, joined(parts), toon(0xffffff, {vertexColors: true, surface: 'metal'} as Parameters<typeof toon>[1]), true);
  still(g);
}
