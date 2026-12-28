/* the doctor as in the original, in real cloth, skin, hair, glass and steel: same parts, poses and timing */
import {fine} from './fine';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {splat} from '@/engine/lib/webbing';
import {canvasTex, glow} from '@/engine/lib/canvas';
import {flat} from '@/engine/lib/materials';
import {im, mesh} from '@/engine/lib/shapes';
import {SKY} from './kit';
import {cloth as wool, leather, skin as flesh, soft, steel as metal, stuff} from './stuff';
import {weld} from './weld';
import {capsule} from '@/engine/solids/shapes';

const DOUBLE = {side: THREE.DoubleSide};

/** a sleeve and a gloved hand, hung from the shoulder. The fingers are half closed, like a conductor's */
function makeArm(parent: THREE.Object3D, s: number, coat: THREE.Material, glove: THREE.Material) {
  const upper = new THREE.Group(),
    lower = new THREE.Group();
  upper.position.set(s * 0.5, 0.1, 0);
  parent.add(upper);
  upper.add(lower);
  lower.position.y = -0.5;
  im(
    soft([
      [-0.54, 0.13, 0.135],
      [-0.3, 0.15, 0.155],
      [-0.06, 0.185, 0.18],
      [0.07, 0.15, 0.15],
    ]),
    coat,
    0,
    0,
    0,
    upper,
    1,
  );
  im(
    soft([
      [-0.44, 0.15, 0.155],
      [-0.4, 0.14, 0.145],
      [-0.2, 0.125, 0.13],
      [0.04, 0.13, 0.135],
    ]),
    coat,
    0,
    0,
    0,
    lower,
    1,
  );
  im(new THREE.CylinderGeometry(0.095, 0.115, 0.14, fine(20)), glove, 0, -0.48, 0, lower, 0.8);
  const palm = im(new THREE.SphereGeometry(0.1, fine(28), fine(20)), glove, 0, -0.61, 0, lower, 0.8);
  palm.scale.set(0.95, 1.05, 0.62);
  for (let i = 0; i < 4; i++) {
    const finger = new THREE.Group();
    finger.position.set((i - 1.5) * 0.047, -0.69, 0.005);
    finger.rotation.set(-0.45, 0, (i - 1.5) * 0.14);
    lower.add(finger);
    im(new THREE.CapsuleGeometry(0.024, 0.07, 4, fine(12)), glove, 0, -0.03, 0, finger, 0.6);
    const end = im(new THREE.CapsuleGeometry(0.021, 0.055, 4, fine(12)), glove, 0, -0.095, 0.03, finger, 0.6);
    end.rotation.x = -0.8;
  }
  const thumb = im(
    new THREE.CapsuleGeometry(0.027, 0.08, fine(6), fine(14)),
    glove,
    -s * 0.105,
    -0.63,
    0.045,
    lower,
    0.6,
  );
  thumb.rotation.set(-0.5, 0, -s * 0.7);
  weld(lower);
  weld(upper, [lower]);
  return {upper, lower};
}

/** the man in the middle of the arms: long open coat, steel harness, bowl cut, round amber glasses */
export function makeDoctor(parent: THREE.Object3D) {
  const root = new THREE.Group(),
    head = new THREE.Group();
  root.userData.doctor = true;
  parent.add(root);
  root.add(head);
  /* a heavy wool coat, worn leather gloves, brushed and scratched steel; colours as they are in daylight */
  const coat = wool(0x3f6b45, {
      real: 0x394533,
      grain: [8, 5, 8],
      bump: 0.45,
      vary: 0.38,
      folds: [17, 3.5, 6],
      foldDepth: 0.6,
      ...DOUBLE,
    }),
    lining = wool(0x24402c, {real: 0x252e24, folds: [9, 14, 3], foldDepth: 0.12, sheen: 1.6, ...DOUBLE}),
    shirt = wool(0x2c2836, {real: 0x2c2a31, weave: 190, folds: [3, 26, 2], foldDepth: 0.22}),
    skin = flesh(0xefb893, {real: 0xb57c64, beard: -0.13, flush: 1, mottle: 0.2, patchy: 0.34, bump: 0.22}),
    strands = {grain: [20, 3, 20] as [number, number, number], bump: 0.25, vary: 0.3, roughness: 0.4},
    hair = stuff(0x43261a, {...strands, real: 0x2c1c13, strands: 1, sheen: 3.5, porous: 0.6}),
    steel = metal(0xaab2c4, {real: 0x8d929c}),
    dark = wool(0x343848, {real: 0x2a2d35, folds: [2, 14, 2], foldDepth: 0.3}),
    glove = leather(0xe58a2e, {real: 0x7c4c29});

  /* chest and belly under the coat: he is a heavy man */
  im(
    soft([
      [-1.0, 0.37, 0.3],
      [-0.7, 0.42, 0.38, 0, 0.02],
      [-0.42, 0.43, 0.38, 0, 0.02],
      [-0.08, 0.46, 0.33],
      [0.14, 0.4, 0.27],
      [0.26, 0.23, 0.2],
      [0.42, 0.165, 0.165, 0, 0.02],
    ]),
    shirt,
    0,
    0,
    0,
    root,
    1,
  );
  /* legs, seen while he climbs up and goes down */
  for (const s of [-1, 1]) {
    im(
      soft([
        [-2.35, 0.12, 0.13, s * 0.24],
        [-1.7, 0.145, 0.155, s * 0.22],
        [-0.95, 0.2, 0.22, s * 0.18],
      ]),
      dark,
      0,
      0,
      0,
      root,
      1,
    );
    im(new THREE.SphereGeometry(0.17, fine(24), fine(16)), dark, s * 0.25, -2.42, 0.08, root, 0.8).scale.set(
      0.85,
      0.7,
      1.35,
    );
  }
  /* the coat hangs open from the shoulders and flares below the belt */
  im(
    soft(
      [
        [-2.0, 0.78, 0.66, 0, -0.08],
        [-1.5, 0.63, 0.54, 0, -0.04],
        [-0.95, 0.5, 0.44],
        [-0.5, 0.52, 0.45],
        [-0.08, 0.56, 0.41],
        [0.12, 0.5, 0.33],
        [0.25, 0.32, 0.26],
      ],
      {from: 0.5, to: Math.PI * 2 - 0.5, n: 54, ripple: 0.022, ripples: 9},
    ),
    coat,
    0,
    0,
    0,
    root,
    1.1,
  );
  /* turned-up collar */
  im(
    soft(
      [
        [0.16, 0.34, 0.27],
        [0.34, 0.3, 0.27, 0, -0.02],
        [0.52, 0.36, 0.33, 0, -0.05],
      ],
      {from: 0.85, to: Math.PI * 2 - 0.85, n: 20},
    ),
    coat,
    0,
    0,
    0,
    root,
    0.9,
  );
  /* lapels folded back over the chest */
  for (const s of [-1, 1]) {
    const flap = new THREE.Shape(
      [
        [0.13, 0.3],
        [0.34, 0.2],
        [0.41, -0.02],
        [0.32, -0.06],
        [0.35, -0.13],
        [0.22, -0.48],
      ].map(([x, y]) => new THREE.Vector2(s * x, y)),
    );
    const geo = new THREE.ExtrudeGeometry(flap, {
        depth: 0.022,
        bevelSize: 0.012,
        bevelThickness: 0.012,
        bevelSegments: 3,
        bevelOffset: -0.012,
      }),
      p = geo.attributes.position;
    /* bent round the chest */
    for (let i = 0; i < p.count; i++)
      p.setZ(i, p.getZ(i) + 0.45 - 0.62 * p.getX(i) ** 2 - 0.42 * Math.max(0, p.getY(i)));
    geo.computeVertexNormals();
    im(geo, lining, 0, 0, 0, root, 0.8);
  }
  /* harness: a ribbed steel belt with a glowing core, straps over the shoulders */
  for (const [y, r] of [
    [-0.53, 0.036],
    [-0.62, 0.055],
    [-0.73, 0.055],
    [-0.82, 0.036],
  ])
    im(new THREE.TorusGeometry(1, r, fine(10), fine(56)).rotateX(Math.PI / 2), steel, 0, y, 0.01, root, 0.8).scale.set(
      0.545,
      1,
      0.475,
    );
  im(new THREE.CylinderGeometry(0.17, 0.19, 0.1, fine(36)), dark, 0, -0.675, 0.5, root, 0.9).rotation.x = Math.PI / 2;
  im(new THREE.TorusGeometry(0.15, 0.028, fine(8), fine(22)), steel, 0, -0.675, 0.555, root, 0.7);
  mesh(new THREE.CircleGeometry(0.125, fine(20)), flat(0xffa53a), 0, -0.675, 0.557, root);
  mesh(new THREE.CircleGeometry(0.06, fine(16)), flat(0xfff0c0), 0, -0.675, 0.56, root);
  const core = glow(0xff9a30, 0.8, 0.55, root, 0, -0.675, 0.6);
  for (const s of [-1, 1]) {
    const strap = im(new RoundedBoxGeometry(0.085, 0.52, 0.035, 3, 0.014), steel, s * 0.17, -0.27, 0.385, root, 0.7);
    strap.rotation.set(-0.12, 0, -s * 0.24);
  }

  const arms = {L: makeArm(root, 1, coat, glove), R: makeArm(root, -1, coat, glove)};

  head.position.set(0, 0.73, 0.05);
  head.scale.setScalar(0.92);
  /* round heavy face, chin forward */
  im(
    soft(
      [
        [-0.36, 0.1, 0.1, 0, 0.09],
        [-0.31, 0.185, 0.17, 0, 0.07],
        [-0.2, 0.255, 0.245, 0, 0.035],
        [-0.04, 0.275, 0.28, 0, 0.01],
        [0.12, 0.27, 0.285],
        [0.26, 0.225, 0.24],
        [0.35, 0.12, 0.13],
      ],
      {n: 40},
    ),
    skin,
    0,
    0,
    0,
    head,
    1,
  );
  for (const s of [-1, 1])
    im(new THREE.SphereGeometry(0.06, fine(16), fine(12)), skin, s * 0.28, -0.04, -0.01, head, 0.7).scale.set(
      0.55,
      1.15,
      0.8,
    );
  /* nose, cheeks, brows drawn together */
  im(
    soft([
      [-0.12, 0.052, 0.05, 0, 0.3],
      [-0.07, 0.045, 0.05, 0, 0.3],
      [0.05, 0.026, 0.026, 0, 0.275],
    ]),
    skin,
    0,
    0,
    0,
    head,
    0.6,
  );
  const brows = new THREE.Group();
  head.add(brows);
  for (const s of [-1, 1]) {
    const y = s > 0 ? 0.154 : 0.142,
      b = im(new THREE.CapsuleGeometry(0.03, 0.15, fine(6), fine(14)), hair, s * 0.125, y, 0.345, brows, 0.5);
    b.rotation.set(0, s * 0.25, Math.PI / 2 + s * 0.38);
  }
  weld(brows);
  /* bowl cut: full round the back and sides, a heavy fringe in locks over the forehead */
  im(
    soft(
      [
        [-0.13, 0.3, 0.29, 0, -0.03],
        [0.02, 0.325, 0.325, 0, -0.02],
        [0.18, 0.33, 0.33, 0, -0.01],
        [0.31, 0.27, 0.285],
        [0.41, 0.14, 0.16],
      ],
      {from: 1.12, to: Math.PI * 2 - 1.12, n: 36},
    ),
    stuff(0x43261a, {...strands, real: 0x2c1c13, strands: 1, sheen: 3.5, ...DOUBLE}),
    0,
    0,
    0,
    head,
    0.9,
  );
  im(
    new THREE.SphereGeometry(0.335, fine(44), fine(14), 0, Math.PI * 2, 0, Math.PI * 0.36),
    hair,
    0,
    0.1,
    0,
    head,
    0.9,
  );
  for (let i = -4; i <= 4; i++) {
    const a = i * 0.27,
      lock = im(new THREE.SphereGeometry(0.075, fine(20), fine(14)), hair, 0, 0, 0, head, 0.6);
    lock.position.set(Math.sin(a) * 0.29, 0.262 - 0.014 * Math.abs(i), Math.cos(a) * 0.29);
    lock.rotation.set(-0.25, a, 0.2, 'YXZ');
    lock.scale.set(0.85, 1.35 + 0.16 * (i & 1), 0.5);
  }
  /* round glasses: smoked amber that mirrors the sky and the roofs about him, and glows a little from behind */
  const pane = canvasTex(128, 128, (g, w, h) => {
      const shade = g.createLinearGradient(0, 0, 0, h);
      shade.addColorStop(0, '#3c1408');
      shade.addColorStop(0.45, '#8f430f');
      shade.addColorStop(0.8, '#d98a2c');
      shade.addColorStop(1, '#f2bd62');
      g.fillStyle = shade;
      g.fillRect(0, 0, w, h);
      /* the skyline, upside down in the lower half */
      g.fillStyle = 'rgba(40,16,8,0.55)';
      for (let i = 0; i < 11; i++) g.fillRect(i * 12, 66, 10, 8 + ((i * 37) % 29));
      g.fillStyle = 'rgba(200,225,255,0.5)';
      g.beginPath();
      g.ellipse(w * 0.34, h * 0.3, 30, 9, -0.75, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.95)';
      g.beginPath();
      g.ellipse(w * 0.3, h * 0.27, 9, 4, -0.75, 0, Math.PI * 2);
      g.fill();
      g.fillRect(w * 0.66, h * 0.68, 5, 5);
    }),
    frame = metal(0x2b2830, {roughness: 0.28, scratch: 0.6});
  const amber = new THREE.MeshStandardMaterial({
    map: pane,
    emissive: 0xffffff,
    emissiveMap: pane,
    emissiveIntensity: 0.2,
    roughness: 0.03,
    metalness: 0.55,
    envMapIntensity: 2,
  });
  /* by night they are the lamps of his face */
  const lensLight = () => void (amber.emissiveIntensity = 0.2 + 0.35 * SKY.night.value);
  for (const s of [-1, 1]) {
    im(
      new THREE.TorusGeometry(0.097, 0.019, fine(14), fine(40)),
      frame,
      s * 0.122,
      0.035,
      0.315,
      head,
      0.7,
    ).rotation.y = s * 0.16;
    /* a domed lens: it takes a highlight of whatever is about */
    const lens = new THREE.SphereGeometry(0.16, fine(40), fine(12), 0, Math.PI * 2, 0, Math.asin(0.094 / 0.16))
      .rotateX(Math.PI / 2)
      .translate(0, 0, -0.16 * Math.cos(Math.asin(0.094 / 0.16)));
    const flatten = lens.attributes.position!,
      spread = lens.attributes.uv!;
    for (let k = 0; k < spread.count; k++) spread.setXY(k, flatten.getX(k) / 0.19 + 0.5, flatten.getY(k) / 0.19 + 0.5);
    mesh(lens, amber, s * 0.122, 0.035, 0.314, head).rotation.y = s * 0.16;
    mesh(new THREE.BoxGeometry(0.02, 0.026, 0.3), frame, s * 0.262, 0.05, 0.16, head).rotation.y = s * -0.14;
  }
  mesh(new THREE.BoxGeometry(0.06, 0.022, 0.03), frame, 0, 0.05, 0.33, head);
  /* mouth: corners down, teeth bared; it turns into an O */
  const mouth = new THREE.Group();
  head.add(mouth);
  mouth.position.set(0.015, -0.205, 0.292);
  mouth.rotation.set(0.28, 0, 0);
  const lips = new THREE.Shape();
  lips.moveTo(-0.115, -0.05);
  lips.quadraticCurveTo(-0.03, 0.035, 0.11, 0.045);
  lips.quadraticCurveTo(0.125, 0.0, 0.1, -0.03);
  lips.quadraticCurveTo(0, -0.03, -0.115, -0.05);
  mesh(new THREE.ShapeGeometry(lips), flat(0x4a1018, DOUBLE), 0, 0, 0.004, mouth).scale.setScalar(1.12);
  const teeth = mesh(new THREE.ShapeGeometry(lips), flat(0xfff5e1, DOUBLE), 0.004, 0.004, 0.008, mouth);
  teeth.scale.set(0.86, 0.6, 1);
  const cry = mesh(new THREE.CircleGeometry(0.07, fine(18)), flat(0x4a1018), 0, -0.2, 0.312, head);
  cry.rotation.x = 0.2;

  /* the web that ends up on his glasses */
  const gag = new THREE.Group(),
    spun = splat(0.41, 1.02, 0.7);
  head.add(gag);
  /* it opens from the bridge of his nose */
  gag.position.set(0, 0.035, 0.4);
  spun.position.z = -0.4;
  gag.add(spun);
  /* each piece that moves as one is drawn as one */
  weld(mouth);
  weld(head, [brows, mouth, cry, gag]);
  weld(root, [head, arms.L.upper, arms.R.upper]);
  /* head, chest and hands, for what has to keep clear of him. His own arms leave his back, inside the chest */
  const at = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z),
    shapes = [
      capsule(at(0, -0.12, 0.02), at(0, 0.18, 0.02), 0.36, {on: head, room: 0.08}),
      capsule(at(0, -0.7, 0), at(0, 0.02, 0), 0.5, {on: root, room: 0.05, from: 0.4}),
      ...[arms.L, arms.R].map(a => capsule(at(0, -0.5, 0), at(0, -0.74, 0.02), 0.13, {on: a.lower, room: 0.22})),
    ];

  return {
    shapes,
    root,
    head,
    /** `shock` 0 to 1 opens his mouth, `web` covers his glasses */
    face(shock: number, web: number) {
      mouth.visible = shock < 0.5;
      cry.visible = !mouth.visible;
      cry.scale.set(0.8, 1.15 * Math.max(0.3, shock), 1);
      brows.position.y = 0.045 * shock;
      gag.visible = web > 0.01;
      gag.scale.setScalar(Math.max(0.01, web));
    },
    /** `reach`: he sends his steel arms forward. `blind`: both hands go to his glasses */
    gesture(time: number, reach: number, blind: number) {
      const sway = 0.06 * Math.sin(time * 1.8);
      for (const s of [1, -1]) {
        const arm = s > 0 ? arms.L : arms.R,
          lead = s < 0 ? reach : reach * 0.35;
        arm.upper.rotation.set(-0.35 - 0.75 * lead - 1.45 * blind + sway, 0, s * (0.42 + 0.22 * lead - 0.25 * blind));
        arm.lower.rotation.set(-1.15 + 0.75 * lead - 0.1 * blind - sway, 0, -s * (0.25 + 0.45 * blind));
      }
      lensLight();
      core.material.opacity = 0.5 + 0.12 * Math.sin(time * 5) + 0.25 * reach;
    },
  };
}
