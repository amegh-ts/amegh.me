import * as THREE from 'three';
import {flat} from '@/engine/lib/materials';

/** a few gulls that circle over the ferry, gliding more than they flap */
export function gulls(parent: THREE.Object3D, count: number) {
  const wing = (s: number) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [0, 0, 0.16, 0, 0, -0.14, s * 0.55, 0.12, 0.02, s * 0.55, 0.12, 0.02, 0, 0, -0.14, s * 1.15, 0.02, -0.2],
        3,
      ),
    );
    return g;
  };
  const white = flat(0xfdf6ea, {side: THREE.DoubleSide}),
    birds = Array.from({length: count}, (_, i) => {
      const o = new THREE.Group(),
        body = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.62, 6).rotateX(Math.PI / 2), white),
        wings = [-1, 1].map(s => new THREE.Mesh(wing(s), white));
      o.add(body, ...wings);
      o.scale.setScalar(0.75 + (i % 3) * 0.12);
      parent.add(o);
      return {o, wings, i};
    });
  return (t: number) =>
    birds.forEach(({o, wings, i}) => {
      const a = t * (0.16 + 0.02 * (i % 3)) + i * 1.7,
        r = 9 + (i % 4) * 2.6;
      o.position.set(
        -2 + Math.cos(a) * r,
        4.6 + (i % 5) * 0.8 + 0.5 * Math.sin(a * 2 + i),
        -26 + Math.sin(a) * r * 0.6,
      );
      o.rotation.set(0, Math.atan2(-Math.sin(a), Math.cos(a) * 0.6), -0.3);
      const flap = Math.max(0, Math.sin(t * 0.7 + i * 2)) * Math.sin(t * 9 + i) * 0.55 + 0.1;
      wings.forEach((w, k) => (w.rotation.z = (k ? 1 : -1) * flap));
    });
}
