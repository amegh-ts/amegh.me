/* the glider banks over the roofs, a bomb is ready to go */
import * as THREE from 'three';
import {V} from '@/engine/lib/math';
import {makeGlider} from '@/engine/villains/glider';
import {makePumpkin, makeRider} from '@/engine/villains/rider';
import {glow} from '@/engine/lib/canvas';
import type {Rival} from './rival';

export const goblin: Rival = {
  look: [0, 1.4, 0],
  face: [-0.4, -0.06, 0.34],
  high: 3.2,
  up: -4,
  glow: '#8fe04a',
  key: 0xfff0d0,
  fill: 0x4a2a70,
  tints: ['Red', 'Gold'],
  homes: ['Night', 'Dusk', 'Spray wall'],
  noises: ['Krakoom!'],
  extras: ['Pumpkin bombs'],
  lines: ['Trick first, treat never', 'Halloween was weeks ago!', 'Catch, little spider!'],
  make() {
    const g = new THREE.Group(),
      glider = makeGlider(g),
      man = makeRider(g);
    glider.burn(0.3, 1);
    glider.flap(0.12);
    man.root.position.set(0, 0.8, -0.05);
    man.root.rotation.set(0.2, -0.35, 0);
    man.chest.rotation.set(0.12, -0.05, 0.05);
    man.head.rotation.set(-0.12, 0.05, -0.1);
    man.face(1, 0);
    man.cap(0.4, 0.5);
    man.armR.to(V(-0.62, 0.78, 0.12), V(-1, -0.4, -0.3));
    man.armL.to(V(0.62, 0.3, 0.3), V(0.8, -0.5, -0.5));
    man.armR.curl(0.3);
    man.armL.curl(0.55);
    man.legL.plant(V(0.1, 0.17, 0.33), V(0.75, 0.1, 1), 0.5);
    man.legR.plant(V(-0.1, 0.17, -0.33), V(-0.75, 0.1, 0.8), -0.75);
    g.updateMatrixWorld(true);
    const bomb = makePumpkin(g, 0.2);
    man.armR.end.localToWorld(bomb.position.set(0, -0.24, 0.06));
    bomb.rotation.set(0.1, -0.1, 0.12);
    glow(0xffa030, 1.1, 0.7, g).position.copy(bomb.position);
    g.rotation.set(0.3, -0.35, 0.17);
    return g;
  },
};
