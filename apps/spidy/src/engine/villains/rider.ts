/* the original Goblin, in pebbled hide, creased cloth and worn leather: same parts, poses and timing. The Green Goblin: scaly green skin, purple tunic, gloves and boots, a long cap that flaps behind him, a mad grin */
import {fine} from './fine';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {makeBrawler, patch} from '@/engine/lib/brawler';
import {canvasTex} from '@/engine/lib/canvas';
import {flat} from '@/engine/lib/materials';
import {im, mesh} from '@/engine/lib/shapes';
import {cloth, leather as hide, skin as flesh, soft, steel, stuff} from './stuff';

const GREEN = 0x6cc04a,
  PURPLE = 0x9a55e0,
  SHADE = 0x4c2486;

const scales = () => {
  const t = canvasTex(64, 64, (g, w) => {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, w, w);
    g.strokeStyle = '#b8c6a4';
    g.lineWidth = 4;
    for (const [x, y] of [
      [0, 0],
      [64, 0],
      [32, 32],
      [0, 64],
      [64, 64],
      [32, -32],
    ]) {
      g.beginPath();
      g.arc(x, y, 30, 0.1, Math.PI - 0.1);
      g.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(7, 7);
  return t;
};

/** a pumpkin with a face that glows */
export function makePumpkin(parent: THREE.Object3D, size: number) {
  const g = new THREE.Group(),
    /* waxy rind, mottled, ribbed from stalk to foot */
    skin = stuff(0xff8a1e, {
      real: 0xc2601a,
      mottle: 0.45,
      grain: [4, 1.2, 4],
      bump: 0.55,
      vary: 0.45,
      patchy: 0.3,
      roughness: 0.4,
      flesh: 0.12,
      sheen: 0.8,
    }),
    light = flat(0xffd45a);
  parent.add(g);
  g.scale.setScalar(size);
  const body = soft(
    [
      [-0.8, 0.45, 0.45],
      [-0.5, 0.88, 0.88],
      [0, 1.05, 1.05],
      [0.5, 0.88, 0.88],
      [0.78, 0.4, 0.4],
    ],
    {ripple: 0.07, ripples: 9, n: 36},
  );
  im(body, skin, 0, 0, 0, g, 1);
  im(
    new THREE.CylinderGeometry(0.1, 0.17, 0.4, fine(18)),
    stuff(0x4f7a2c, {real: 0x525a30, grain: [18, 2, 18], bump: 1, vary: 0.6, roughness: 0.85}),
    0.04,
    0.95,
    0,
    g,
    0.8,
  ).rotation.z = -0.25;
  for (const s of [-1, 1])
    patch(
      body,
      [
        [s * 0.16, 0.08],
        [s * 0.62, 0.42],
        [s * 0.6, 0.04],
      ],
      light,
      g,
      0.09,
    );
  patch(
    body,
    [
      [-0.72, -0.08],
      [-0.42, -0.24],
      [-0.28, -0.12],
      [-0.1, -0.28],
      [0.1, -0.13],
      [0.28, -0.28],
      [0.42, -0.14],
      [0.72, -0.08],
      [0.44, -0.5],
      [0.22, -0.42],
      [0, -0.6],
      [-0.22, -0.44],
      [-0.44, -0.52],
    ],
    light,
    g,
    0.09,
  );
  light.side = THREE.DoubleSide;
  return g;
}

export function makeRider(parent: THREE.Object3D) {
  const hideSkin = {
      real: 0x637d45,
      flush: 0,
      mottle: 0.6,
      patchy: 0.55,
      bump: 0.75,
      vary: 0.34,
      grain: [17, 17, 17] as [number, number, number],
      roughness: 0.46,
    },
    skin = flesh(GREEN, {...hideSkin, map: scales()}),
    face = flesh(GREEN, hideSkin),
    dark = flesh(0x3f8030, {...hideSkin, real: 0x354a26}),
    purple = cloth(PURPLE, {
      real: 0x50396a,
      mottle: 0.3,
      folds: [4, 30, 4],
      foldDepth: 0.5,
      sheen: 2,
      side: THREE.DoubleSide,
    }),
    leather = hide(0x8a5526, {real: 0x5f3f24}),
    ink = flat(0x1a0d20, {side: THREE.DoubleSide}),
    white = stuff(0xd8ceb0, {roughness: 0.18, vary: 0.25, emissive: 0x2a271c, side: THREE.DoubleSide}),
    /* wet and alight */
    yellow = stuff(0xc9a81e, {roughness: 0.04, bump: 0, emissive: 0x8a7410, side: THREE.DoubleSide});
  const body = makeBrawler(parent, {
      chest: purple,
      hips: purple,
      shoulder: purple,
      arm: skin,
      glove: purple,
      leg: skin,
      boot: purple,
    }),
    {head, chest, root, torso} = body;

  /* ragged tunic hem, belt with a buckle, satchel on a strap */
  im(
    soft(
      [
        [-0.27, 0.27, 0.23],
        [-0.12, 0.225, 0.185],
        [0.06, 0.18, 0.14],
      ],
      {caps: false, ripple: 0.05, ripples: 9, n: 36},
    ),
    purple,
    0,
    0,
    0,
    root,
    1,
  );
  im(
    soft([
      [0.0, 0.2, 0.158],
      [0.07, 0.19, 0.15],
    ]),
    leather,
    0,
    0,
    0,
    root,
    0.7,
  );
  im(
    new RoundedBoxGeometry(0.09, 0.08, 0.03, 3, 0.01),
    steel(0xffc84a, {real: 0xb08c3c, roughness: 0.3}),
    0,
    0.035,
    0.155,
    root,
    0.6,
  );
  leather.side = THREE.DoubleSide;
  patch(
    torso,
    [
      [0.98, 0.5],
      [0.72, 0.53],
      [0.3, 0.36],
      [-0.3, 0.14],
      [-0.95, -0.02],
      [-1.1, 0.05],
      [-0.4, 0.22],
      [0.22, 0.45],
    ],
    leather,
    chest,
    0.06,
  );
  const bag = new THREE.Group();
  bag.position.set(-0.27, -0.06, 0.04);
  root.add(bag);
  im(new RoundedBoxGeometry(0.13, 0.19, 0.24, 4, 0.04), leather, 0, 0, 0, bag, 0.8);
  makePumpkin(bag, 0.075).position.set(0, 0.13, 0.05);

  /* head: pointed chin, sharp cheeks, heavy brows */
  head.scale.setScalar(1.22);
  const skull = soft(
    [
      [-0.05, 0.022, 0.024, 0, 0.115],
      [0.0, 0.058, 0.06, 0, 0.085],
      [0.06, 0.097, 0.1, 0, 0.045],
      [0.12, 0.122, 0.12, 0, 0.022],
      [0.19, 0.122, 0.13, 0, 0.01],
      [0.27, 0.11, 0.12],
      [0.33, 0.06, 0.07],
    ],
    {n: 30},
  );
  im(skull, face, 0, 0, 0, head, 0.9);
  for (const s of [-1, 1]) {
    /* eyes: long, slanted, yellow */
    const eye: [number, number][] = [
      [s * 0.13, 0.15],
      [s * 0.42, 0.168],
      [s * 0.86, 0.235],
      [s * 0.62, 0.225],
      [s * 0.3, 0.2],
    ];
    patch(
      skull,
      eye.map(([t, y]) => [t + (t - s * 0.46) * 0.24, y + (y - 0.19) * 0.45]),
      ink,
      head,
      0.004,
    );
    patch(skull, eye, yellow, head, 0.008);
    /* the light caught in each eye */
    const glint = mesh(new THREE.CircleGeometry(0.0045, fine(8)), flat(0xfffdf0), 0, 0, 0, head);
    glint.position.copy(skull.userData.at(s * 0.52, 0.208, 0.016));
    glint.rotation.y = s * 0.52;
    patch(
      skull,
      [
        [s * 0.34, 0.165],
        [s * 0.44, 0.185],
        [s * 0.34, 0.205],
        [s * 0.29, 0.185],
      ],
      ink,
      head,
      0.012,
    );
    const brow = im(new THREE.CapsuleGeometry(0.017, 0.1, fine(6), fine(14)), dark, s * 0.065, 0.232, 0.122, head, 0.5);
    brow.rotation.set(0, s * 0.5, Math.PI / 2 + s * 0.5);
    const cheek = im(new THREE.SphereGeometry(0.036, fine(20), fine(16)), face, s * 0.083, 0.095, 0.09, head, 0.4);
    cheek.scale.set(1, 0.75, 0.8);
    /* long pointed ears */
    const ear = im(
      soft([
        [-0.05, 0.02, 0.012],
        [0.02, 0.045, 0.02],
        [0.1, 0.03, 0.014, s * 0.01],
        [0.24, 0.003, 0.003, s * 0.03],
      ]),
      face,
      s * 0.115,
      0.15,
      -0.005,
      head,
      0.6,
    );
    ear.rotation.set(-0.45, 0, -s * 0.95);
  }
  const nose = im(new THREE.ConeGeometry(0.027, 0.13, fine(24)), face, 0, 0.125, 0.172, head, 0.6);
  nose.rotation.x = 1.95;
  /* a grin from ear to ear, with teeth; the jaw drops when he laughs */
  const grin = new THREE.Group();
  head.add(grin);
  const lips: [number, number][] = [],
    row: [number, number][] = [];
  for (let i = 0; i <= 10; i++) {
    const t = -0.95 + i * 0.19;
    lips.push([t, 0.052 + 0.055 * (t / 0.95) ** 2]);
  }
  for (let i = 10; i >= 0; i--) {
    const t = -0.95 + i * 0.19;
    lips.push([t, 0.107 - 0.095 * (1 - (t / 0.95) ** 2)]);
  }
  for (let i = 0; i <= 12; i++) {
    const t = -0.78 + i * 0.13;
    row.push([t, 0.049 + 0.053 * (t / 0.95) ** 2]);
  }
  for (let i = 12; i >= 0; i--) {
    const t = -0.78 + i * 0.13;
    row.push([t, (i % 2 ? 0.032 : 0.016) + 0.07 * (t / 0.95) ** 2]);
  }
  patch(skull, lips, ink, grin, 0.004);
  patch(skull, row, white, grin, 0.009);
  const shout = mesh(new THREE.CircleGeometry(0.036, fine(14)), ink, 0, 0.03, 0.158, head);
  shout.rotation.x = 0.35;

  /* the cap: a band, a dome, and a tail in four links that drags behind */
  im(
    soft([
      [0.225, 0.138, 0.146],
      [0.275, 0.138, 0.146],
    ]),
    hide(SHADE, {real: 0x2f2048}),
    0,
    0,
    0,
    head,
    0.7,
  );
  const tail: THREE.Group[] = [];
  let on: THREE.Object3D = head;
  for (let i = 0; i < 5; i++) {
    const link = new THREE.Group(),
      r = 0.132 * (1 - i * 0.19),
      next = 0.132 * (1 - (i + 1) * 0.19),
      long = i ? 0.125 : 0.1;
    link.position.y = i ? (i === 1 ? 0.1 : 0.125) : 0.265;
    on.add(link);
    im(
      soft([
        [-0.012, r * 0.97, r * 1.03],
        [long * 0.5, (r + next) * 0.52, (r + next) * 0.54],
        [long + 0.012, next, next],
      ]),
      purple,
      0,
      0,
      0,
      link,
      0.8,
    );
    tail.push(link);
    on = link;
  }
  im(
    new THREE.SphereGeometry(0.03, fine(18), fine(14)),
    steel(0xffc84a, {real: 0xb08c3c, roughness: 0.3}),
    0,
    0.14,
    0,
    on,
    0.6,
  );
  return {
    ...body,
    /** `laugh` opens the grin, `shock` turns it into a cry */
    face(laugh: number, shock: number) {
      grin.visible = shock < 0.5;
      shout.visible = !grin.visible;
      grin.scale.y = 1 + 0.35 * laugh;
      grin.position.y = -0.02 * laugh;
    },
    /** `drag` 0 to 1: how hard the wind pulls at the cap */
    cap(time: number, drag: number) {
      tail.forEach((link, i) => {
        const w = Math.sin(time * (5 + 6 * drag) - i * 0.9);
        link.rotation.set(-(i ? 0.42 : 0.3) - 0.1 * drag + 0.07 * i * w, 0, 0.05 * i * Math.sin(time * 4.1 - i * 0.8));
      });
    },
  };
}
