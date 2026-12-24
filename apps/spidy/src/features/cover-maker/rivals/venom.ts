/* the black suit with somebody worse inside: jagged white eyes, far too many teeth, a tongue */
import * as THREE from 'three';
import {makeBrawler, patch} from '@/engine/lib/brawler';
import {flat, toon} from '@/engine/lib/materials';
import {V} from '@/engine/lib/math';
import {im, loft} from '@/engine/lib/shapes';
import type {Rival} from './rival';

const SKULL = [
  [-0.09, 0.05, 0.055, 0, 0.075],
  [-0.03, 0.1, 0.11, 0, 0.05],
  [0.06, 0.135, 0.14, 0, 0.025],
  [0.17, 0.142, 0.145, 0, 0.005],
  [0.27, 0.122, 0.128],
  [0.35, 0.06, 0.068],
];
type Corner = [number, number];

export const venom: Rival = {
  look: [0, 0.94, 0],
  face: [-0.13, 0, 0.36],
  high: 2.4,
  up: 10,
  glow: '#7f8cff',
  key: 0xdfe6ff,
  fill: 0x2a2450,
  tints: ['Gold', 'Red'],
  homes: ['Night', 'Spray wall', 'Great web'],
  lines: ['It wears the wrong colours', 'That suit never fit me either', 'You left something behind'],
  make() {
    const g = new THREE.Group(),
      black = toon(0x1b1826, {rim: 1, rimColor: 0xaebcff}),
      white = flat(0xf6f7ff, {side: THREE.DoubleSide}),
      gum = flat(0x7a1026, {side: THREE.DoubleSide}),
      tooth = toon(0xfff8e4),
      wet = toon(0xe0334a, {rim: 0.6, rimColor: 0xffc0c8});
    const man = makeBrawler(g, {
        chest: black,
        hips: black,
        shoulder: black,
        arm: black,
        glove: black,
        leg: black,
        boot: black,
      }),
      {head, chest, torso, root} = man;
    root.scale.set(1.22, 1.04, 1.2);
    root.rotation.set(0.22, -0.2, 0.04);
    chest.rotation.set(0.12, 0, 0);
    for (const s of [-1, 1]) im(new THREE.SphereGeometry(0.15, 16, 12), black, s * 0.29, 0.5, -0.01, chest, 0.9);

    /* the spider over his whole chest */
    patch(
      torso,
      [
        [0, 0.52],
        [0.16, 0.44],
        [0.1, 0.36],
        [0.2, 0.24],
        [0, 0.04],
        [-0.2, 0.24],
        [-0.1, 0.36],
        [-0.16, 0.44],
      ],
      white,
      chest,
      0.062,
    );
    for (const s of [-1, 1])
      for (const [from, mid, to] of [
        [0.44, 0.52, 0.47],
        [0.38, 0.4, 0.33],
        [0.32, 0.28, 0.17],
        [0.26, 0.17, 0.02],
      ])
        patch(
          torso,
          [
            [s * 0.05, from + 0.02],
            [s * 0.5, mid + 0.022],
            [s * 1.2, to],
            [s * 0.5, mid - 0.016],
            [s * 0.05, from - 0.02],
          ],
          white,
          chest,
          0.062,
        );

    head.scale.setScalar(1.42);
    head.position.z += 0.05;
    head.rotation.set(0.02, -0.12, 0.1);
    const skull = loft(SKULL, {n: 34});
    im(skull, black, 0, 0, 0, head, 0.9);
    for (const s of [-1, 1]) {
      const eye: Corner[] = [
        [s * 0.14, 0.15],
        [s * 0.36, 0.16],
        [s * 0.62, 0.165],
        [s * 0.8, 0.2],
        [s * 1.12, 0.3],
        [s * 0.86, 0.262],
        [s * 0.78, 0.285],
        [s * 0.6, 0.25],
        [s * 0.44, 0.245],
        [s * 0.3, 0.2],
      ];
      patch(skull, eye, white, head, 0.013);
    }
    /* the mouth runs from ear to ear */
    const upper = (t: number) => 0.098 + 0.05 * t * t,
      lower = (t: number) => -0.055 + 0.17 * t * t,
      lips: Corner[] = [];
    for (let i = -8; i <= 8; i++) lips.push([i * 0.12, upper(i * 0.12)]);
    for (let i = 8; i >= -8; i--) lips.push([i * 0.12, Math.min(upper(i * 0.12) - 0.004, lower(i * 0.12))]);
    patch(skull, lips, gum, head, 0.008);
    for (let i = -7; i <= 7; i++) {
      const t = i * 0.125,
        gap = upper(t) - lower(t);
      for (const [y, way, long] of [
        [upper(t), -1, 0.5],
        [lower(t), 1, 0.36],
      ]) {
        const size = Math.max(0.014, gap * long * (i % 2 ? 1.05 : 0.8)),
          f = im(new THREE.ConeGeometry(0.0105, size, 6), tooth, 0, 0, 0, head, 0.35);
        f.position.copy(skull.userData.at(t, y + (way * size) / 2, 0.016));
        f.rotation.set(way > 0 ? 0 : Math.PI, 0, 0);
      }
    }
    const curl = new THREE.CatmullRomCurve3([
        V(0, 0.0, 0.1),
        V(-0.01, -0.01, 0.22),
        V(-0.04, -0.09, 0.29),
        V(-0.075, -0.19, 0.27),
        V(-0.06, -0.27, 0.3),
        V(0.0, -0.31, 0.36),
      ]),
      tongue = new THREE.TubeGeometry(curl, 40, 0.026, 10),
      p = tongue.attributes.position,
      middle = V();
    /* it tapers to a point */
    for (let i = 0; i < p.count; i++) {
      const u = Math.floor(i / 11) / 40;
      curl.getPointAt(u, middle);
      const k = 1 - 0.93 * u ** 2.2;
      p.setXYZ(
        i,
        middle.x + (p.getX(i) - middle.x) * k,
        middle.y + (p.getY(i) - middle.y) * k,
        middle.z + (p.getZ(i) - middle.z) * k,
      );
    }
    im(tongue, wet, 0, 0, 0, head, 0.6);

    man.armR.to(V(-0.52, 0.5, 0.42), V(-1, -0.6, -0.2));
    man.armL.to(V(0.5, 0.2, 0.42), V(1, -0.5, -0.3));
    for (const arm of [man.armL, man.armR]) {
      arm.curl(0.28);
      arm.end.scale.setScalar(1.45);
      for (let i = 0; i < 4; i++) {
        const claw = im(new THREE.ConeGeometry(0.012, 0.07, 6), tooth, (i - 1.5) * 0.042, -0.245, 0.055, arm.end, 0.4);
        claw.rotation.x = Math.PI + 0.5;
      }
    }
    man.legL.to(V(0.2, -0.9, 0.05), V(0.3, 0, 1));
    man.legR.to(V(-0.2, -0.9, 0.05), V(-0.3, 0, 1));
    /* the suit reaches out for a new owner */
    for (const [x, y, dx, dy, r] of [
      [-0.3, 0.75, -0.95, 0.2, 0.035],
      [-0.35, 0.45, -1.15, -0.28, 0.045],
      [-0.3, 0.1, -1.0, -0.6, 0.04],
      [0.35, 0.6, 0.5, 0.35, 0.03],
      [0.35, 0.1, 0.5, -0.5, 0.04],
      [-0.2, -0.2, -0.75, -0.75, 0.035],
    ]) {
      const path = new THREE.CatmullRomCurve3([
          V(x, y, -0.1),
          V(x + dx * 0.3, y + dy * 0.1 + 0.12, 0),
          V(x + dx * 0.65, y + dy * 0.75, 0.1),
          V(x + dx, y + dy + 0.1, 0.2),
        ]),
        tube = new THREE.TubeGeometry(path, 30, r, 8),
        q = tube.attributes.position;
      for (let i = 0; i < q.count; i++) {
        const u = Math.floor(i / 9) / 30,
          k = 1 - 0.95 * u + 0.35 * Math.sin(u * 13) * (1 - u);
        path.getPointAt(u, middle);
        q.setXYZ(
          i,
          middle.x + (q.getX(i) - middle.x) * k,
          middle.y + (q.getY(i) - middle.y) * k,
          middle.z + (q.getZ(i) - middle.z) * k,
        );
      }
      im(tube, black, 0, 0, 0, g, 0.8);
    }
    return g;
  },
};
