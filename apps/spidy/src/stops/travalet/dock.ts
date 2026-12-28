import * as THREE from 'three';
import {canvasTex} from '@/engine/lib/canvas';
import {toon} from '@/engine/lib/materials';
import {NARROW, box, cyl} from '@/engine/lib/props';
import {makeRandom} from '@/engine/lib/random';
import {im} from '@/engine/lib/shapes';
import {WATER} from '@/engine/sky/water';

const WOODS = [0xb98a5c, 0xa97a4e, 0xc49a6c, 0x9c7048, 0xb08256];

/** boards with grain and nails, laid across; one drawing call per shade */
function boards(g: THREE.Object3D, x: number, z0: number, z1: number, wide: number, seed: number) {
  const rnd = makeRandom(seed),
    grain = canvasTex(256, 32, (c, w, h) => {
      c.fillStyle = '#ffffff';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 26; i++) {
        c.fillStyle = `rgba(70,40,20,${0.08 + (i % 5) * 0.035})`;
        c.fillRect((i * 67) % w, (i * 13) % h, 40 + ((i * 29) % 90), 1.4);
      }
      c.fillStyle = 'rgba(40,24,16,.8)';
      for (const nx of [8, w - 8]) for (const ny of [9, 23]) c.fillRect(nx - 1.5, ny - 1.5, 3, 3);
    }),
    looks = WOODS.map(c => toon(c, {map: grain}));
  for (let z = z0, i = 0; z < z1; i++) {
    const d = 0.3;
    const b = im(
      new THREE.BoxGeometry(wide + rnd(-0.06, 0.12), 0.1, d - 0.035),
      looks[Math.floor(rnd(5))],
      x + rnd(-0.03, 0.03),
      -0.05 - rnd(0.012),
      z + d / 2,
      g,
      0.6,
    );
    b.rotation.y = rnd(-0.008, 0.008);
    z += d;
  }
}

/** an old wooden jetty: weathered boards on piles, rope, a lantern, a traveller's bags */
export function dock(g: THREE.Group, py: number) {
  boards(g, 0, -2.4, 1.8, 5, 31);
  boards(g, -1.5, 1.8, 10.8, 1.8, 32);
  for (const x of [-2.1, 0, 2.1]) box(0.2, 0.26, 4.2, 0x6d4a30, x, -0.24, -0.3, g, 0.8);
  for (const x of [-2.1, -0.9]) box(0.18, 0.24, 9, 0x6d4a30, x, -0.23, 6.3, g, 0.8);
  const pile = (x: number, z: number, top: number) => {
    const p = cyl(0.15, 0.19, py + 2 + top, 0x7a5a42, x, (top - py - 2) / 2, z, g, 11);
    p.rotation.z = Math.sin(x * 7 + z) * 0.02;
    cyl(0.165, 0.165, 0.05, 0x9a7a5c, x, top, z, g, 11);
    /* weed and wet wood at the waterline */
    cyl(0.2, 0.21, 0.8, 0x33463a, x, -py + 0.3, z, g, 11);
    return p;
  };
  /* the water mirrors the four posts and rings them with foam, and runs shallow round the jetty */
  g.updateMatrixWorld();
  const at = new THREE.Vector3();
  g.localToWorld(at.set(0, 0, 2));
  WATER.uShoal.value.set(at.x, at.z, 3, 0);
  for (const [i, [x, z]] of [
    [-2.45, -2.25],
    [2.45, -2.25],
    [2.45, 1.6],
    [-2.6, 1.6],
  ].entries()) {
    g.localToWorld(at.set(x, 0.72, z));
    WATER.uPosts.value[i].set(at.x, at.z, 0.2, at.y);
    pile(x, z, 0.72);
    for (let i = 0; i < 4; i++)
      im(
        new THREE.TorusGeometry(0.175, 0.03, 6, 16).rotateX(Math.PI / 2),
        toon(0xd8c096),
        x,
        0.34 + i * 0.055,
        z,
        g,
        0.4,
      );
  }
  /* slack rope between the piles on the far side and the right */
  const rope = (a: number[], b: number[]) => {
    const from = new THREE.Vector3(a[0], 0.44, a[1]),
      to = new THREE.Vector3(b[0], 0.44, b[1]),
      mid = from.clone().lerp(to, 0.5).setY(0.02);
    im(
      new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(from, mid, to), 22, 0.032, 6),
      toon(0xd8c096),
      0,
      0,
      0,
      g,
      0.5,
    );
  };
  rope([2.45, -2.25], [2.45, 1.6]);
  rope([-2.45, -2.25], [-2.6, 1.6]);

  /* finger post, painted by hand on driftwood */
  const post = new THREE.Group();
  post.position.set(NARROW ? 1.6 : -1.75, 0, -2);
  g.add(post);
  cyl(0.055, 0.075, 2.7, 0x6d4a30, 0, 1.35, 0, post, 9).rotation.z = 0.02;
  (
    [
      ['BEACH', 2.42, -1, 0.05],
      ['HILLS', 2.06, 1, -0.06],
      ['CITY', 1.72, -1, 0.03],
    ] as const
  ).forEach(([text, y, s, tilt], i) => {
    const w = 1.02,
      h = 0.27,
      tex = canvasTex(320, 86, (c, W, H) => {
        c.fillStyle = ['#c9a878', '#b98f60', '#d3b68a'][i];
        c.fillRect(0, 0, W, H);
        c.fillStyle = 'rgba(80,48,26,.35)';
        for (let k = 0; k < 9; k++) c.fillRect((k * 71) % W, (k * 23) % H, 120, 2);
        c.fillStyle = '#5c1d1a';
        c.font = '700 60px "Barlow Condensed", sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(text, W / 2 - s * 10, H / 2 + 3);
      }),
      shape = new THREE.Shape();
    shape.moveTo((-s * w) / 2, -h / 2);
    shape.lineTo((s * w) / 2, -h / 2);
    shape.lineTo(s * (w / 2 + 0.16), 0);
    shape.lineTo((s * w) / 2, h / 2);
    shape.lineTo((-s * w) / 2, h / 2);
    const geo = new THREE.ExtrudeGeometry(shape, {depth: 0.05, bevelEnabled: false}),
      uv = geo.attributes.uv,
      p = geo.attributes.position;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, p.getX(k) / w + 0.5, p.getY(k) / h + 0.5);
    im(geo, toon(0xffffff, {map: tex, side: THREE.DoubleSide}), s * 0.34, y, 0.05, post, 0.7).rotation.z = tilt;
  });

  /* two leather cases and a rolled mat */
  const bag = (w: number, h: number, d: number, c: number, x: number, y: number, z: number, r: number) => {
    const b = new THREE.Group();
    b.position.set(x, y, z);
    b.rotation.y = r;
    g.add(b);
    box(w, h, d, c, 0, h / 2, 0, b, 0.9);
    box(w + 0.02, 0.03, d + 0.02, 0x3a2418, 0, h * 0.62, 0, b, 0.4);
    for (const s of [-1, 1]) {
      box(0.07, h + 0.02, d + 0.03, 0x4a2e1c, s * w * 0.27, h / 2, 0, b, 0.4);
      box(0.09, 0.07, 0.03, 0xd9b45a, s * w * 0.27, h * 0.62, d / 2 + 0.02, b, 0.4);
    }
    im(new THREE.TorusGeometry(0.1, 0.022, 6, 14, Math.PI), toon(0x3a2418), 0, h, 0, b, 0.5);
  };
  /* back, clear of where he does his push-ups: his feet are behind and left of where he stands */
  const bz = -1.5;
  bag(1.02, 0.6, 0.36, 0x8a5230, -1.85, 0, bz, 0.28);
  bag(0.8, 0.46, 0.32, 0xb03028, -1.8, 0.61, bz, 0.1);
  const mat = im(
    new THREE.CapsuleGeometry(0.11, 0.6, 4, 12).rotateZ(Math.PI / 2),
    toon(0x3f6f6a),
    -1.8,
    1.19,
    bz,
    g,
    0.7,
  );
  mat.rotation.y = 0.15;
}
