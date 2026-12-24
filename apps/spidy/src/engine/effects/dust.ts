import * as THREE from 'three';
import {toon} from '@/engine/lib/materials';
import {rnd} from '@/engine/lib/random';
import {ink, mesh} from '@/engine/lib/shapes';

/* ring of dust kicked up by a landing */
export function makeDust(scene: THREE.Scene) {
  const geo = new THREE.IcosahedronGeometry(1, 1),
    m = toon(0xe9c9b8),
    p = Array.from({length: 14}, (_, i) => {
      const o = ink(mesh(geo, m, 0, 0, 0, scene), 1);
      o.visible = false;
      return {o, a: (i / 14) * 6.283 + rnd(0.3), r: rnd(0.8, 1.3)};
    });
  return {
    update(s: number, c: THREE.Vector3, hip: number) {
      p.forEach(({o, a, r}) => {
        const f = s / 0.6;
        o.visible = f < 1;
        if (f >= 1) return;
        const e = 1 - (1 - f) ** 3,
          d = 0.6 + 1.5 * e * r;
        o.position.set(c.x + Math.cos(a) * d, c.y - hip + 0.12 + 0.35 * e * r, c.z + Math.sin(a) * d);
        {
          const k = 0.13 * r * Math.sin(Math.PI * Math.min(1, 0.18 + f * 0.82));
          o.scale.set(k * 1.5, k * 0.62, k * 1.5);
        }
      });
    },
  };
}
