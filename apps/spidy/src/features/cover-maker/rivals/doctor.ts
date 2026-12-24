/* four steel arms spread over the whole sheet, the man in the middle of them */
import * as THREE from 'three';
import {V} from '@/engine/lib/math';
import {makeDoctor} from '@/engine/villains/doctor';
import {makeTentacle} from '@/engine/villains/tentacle';
import type {Rival} from './rival';

/* where each arm leaves his back, which way, where its claw is and where that looks */
const ARMS: [root: number[], out: number[], tip: number[], into: number[]][] = [
  [
    [-0.26, 0.1, -0.4],
    [-0.9, 0.9, -0.2],
    [-2.35, 0.5, 0.7],
    [-0.35, -0.75, 0.7],
  ],
  [
    [0.26, 0.1, -0.4],
    [1, 0.7, -0.2],
    [1.02, 0.35, 0.8],
    [-0.45, 0.45, 0.8],
  ],
  [
    [-0.36, -0.5, -0.4],
    [-1, -0.1, -0.3],
    [-2.2, -1.75, 1],
    [0.35, 0.5, 0.8],
  ],
  [
    [0.36, -0.5, -0.4],
    [1, -0.1, -0.3],
    [0.75, -1.75, 1.1],
    [-0.5, 0.1, 0.85],
  ],
];

export const doctor: Rival = {
  look: [0, 0.55, 0],
  face: [-0.13, 0.16, 0.43],
  high: 4.5,
  up: 9,
  glow: '#ff9a2e',
  key: 0xffe0b8,
  fill: 0x2f4a4a,
  tints: ['Blue', 'Red'],
  homes: ['Dusk', 'Night', 'Noon'],
  noises: ['Snap!'],
  lines: ['Eight limbs and one bad mood', 'So which hand do I shake?', 'I have a hand free for you'],
  make() {
    const g = new THREE.Group(),
      man = makeDoctor(g);
    man.root.rotation.set(0.1, -0.22, 0.05);
    man.head.rotation.set(0.12, -0.2, 0.06);
    man.head.scale.multiplyScalar(1.12);
    man.face(0, 0);
    man.gesture(0, 0.9, 0);
    for (const [root, out, tip, into] of ARMS) {
      const arm = makeTentacle(g, 40);
      arm.thick(1.15);
      arm.set(V(...root), V(...out).normalize(), V(...tip), V(...into).normalize(), 0.95);
    }
    return g;
  },
};
