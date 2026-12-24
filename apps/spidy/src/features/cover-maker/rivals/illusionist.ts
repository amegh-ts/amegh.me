/* a fishbowl for a head, a purple cape and more smoke than anybody needs */
import * as THREE from 'three';
import {makeBrawler, patch} from '@/engine/lib/brawler';
import {canvasTex, glow} from '@/engine/lib/canvas';
import {flat, toon} from '@/engine/lib/materials';
import {rad, V} from '@/engine/lib/math';
import {makeRandom} from '@/engine/lib/random';
import {im, loft, mesh} from '@/engine/lib/shapes';
import type {Rival} from './rival';

const DOUBLE = {side: THREE.DoubleSide};

const quilt = () => {
  const t = canvasTex(64, 64, (g, w) => {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, w, w);
    g.strokeStyle = '#8fb39a';
    g.lineWidth = 5;
    g.strokeRect(0, 0, w, w);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(12, 7);
  return t;
};
/* clouds that turn inside the glass, with one hard shine */
const bowl = () =>
  canvasTex(512, 256, (g, w, h) => {
    const rnd = makeRandom(5),
      shade = g.createLinearGradient(0, 0, 0, h);
    shade.addColorStop(0, '#e8fff4');
    shade.addColorStop(0.5, '#a8f0d0');
    shade.addColorStop(1, '#3fae94');
    g.fillStyle = shade;
    g.fillRect(0, 0, w, h);
    g.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      g.strokeStyle = i % 2 ? 'rgba(255,255,255,.6)' : 'rgba(38,140,128,.4)';
      g.lineWidth = rnd(5, 15);
      const x = rnd(w),
        y = rnd(0.2, 0.95) * h,
        r = rnd(12, 42);
      g.beginPath();
      g.arc(x, y, r, rnd(6), rnd(6) + 2.6);
      g.stroke();
    }
  });

export const illusionist: Rival = {
  look: [0, 0.85, 0],
  face: [0, 0.1, 0.27],
  high: 2.5,
  up: 10,
  glow: '#5ff0b4',
  key: 0xe8ffe8,
  fill: 0x3a2a70,
  tints: ['Red', 'Gold'],
  homes: ['Portal', 'Night', 'Danger'],
  noises: ['Whoosh!'],
  lines: ['Only the bruises are real', 'Is there a fish in there?', 'Which one of me will you hit?'],
  make() {
    const g = new THREE.Group(),
      suit = toon(0x2f8a5a, {rim: 0.5, rimColor: 0xc8ffd8, map: quilt()}),
      gold = toon(0xf0b43a, {rim: 0.5, rimColor: 0xfff4c8, ...DOUBLE}),
      purple = toon(0x8a3fd0, {rim: 0.5, rimColor: 0xf0c0ff, ...DOUBLE}),
      lining = toon(0x5a2494, DOUBLE);
    const man = makeBrawler(g, {
        chest: suit,
        hips: suit,
        shoulder: suit,
        arm: suit,
        glove: gold,
        leg: suit,
        boot: gold,
      }),
      {head, chest, torso, root} = man;
    root.rotation.set(0.05, -0.25, 0);
    /* straps over the chest, with an eye on each shoulder that holds the cape */
    for (const s of [-1, 1]) {
      patch(
        torso,
        [
          [s * 1.0, 0.52],
          [s * 0.72, 0.55],
          [s * 0.3, 0.3],
          [s * 0.06, 0.02],
          [s * 0.2, 0.02],
          [s * 0.5, 0.28],
        ],
        gold,
        chest,
        0.06,
      );
      const eye = new THREE.Group();
      eye.position.set(s * 0.24, 0.52, 0.13);
      eye.rotation.set(-0.5, s * 0.5, 0);
      chest.add(eye);
      im(new THREE.SphereGeometry(0.09, 16, 12), gold, 0, 0, 0, eye, 0.8).scale.set(1.15, 1, 0.5);
      mesh(new THREE.CircleGeometry(0.05, 18), flat(0xfff8e0), 0, 0, 0.046, eye);
      mesh(new THREE.CircleGeometry(0.025, 14), flat(0x20102c), 0, 0, 0.049, eye);
    }
    im(
      loft([
        [-0.03, 0.2, 0.155],
        [0.05, 0.19, 0.15],
      ]),
      gold,
      0,
      0,
      0,
      root,
      0.7,
    );
    /* the cape: high collar, thrown wide open */
    const cape = loft(
      [
        [-1.5, 1.35, 0.6, -0.1, -0.35],
        [-0.8, 1.05, 0.5, -0.06, -0.25],
        [-0.1, 0.72, 0.38, 0, -0.14],
        [0.35, 0.44, 0.27, 0, -0.06],
        [0.53, 0.3, 0.2, 0, -0.02],
        [0.75, 0.33, 0.26, 0, -0.06],
      ],
      {from: 1.25, to: Math.PI * 2 - 1.25, n: 60, ripple: 0.06, ripples: 14},
    );
    im(cape, purple, 0, 0, 0, chest, 1.1);
    const inside = mesh(cape, lining, 0, 0, 0.012, chest);
    inside.scale.set(0.985, 1, 0.97);

    im(new THREE.TorusGeometry(0.125, 0.032, 10, 30).rotateX(Math.PI / 2), gold, 0, 0.02, 0, head, 0.8);
    const glass = im(
      new THREE.SphereGeometry(0.215, 36, 26),
      toon(0xffffff, {map: bowl(), rim: 0.5, rimColor: 0xffffff}),
      0,
      0.215,
      0,
      head,
      1.1,
    );
    glass.rotation.y = -1.2;
    const shine = mesh(new THREE.SphereGeometry(0.22, 14, 10, 0.75, 0.5, 0.75, 0.5), flat(0xffffff), 0, 0.215, 0, head);
    shine.rotation.y = -0.35;

    man.armR.to(V(-0.62, 0.55, 0.36), V(-0.7, -0.9, -0.1));
    man.armL.to(V(0.5, 0.28, 0.42), V(0.8, -0.8, -0.2));
    man.armR.curl(0.12);
    man.armL.curl(0.2);
    man.legL.to(V(0.16, -0.9, 0), V(0.3, 0, 1));
    man.legR.to(V(-0.16, -0.9, 0), V(-0.3, 0, 1));
    g.updateMatrixWorld(true);
    /* his triangle of light, and the smoke he stands in */
    glow(0x60ffc0, 0.9, 0.9, g).position.copy(man.armR.end.localToWorld(V(0, -0.2, 0.1)));
    const smoke = toon(0x7fe0b4, {rim: 0.7, rimColor: 0xffffff}),
      deep = toon(0x4fae94, {rim: 0.5, rimColor: 0xc8ffe8}),
      rnd = makeRandom(9);
    for (let i = 0; i < 34; i++) {
      const a = rad(rnd(-10, 190)),
        far = rnd(0.55, 1.25),
        puff = im(new THREE.SphereGeometry(1, 16, 12), i % 3 ? smoke : deep, 0, 0, 0, g, 0.8);
      puff.position.set(-Math.cos(a) * far - 0.15, -0.42 - Math.sin(a) * 0.35 + rnd(-0.12, 0.12), rnd(-0.2, 0.55));
      puff.scale.setScalar(rnd(0.12, 0.27));
    }
    return g;
  },
};
