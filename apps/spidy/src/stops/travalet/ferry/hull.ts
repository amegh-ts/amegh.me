import * as THREE from 'three';
import {canvasTex} from '@/engine/lib/canvas';
import {flat, toon} from '@/engine/lib/materials';
import {box, cyl} from '@/engine/lib/props';
import {makeRandom} from '@/engine/lib/random';
import {im, mesh} from '@/engine/lib/shapes';

/* drawn in its own units and scaled up by the scene: a storey is 1.15, a window a third of that, the rail at his waist */
const SLATE = 0x0b1f33,
  BOOT = 0x87352a,
  WHITE = 0xe6e0d0,
  ROOF = 0x80868a,
  RUST = 0x7a4a34;
export const LONG = 8,
  WIDE = 1.25,
  /** the top of the hull and of the upper cabins, above the waterline */ HULL = 1.1,
  CABINS = 3.45;

/** the hull takes only part of the haze, so that she stays a dark shape in a bright morning or noon */
function throughHaze<T extends THREE.Material>(m: T) {
  const made = m.onBeforeCompile;
  m.onBeforeCompile = (s, renderer) => {
    made.call(m, s, renderer);
    s.fragmentShader = s.fragmentShader.replace(
      '#include <fog_fragment>',
      `gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,.28*(1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth)));`,
    );
  };
  m.customProgramCacheKey = () => 'hull';
  return m;
}

/** outline of one half seen from above: straight sides, then a long pointed bow */
const plan = (s: number, inset: number, long = LONG) => {
  const w = WIDE - inset,
    shape = new THREE.Shape();
  shape.moveTo(0, -w);
  shape.lineTo(s * long * 0.6, -w);
  shape.bezierCurveTo(s * long * 0.8, -w, s * long * 0.93, -w * 0.45, s * (long - inset), 0);
  shape.bezierCurveTo(s * long * 0.93, w * 0.45, s * long * 0.8, w, s * long * 0.6, w);
  shape.lineTo(0, w);
  return shape;
};
/** the waterline of one half as angles and distances, for the foam round it */
export const hullLine = (s: number) =>
  Array.from({length: 60}, (_, i) => {
    const a = (i / 60) * Math.PI * 2,
      x = Math.sin(a) * s,
      z = Math.abs(Math.cos(a));
    /* from the middle of the break: the bow is far, the sides are near */
    const r =
      x > 0 ? Math.min(LONG / Math.max(0.05, x), WIDE / Math.max(0.05, z)) : Math.min(0.5, WIDE / Math.max(0.05, z));
    return [a, Math.min(r, LONG - 2.4 * z)];
  });

/** lifts the deck line toward the bow and, low down, draws the bow in: a flared stem over a fine waterline */
function sheer(geo: THREE.BufferGeometry, y: number) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = Math.min(1, Math.abs(p.getX(i)) / LONG),
      high = y + p.getY(i);
    p.setZ(i, p.getZ(i) * (1 - 0.6 * u ** 4 * (1 - Math.min(1, Math.max(0, high / HULL)))));
    if (high > 0.5) p.setY(i, p.getY(i) + 0.5 * u ** 4);
  }
  geo.computeVertexNormals();
  return geo;
}

/** one half of a harbour ferry; the broken side is at x 0, the ship runs along `s` */
export function half(parent: THREE.Object3D, s: number) {
  const g = new THREE.Group(),
    rnd = makeRandom(s > 0 ? 91 : 73);
  parent.add(g);
  const slab = (shape: THREE.Shape, y: number, h: number, c: THREE.Material, ink = 1, bent = false) => {
    const geo = new THREE.ExtrudeGeometry(shape, {depth: h, bevelEnabled: false, curveSegments: 14}).rotateX(
      -Math.PI / 2,
    );
    return im(bent ? sheer(geo, y) : geo, c, 0, y, 0, g, ink);
  };
  const white = toon(WHITE),
    roof = toon(ROOF),
    boot = toon(BOOT);
  /* red bottom paint and boot stripe, a slate hull, a white sheer strake and the deck */
  slab(plan(s, 0.14), -0.8, 0.58, boot, 0.6, true);
  slab(plan(s, 0.02), -0.22, 0.42, boot, 0.6, true);
  slab(plan(s, 0), 0.2, 0.74, throughHaze(toon(SLATE)), 1, true);
  slab(plan(s, -0.04), 0.94, 0.12, white, 0.6, true);
  slab(plan(s, 0.04), 1.06, 0.04, roof, 0.4, true);

  /* only the glass is painted, so the walls take the light and the panes glow after dark */
  const panes = (n: number, wide: number, tall: number) =>
    canvasTex(1024, 96, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      for (let i = 0; i < n; i++) {
        const step = w / n,
          x = i * step + (step * (1 - wide)) / 2;
        c.fillStyle = '#1f3340';
        c.fillRect(x, (h * (1 - tall)) / 2, step * wide, h * tall);
        if (rnd() < 0.4) {
          c.fillStyle = '#e8b766';
          c.fillRect(x + 2, (h * (1 - tall)) / 2 + 2, step * wide - 4, h * tall - 4);
        }
        /* a weep of rust under one now and then */
        if (rnd() < 0.2) {
          c.fillStyle = 'rgba(122,74,52,.6)';
          c.fillRect(x + step * wide * rnd(0.2, 0.7), (h * (1 + tall)) / 2, 3, rnd(8, 22));
        }
      }
      c.fillStyle = 'rgba(70,70,76,.45)';
      c.fillRect(0, h - 3, w, 3);
    });
  const sides = (tex: THREE.Texture, long: number, h: number, x: number, y: number, z: number) => {
    for (const side of [-1, 1]) {
      const m = mesh(
        new THREE.PlaneGeometry(long, h),
        flat(0xffffff, {map: tex, transparent: true}),
        x,
        y,
        side * (z + 0.012),
        g,
      );
      if (side < 0) m.rotation.y = Math.PI;
    }
  };
  /* portholes and streaks along the hull */
  sides(
    canvasTex(1024, 96, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      for (let i = 0; i < 12; i++) {
        const x = (i + 0.5) * (w / 12);
        c.fillStyle = '#c9d2d4';
        c.beginPath();
        c.arc(x, h * 0.34, 11, 0, 7);
        c.fill();
        c.fillStyle = '#132530';
        c.beginPath();
        c.arc(x, h * 0.34, 7, 0, 7);
        c.fill();
        if (rnd() < 0.55) {
          c.fillStyle = 'rgba(150,86,52,.55)';
          c.fillRect(x - 3 + rnd(-6, 6), h * 0.46, 4, rnd(14, 46));
        }
      }
      c.fillStyle = 'rgba(10,22,30,.4)';
      for (let i = 1; i < 7; i++) c.fillRect(i * (w / 7), 0, 2, h);
    }),
    LONG * 0.6,
    0.74,
    s * LONG * 0.3,
    0.57,
    WIDE,
  );
  const cabin = (y: number, h: number, long: number, inset: number, n: number) => {
    slab(plan(s, inset, long), y, h, white, 0.8);
    sides(panes(n, 0.56, 0.48), long * 0.6, h, s * long * 0.3, y + h / 2, WIDE - inset);
  };
  cabin(1.1, 1.15, 6.6, 0.22, 13);
  slab(plan(s, 0.04, 6.9), 2.25, 0.08, roof, 0.6);
  cabin(2.33, 1.05, 5.0, 0.36, 10);
  slab(plan(s, 0.22, 5.4), 3.38, 0.07, roof, 0.6);

  /* thin rails, waist high on each deck */
  const rail = (y: number, long: number, inset: number, lift: boolean) => {
    const pts = plan(s, inset, long)
        .getSpacedPoints(56)
        .map(p => new THREE.Vector3(p.x, y + (lift ? 0.5 * Math.min(1, Math.abs(p.x) / LONG) ** 4 : 0), -p.y)),
      seg: number[] = [];
    pts.forEach((p, i) => {
      seg.push(p.x, p.y, p.z, p.x, p.y + 0.42, p.z);
      if (i) for (const k of [0.22, 0.42]) seg.push(pts[i - 1].x, pts[i - 1].y + k, pts[i - 1].z, p.x, p.y + k, p.z);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3));
    g.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({color: 0xd9d6cc})));
  };
  rail(1.1, 7.9, 0.04, true);
  rail(2.33, 6.8, 0.08, false);
  rail(3.45, 5.3, 0.24, false);

  /* the wheelhouse forward on one half, the funnel aft on the other */
  if (s > 0) {
    box(1.5, 0.82, 1.5, WHITE, 3.9, 3.86, 0, g, 0.8);
    box(1.53, 0.3, 1.53, 0x1f3340, 3.9, 3.98, 0, g, 0.3);
    for (let i = -2; i <= 2; i++) box(0.04, 0.3, 1.55, WHITE, 3.9 + i * 0.3, 3.98, 0, g, 0);
    box(1.85, 0.09, 1.85, ROOF, 3.95, 4.32, 0, g, 0.6);
    cyl(0.025, 0.04, 2.1, WHITE, 3.5, 5.35, 0, g, 6);
    box(0.04, 0.04, 1.1, WHITE, 3.5, 5.7, 0, g, 0.3);
    box(0.5, 0.08, 0.12, WHITE, 3.5, 6.1, 0, g, 0.3);
    cyl(0.015, 0.02, 1.4, WHITE, LONG - 0.7, 2.0, 0, g, 5);
  } else {
    const stack = cyl(0.34, 0.4, 1.15, BOOT, -2.6, 4.0, 0, g, 16);
    stack.scale.z = 0.8;
    const cap = cyl(0.355, 0.355, 0.28, 0x22222a, -2.6, 4.72, 0, g, 16);
    cap.scale.z = 0.8;
    cyl(0.015, 0.02, 1.5, WHITE, -LONG + 0.6, 2.1, 0, g, 5);
  }
  for (const side of [-1, 1]) {
    for (const x of [1.3, 4.6])
      im(new THREE.TorusGeometry(0.15, 0.045, 6, 14), toon(0xc8482c), s * x, 1.45, side * (WIDE + 0.01), g, 0.3);
    /* a lifeboat on its davits */
    const skiff = im(
      new THREE.CapsuleGeometry(0.2, 1.1, 4, 10).rotateZ(Math.PI / 2),
      toon(0xc96a2e),
      s * 1.5,
      3.72,
      side * 0.72,
      g,
      0.6,
    );
    skiff.scale.y = 0.75;
    for (const x of [0.9, 2.1]) box(0.05, 0.45, 0.05, WHITE, s * x, 3.62, side * 0.72, g, 0.2);
  }

  /* the break: dark rooms between the decks, bent plates, hanging cables */
  for (const [y, h, w] of [
    [0.1, 0.9, 2.3],
    [1.14, 1.05, 2.0],
    [2.36, 0.98, 1.7],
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
    const y = rnd(0, 3.4),
      z = rnd(-1.15, 1.15) * (y > 2.3 ? 0.75 : 1),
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
    mesh(plate, toon([SLATE, WHITE, RUST][i % 3], {side: THREE.DoubleSide}), 0, y, z, g);
  }
  return g;
}
