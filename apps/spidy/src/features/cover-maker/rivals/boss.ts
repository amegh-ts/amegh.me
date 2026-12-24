/* he owns the avenue: a wall of black cloth with a small head and a good tie */
import * as THREE from 'three';
import {patch} from '@/engine/lib/brawler';
import {flat, toon} from '@/engine/lib/materials';
import {im, loft, mesh} from '@/engine/lib/shapes';
import type {Rival} from './rival';

const DOUBLE = {side: THREE.DoubleSide};

export const boss: Rival = {
  look: [0, 1.45, 0],
  face: [0, 0.22, 0.45],
  high: 4.7,
  up: 8,
  glow: '#ff4d5e',
  key: 0xffe6da,
  fill: 0x3a2048,
  tints: ['Gold', 'Blue'],
  homes: ['Dusk', 'Night', 'Dawn'],
  lines: ['He owns every street but one', 'Nice tie. Can I web it?', 'This avenue belongs to me'],
  make() {
    const g = new THREE.Group(),
      cloth = toon(0x262236, {rim: 0.8, rimColor: 0xff8a94}),
      lapel = toon(0x3a3450, {rim: 0.4, rimColor: 0xffa0a8, ...DOUBLE}),
      shirt = toon(0xfff5ea, DOUBLE),
      tie = toon(0xb21a36, DOUBLE),
      skin = toon(0xf0bda0, {rim: 0.4, rimColor: 0xffe8dc}),
      ink = flat(0x1a1020, DOUBLE),
      gold = toon(0xffc84a, {rim: 0.5, rimColor: 0xffffff});
    const trunk = loft(
      [
        [-2.4, 0.95, 0.75],
        [-1.4, 1.2, 0.98],
        [-0.6, 1.38, 1.1],
        [0.2, 1.5, 1.05],
        [0.85, 1.42, 0.9],
        [1.25, 1.05, 0.7],
        [1.48, 0.5, 0.42],
      ],
      {pow: 2.2, n: 44},
    );
    im(trunk, cloth, 0, 0, 0, g, 1.2);
    patch(
      trunk,
      [
        [-0.3, 1.3],
        [0.3, 1.3],
        [0.26, 0.9],
        [0.16, 0.3],
        [0, -0.45],
        [-0.16, 0.3],
        [-0.26, 0.9],
      ],
      shirt,
      g,
      0.03,
    );
    patch(
      trunk,
      [
        [-0.07, 1.12],
        [0.07, 1.12],
        [0.055, 0.98],
        [0.11, 0.1],
        [0, -0.2],
        [-0.11, 0.1],
        [-0.055, 0.98],
      ],
      tie,
      g,
      0.06,
    );
    for (const s of [-1, 1]) {
      patch(
        trunk,
        [
          [s * 0.3, 1.36],
          [s * 0.55, 1.22],
          [s * 0.62, 0.86],
          [s * 0.5, 0.82],
          [s * 0.56, 0.68],
          [s * 0.02, -0.62],
          [s * 0.0, -0.4],
          [s * 0.17, 0.4],
          [s * 0.25, 0.95],
        ],
        lapel,
        g,
        0.07,
      );
      /* sleeves like tree trunks, hands folded over the head of a cane */
      const arm = new THREE.Group();
      arm.position.set(s * 1.38, 0.72, 0.05);
      arm.rotation.set(-0.35, 0, s * 0.18);
      g.add(arm);
      im(new THREE.SphereGeometry(0.52, 22, 16), cloth, 0, 0, 0, arm, 1.1);
      im(
        loft([
          [-1.15, 0.36, 0.36],
          [-0.5, 0.46, 0.46],
          [0, 0.5, 0.5],
        ]),
        cloth,
        0,
        0,
        0,
        arm,
        1.1,
      );
      const fore = new THREE.Group();
      fore.position.y = -1.1;
      fore.rotation.set(-1.15, 0, -s * 0.95, 'YXZ');
      arm.add(fore);
      im(
        loft([
          [-0.95, 0.25, 0.25],
          [-0.4, 0.34, 0.34],
          [0.1, 0.36, 0.36],
        ]),
        cloth,
        0,
        0,
        0,
        fore,
        1.1,
      );
      im(
        loft([
          [-1.03, 0.22, 0.22],
          [-0.93, 0.23, 0.23],
        ]),
        shirt,
        0,
        0,
        0,
        fore,
        0.8,
      );
      im(new THREE.SphereGeometry(0.25, 16, 12), skin, 0, -1.2, 0, fore, 0.9).scale.set(1, 1.05, 0.85);
      for (let i = 0; i < 4; i++)
        im(new THREE.CapsuleGeometry(0.068, 0.15, 4, 9), skin, (i - 1.5) * 0.115, -1.37, 0.12, fore, 0.7).rotation.x =
          -0.9;
      im(new THREE.TorusGeometry(0.075, 0.022, 8, 16), gold, s * 0.06, -1.33, 0.1, fore, 0.5).rotation.x = 0.7;
    }
    /* the head sits low between the shoulders, chin on the collar */
    const head = new THREE.Group();
    head.position.set(0, 1.42, 0.42);
    head.rotation.set(0.1, -0.12, 0.04);
    head.scale.setScalar(1.12);
    g.add(head);
    const skull = loft(
      [
        [-0.2, 0.25, 0.2, 0, 0.06],
        [-0.08, 0.35, 0.3, 0, 0.04],
        [0.08, 0.335, 0.32, 0, 0.02],
        [0.25, 0.27, 0.29],
        [0.4, 0.2, 0.22],
        [0.48, 0.1, 0.12],
      ],
      {n: 34},
    );
    im(skull, skin, 0, 0, 0, head, 1);
    for (const s of [-1, 1]) {
      im(new THREE.SphereGeometry(0.07, 12, 9), skin, s * 0.32, 0.14, -0.02, head, 0.7).scale.set(0.5, 1.1, 0.8);
      patch(
        skull,
        [
          [s * 0.16, 0.18],
          [s * 0.55, 0.205],
          [s * 0.5, 0.15],
          [s * 0.22, 0.145],
        ],
        flat(0xfff8f0, DOUBLE),
        head,
        0.012,
      );
      mesh(new THREE.CircleGeometry(0.018, 12), ink, 0, 0, 0, head).position.copy(
        skull.userData.at(s * 0.32, 0.168, 0.022),
      );
      const brow = im(new THREE.CapsuleGeometry(0.03, 0.16, 4, 9), skin, s * 0.115, 0.222, 0.315, head, 0.8);
      brow.rotation.set(0, s * 0.35, Math.PI / 2 + s * 0.35);
      patch(
        skull,
        [
          [s * 0.1, 0.205],
          [s * 0.56, 0.262],
          [s * 0.58, 0.235],
          [s * 0.12, 0.178],
        ],
        ink,
        head,
        0.035,
      );
    }
    im(new THREE.SphereGeometry(0.055, 12, 9), skin, 0, 0.09, 0.36, head, 0.7).scale.set(1.1, 0.9, 0.9);
    const smirk: [number, number][] = [
      [-0.42, -0.025],
      [-0.2, -0.05],
      [0.05, -0.052],
      [0.32, -0.03],
      [0.52, 0.025],
      [0.34, -0.055],
      [0.05, -0.08],
      [-0.22, -0.072],
    ];
    patch(skull, smirk, ink, head, 0.01);
    return g;
  },
};
