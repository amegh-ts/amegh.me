/* Electro himself: black suit, yellow lightning, and a mask of bolts that sticks out all round his head */
import {fine} from './fine';
import * as THREE from 'three';
import {makeBrawler, patch} from '@/engine/lib/brawler';
import {flat} from '@/engine/lib/materials';
import {SPARK} from './kit';
import {cloth, skin as flesh, soft, steel as metal} from './stuff';
import {im, mesh} from '@/engine/lib/shapes';

const DOUBLE = {side: THREE.DoubleSide};

/* the mask from the front: [x, y], one half; the other is its mirror. Long bolts up, sideways and down */
const HALF = [
  [0, 0.25],
  [0.035, 0.265],
  [0.05, 0.335],
  [0.115, 0.46],
  [0.105, 0.3],
  [0.14, 0.27],
  [0.3, 0.335],
  [0.225, 0.235],
  [0.265, 0.205],
  [0.33, 0.145],
  [0.17, 0.13],
  [0.125, 0.085],
  [0.075, 0.105],
  [0.03, 0.09],
  [0, 0.105],
];

export function makeElectro(parent: THREE.Object3D) {
  /* a woven, rubber-coated suit that creases at the joints; painted armour plates, chipped and scratched, that glow.
     His own sparks light both */
  const weave = {
      grain: [22, 22, 22] as [number, number, number],
      bump: 0.35,
      vary: 0.3,
      roughness: 0.46,
      metalness: 0.2,
      weave: 210,
      folds: [5, 46, 5] as [number, number, number],
      foldDepth: 0.2,
      sheen: 3.2,
      scratch: 0.25,
      spark: 0.55,
      porous: 0.4,
    },
    suit = cloth(0x2b2838, {...weave, real: 0x1f202c}),
    gold = metal(0xffc81e, {
      real: 0xc48f22,
      mottle: 0.55,
      emissive: 0xffa000,
      emissiveIntensity: 0.25,
      grain: [6, 30, 6],
      vary: 0.4,
      patchy: 0.4,
      roughness: 0.36,
      metalness: 0.7,
      spark: 0.3,
      ...DOUBLE,
    }),
    skin = flesh(0xf0b48c, {real: 0xbc8a70, spark: 0.5}),
    eyes = flat(0xffffff, DOUBLE),
    dark = flat(0x1a0d14, DOUBLE),
    white = flat(0xfff8e4, DOUBLE);
  const body = makeBrawler(parent, {
      chest: suit,
      hips: suit,
      shoulder: suit,
      arm: suit,
      glove: gold,
      leg: suit,
      boot: gold,
    }),
    {head, chest, torso, root} = body;

  /* two bolts from the shoulders that meet at the belt */
  for (const s of [-1, 1])
    patch(
      torso,
      [
        [s * 1.05, 0.52],
        [s * 0.62, 0.55],
        [s * 0.42, 0.37],
        [s * 0.6, 0.35],
        [s * 0.22, 0.18],
        [s * 0.4, 0.165],
        [0, -0.04],
        [s * 0.16, 0.115],
        [0, 0.12],
        [s * 0.3, 0.3],
        [s * 0.14, 0.32],
      ],
      gold,
      chest,
      0.05,
    );
  im(
    soft([
      [-0.03, 0.196, 0.152],
      [0.04, 0.188, 0.146],
    ]),
    gold,
    0,
    0,
    0,
    root,
    0.7,
  );
  /* a bolt down the outside of every limb */
  const zig = (parentOf: THREE.Object3D, s: number, top: number, long: number, out: number) => {
    const shape = new THREE.Shape(
      [
        [0.03, 0],
        [-0.035, -0.5],
        [0.005, -0.48],
        [-0.02, -1],
        [0.04, -0.4],
        [0, -0.42],
        [0.035, 0],
      ].map(([x, y]) => new THREE.Vector2(x, y * long)),
    );
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.008,
      bevelSize: 0.004,
      bevelThickness: 0.004,
      bevelSegments: 2,
    }).rotateY((s * Math.PI) / 2);
    im(geo, gold, s * out, top, 0, parentOf, 0.4);
  };
  zig(body.armL.upper, 1, -0.03, 0.27, 0.078);
  zig(body.armR.upper, -1, -0.03, 0.27, 0.078);
  zig(body.legL.upper, 1, -0.02, 0.42, 0.105);
  zig(body.legR.upper, -1, -0.02, 0.42, 0.105);

  head.scale.setScalar(1.14);
  const skull = soft(
    [
      [-0.03, 0.05, 0.052, 0, 0.06],
      [0.02, 0.082, 0.085, 0, 0.04],
      [0.08, 0.1, 0.11, 0, 0.022],
      [0.16, 0.112, 0.125, 0, 0.008],
      [0.24, 0.108, 0.12],
      [0.31, 0.06, 0.07],
    ],
    {n: 40},
  );
  im(skull, skin, 0, 0, 0, head, 0.9);
  /* hood: covers the back and the top, leaves the jaw free */
  im(
    soft(
      [
        [-0.05, 0.085, 0.09, 0, 0.0],
        [0.05, 0.11, 0.115, 0, 0.008],
        [0.16, 0.122, 0.135, 0, 0.004],
        [0.25, 0.115, 0.128],
        [0.33, 0.06, 0.07],
      ],
      {from: 0.75, to: Math.PI * 2 - 0.75, n: 24},
    ),
    cloth(0x2b2838, {...weave, real: 0x1f202c, ...DOUBLE}),
    0,
    0,
    0,
    head,
    0.9,
  );
  im(
    soft([
      [0.2, 0.116, 0.13],
      [0.25, 0.117, 0.13],
      [0.33, 0.066, 0.076],
    ]),
    suit,
    0,
    0,
    0,
    head,
    0.8,
  );
  const mask = new THREE.Shape([
    ...HALF.map(([x, y]) => new THREE.Vector2(x, y)),
    ...HALF.slice(1, -1)
      .reverse()
      .map(([x, y]) => new THREE.Vector2(-x, y)),
  ]);
  for (const s of [-1, 1]) {
    const hole = new THREE.Path();
    hole.moveTo(s * 0.02, 0.155);
    hole.lineTo(s * 0.088, 0.2);
    hole.lineTo(s * 0.08, 0.155);
    hole.lineTo(s * 0.045, 0.14);
    mask.holes.push(hole);
  }
  const plate = new THREE.ExtrudeGeometry(mask, {
      depth: 0.01,
      bevelSize: 0.004,
      bevelThickness: 0.005,
      bevelSegments: 3,
    }),
    p = plate.attributes.position;
  /* bent round his face; the long points stand off */
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i) - 0.17;
    p.setZ(i, p.getZ(i) + 0.137 - 3.4 * Math.min(x * x, 0.022) - 2.2 * Math.min(y * y, 0.02));
  }
  plate.computeVertexNormals();
  im(plate, gold, 0, 0, 0, head, 0.7);
  /* eyes: nothing but light behind the mask */
  for (const s of [-1, 1])
    mesh(new THREE.PlaneGeometry(0.086, 0.074), eyes, s * 0.054, 0.17, 0.117, head).rotation.y = s * 0.36;
  im(new THREE.ConeGeometry(0.018, 0.05, fine(16)), skin, 0, 0.092, 0.142, head, 0.4).rotation.x = 0.25;
  const grin = new THREE.Group();
  head.add(grin);
  patch(
    skull,
    [
      [-0.62, 0.058],
      [-0.3, 0.036],
      [0, 0.03],
      [0.3, 0.036],
      [0.62, 0.058],
      [0.36, 0.006],
      [0, -0.008],
      [-0.36, 0.006],
    ],
    dark,
    grin,
    0.005,
  );
  patch(
    skull,
    [
      [-0.5, 0.047],
      [-0.25, 0.031],
      [0, 0.026],
      [0.25, 0.031],
      [0.5, 0.047],
      [0.3, 0.017],
      [0, 0.008],
      [-0.3, 0.017],
    ],
    white,
    grin,
    0.01,
  );
  const daze = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.009, fine(6), fine(14)), dark);
  daze.position.set(0, 0.022, 0.128);
  head.add(daze);

  const lit = new THREE.Color(0xffc81e),
    soot = new THREE.Color(0x4a4350),
    warm = new THREE.Color(0xf0b48c),
    grey = new THREE.Color(0x77656a);
  return {
    ...body,
    /** `charge` 0 to 2: how brightly he burns. `burnt` 0 to 1: all fuses blown */
    power(charge: number, burnt: number) {
      gold.color.copy(lit).lerp(soot, burnt * 0.8);
      /* the current in him is never quite steady */
      const now = performance.now() / 1000,
        flicker = 1 + 0.22 * Math.sin(now * 23) * Math.sin(now * 7.3);
      gold.emissiveIntensity = (1 - burnt) * (0.12 + 0.4 * charge) * flicker;
      skin.color.copy(warm).lerp(grey, burnt * 0.8);
      eyes.color.setHex(burnt > 0.5 ? 0x2a2430 : 0xffffff);
      /* and he lights what is near him */
      chest.getWorldPosition(SPARK.at.value);
      SPARK.power.value = (1 - burnt) * (0.35 + 0.75 * charge) * flicker;
      grin.visible = burnt < 0.5;
      daze.visible = !grin.visible;
    },
  };
}
