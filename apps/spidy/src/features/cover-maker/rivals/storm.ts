/* he gathers it in both hands */
import * as THREE from 'three';
import {makeBolt} from '@/engine/lib/bolt';
import {glow} from '@/engine/lib/canvas';
import {V} from '@/engine/lib/math';
import {makeElectro} from '@/engine/villains/spark';
import type {Rival} from './rival';

export const storm: Rival = {
  look: [0, 0.86, 0],
  face: [-0.08, 0.03, 0.3],
  high: 2.4,
  up: 12,
  glow: '#ffc93c',
  key: 0xfff3c0,
  fill: 0x3a3070,
  tints: ['Blue', 'Red'],
  homes: ['Night', 'Dusk', 'Danger'],
  noises: ['Zzzap!'],
  lines: ['Somebody pays this power bill', 'Good thing I wear rubber soles', 'Every light here is mine'],
  make() {
    const g = new THREE.Group(),
      man = makeElectro(g);
    man.root.rotation.set(0.08, -0.25, 0.03);
    man.chest.rotation.set(0.1, 0.05, 0);
    man.head.rotation.set(0.1, -0.1, 0.08);
    man.armL.to(V(0.5, 0.62, 0.32), V(0.9, -0.7, -0.2));
    man.armR.to(V(-0.68, 0.42, 0.34), V(-0.9, -0.7, -0.2));
    man.armL.curl(0.35);
    man.armR.curl(0.3);
    man.legL.to(V(0.2, -0.9, 0.05), V(0.3, 0, 1));
    man.legR.to(V(-0.2, -0.9, 0.05), V(-0.3, 0, 1));
    man.power(1.2, 0);
    g.updateMatrixWorld(true);
    const lightning = (from: THREE.Vector3, to: THREE.Vector3, wide: number, seed: number, jag = 0.16) =>
      (
        [
          [0x1a1020, 2.4],
          [0xffb400, 1.6],
          [0xfffbe0, 0.7],
        ] as const
      ).forEach(([color, w], i) => {
        const b = makeBolt(g, color, 16, wide * w);
        b.renderOrder = 2 + i;
        b.set(from, to, jag, seed);
      });
    const L = man.armL.end.localToWorld(V(0, -0.1, 0.06)),
      R = man.armR.end.localToWorld(V(0, -0.1, 0.06));
    lightning(R, V(-1.5, 0.95, 0.3), 0.026, 3);
    lightning(R, V(-1.55, 0.1, 0.4), 0.03, 7);
    lightning(R, V(-1.15, -0.75, 0.5), 0.022, 11);
    lightning(L, V(0.75, 1.35, 0.2), 0.022, 5);
    lightning(L, V(0.72, -0.35, 0.4), 0.026, 9);
    lightning(R, L, 0.02, 13, 0.1);
    for (const at of [L, R]) glow(0xffd040, 0.9, 0.9, g).position.copy(at);
    return g;
  },
};
