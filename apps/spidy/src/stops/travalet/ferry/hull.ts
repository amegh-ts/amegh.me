import * as THREE from 'three';
import {canvasTex} from '@/engine/lib/canvas';
import {flat, toon} from '@/engine/lib/materials';
import {box, cyl} from '@/engine/lib/props';
import {makeRandom} from '@/engine/lib/random';
import {im, mesh} from '@/engine/lib/shapes';

const ORANGE = 0xd8641c,
  CREAM = 0xf3e6cc,
  LONG = 5.2,
  WIDE = 1.3;

/** outline of one half seen from above: straight sides, then a rounded bow */
const plan = (s: number, inset: number, long = LONG) => {
  const w = WIDE - inset,
    shape = new THREE.Shape();
  shape.moveTo(0, -w);
  shape.lineTo(s * long * 0.58, -w);
  shape.bezierCurveTo(s * long * 0.86, -w, s * (long - inset), -w * 0.55, s * (long - inset), 0);
  shape.bezierCurveTo(s * (long - inset), w * 0.55, s * long * 0.86, w, s * long * 0.58, w);
  shape.lineTo(0, w);
  return shape;
};
/** the waterline of one half as angles and distances, for the foam round it */
export const hullLine = (s: number) =>
  Array.from({length: 40}, (_, i) => {
    const a = (i / 40) * Math.PI * 2,
      x = Math.sin(a) * s,
      z = Math.abs(Math.cos(a));
    /* from the middle of the break: the bow is far, the sides are near */
    const r =
      x > 0 ? Math.min(LONG / Math.max(0.05, x), WIDE / Math.max(0.05, z)) : Math.min(0.5, WIDE / Math.max(0.05, z));
    return [a, Math.min(r, LONG - 1.3 * z)];
  });

/** one half of a harbour ferry; the broken side is at x 0, the ship runs along `s` */
export function half(parent: THREE.Object3D, s: number) {
  const g = new THREE.Group(),
    rnd = makeRandom(s > 0 ? 91 : 73);
  parent.add(g);
  const slab = (shape: THREE.Shape, y: number, h: number, c: THREE.Material, ink = 1) =>
    im(
      new THREE.ExtrudeGeometry(shape, {depth: h, bevelEnabled: false, curveSegments: 10}).rotateX(-Math.PI / 2),
      c,
      0,
      y,
      0,
      g,
      ink,
    );
  const orange = toon(ORANGE),
    cream = toon(CREAM),
    dark = toon(0x2b2a33),
    deck = toon(0x8d8f93);
  slab(plan(s, 0.12), -0.5, 0.5, toon(0x4a1f1a));
  slab(plan(s, 0), 0, 0.9, orange);
  slab(plan(s, -0.04), 0.82, 0.1, dark, 0.6);
  slab(plan(s, 0.02), 0.92, 0.06, deck, 0.6);

  /* cabins: rows of windows with frames, lit inside */
  const windows = (n: number, tall: number) =>
    canvasTex(1024, 128, (c, w, h) => {
      c.fillStyle = '#f3e6cc';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#d8641c';
      c.fillRect(0, h - 16, w, 16);
      for (let i = 0; i < n; i++) {
        const step = w / n,
          x = i * step + step * 0.14,
          ww = step * 0.72;
        c.fillStyle = '#6b4a34';
        c.fillRect(x - 3, 18, ww + 6, h * tall + 6);
        const shine = c.createLinearGradient(0, 20, 0, 20 + h * tall);
        shine.addColorStop(0, '#2b4257');
        shine.addColorStop(0.55, rnd() < 0.55 ? '#ffce84' : '#41607a');
        shine.addColorStop(1, '#223244');
        c.fillStyle = shine;
        c.fillRect(x, 21, ww, h * tall);
      }
    });
  const cabin = (y: number, h: number, long: number, inset: number, n: number) => {
    slab(plan(s, inset, long), y, h, cream);
    const tex = windows(n, 0.56);
    for (const side of [-1, 1]) {
      const m = mesh(
        new THREE.PlaneGeometry(long * 0.57, h * 0.94),
        flat(0xffffff, {map: tex}),
        s * long * 0.29,
        y + h / 2,
        side * (WIDE - inset + 0.012),
        g,
      );
      if (side < 0) m.rotation.y = Math.PI;
    }
  };
  cabin(0.98, 0.72, 4.5, 0.16, 9);
  slab(plan(s, 0.02, 4.9), 1.7, 0.07, deck, 0.7);
  cabin(1.77, 0.66, 3.7, 0.3, 8);
  slab(plan(s, 0.14, 4.2), 2.43, 0.07, orange, 0.8);

  /* railings on both decks */
  const rail = (y: number, long: number, inset: number) => {
    const pts = plan(s, inset, long)
        .getSpacedPoints(34)
        .map(p => new THREE.Vector3(p.x, y, -p.y)),
      seg: number[] = [];
    pts.forEach((p, i) => {
      seg.push(p.x, y, p.z, p.x, y + 0.26, p.z);
      if (i) for (const k of [0.13, 0.26]) seg.push(pts[i - 1].x, y + k, pts[i - 1].z, p.x, y + k, p.z);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3));
    g.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({color: 0xfff5e1})));
  };
  rail(0.98, 5.1, 0.06);
  rail(1.77, 4.8, 0.08);
  rail(2.5, 4.1, 0.2);

  /* bridge, funnel, mast, life rings, a lifeboat */
  box(0.95, 0.5, 1.3, CREAM, s * 2.7, 2.75, 0, g, 0.8);
  box(0.98, 0.2, 1.33, 0x22344a, s * 2.7, 2.83, 0, g, 0.4);
  box(1.15, 0.06, 1.5, ORANGE, s * 2.7, 3.03, 0, g, 0.7);
  const stack = cyl(0.27, 0.32, 0.95, 0x24222c, s * 1.1, 2.95, 0, g, 18);
  stack.scale.z = 1.35;
  const band = cyl(0.292, 0.3, 0.26, ORANGE, s * 1.1, 3.1, 0, g, 18);
  band.scale.z = 1.35;
  cyl(0.02, 0.03, 1.1, 0xf3e6cc, s * 2.9, 3.55, 0, g, 6);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++)
      im(
        new THREE.TorusGeometry(0.1, 0.032, 7, 16),
        toon(i % 2 ? 0xffffff : 0xe03a28),
        s * (0.9 + i * 1.15),
        1.9,
        side * (WIDE - 0.25),
        g,
        0.4,
      );
    im(
      new THREE.CapsuleGeometry(0.13, 0.62, 4, 10).rotateZ(Math.PI / 2),
      toon(0xf0722a),
      s * 1.9,
      2.66,
      side * 0.88,
      g,
      0.6,
    );
  }

  /* the break: dark rooms between the decks, bent plates, hanging cables */
  for (const [y, h, w] of [
    [0.06, 0.78, 2.4],
    [1.05, 0.6, 2.1],
    [1.83, 0.54, 1.85],
  ])
    mesh(
      new THREE.PlaneGeometry(w, h),
      flat(0x1c1418, {side: THREE.DoubleSide}),
      s * -0.012,
      y + h / 2,
      0,
      g,
    ).rotation.y = Math.PI / 2;
  for (let i = 0; i < 26; i++) {
    const y = rnd(0, 2.45),
      z = rnd(-1.15, 1.15) * (y > 1.7 ? 0.8 : 1),
      plate = new THREE.BufferGeometry(),
      a = rnd(0.1, 0.34);
    plate.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [0, -a * 0.6, -a * 0.5, 0, a * 0.5, -a * 0.2, -s * rnd(0.15, 0.5), rnd(-0.1, 0.1), a * 0.3],
        3,
      ),
    );
    plate.computeVertexNormals();
    mesh(plate, toon([ORANGE, CREAM, 0x6b3a2a][i % 3], {side: THREE.DoubleSide}), 0, y, z, g);
  }
  return g;
}
