/* the seven things caught in the web, one for each power. Each is two shapes: what takes the light (paint, metal,
   glass) and what gives its own (the pale edge of its outline, screens, lamps). Colours are painted into the corners,
   so all seven share their programs */
import * as THREE from 'three/webgpu';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {V} from '@/engine/lib/math';
import {joined, type Part} from '@/engine/lib/merge';
import {COLOURS} from './colours';

/** the pale line round every silhouette, which parts it from the wall behind */
const PALE = 0xfff1d6,
  EDGE = 0.032,
  INK = 0x17131f,
  CREAM = 0xfff0d2,
  STEEL = 0xb9bfca;

function outline(w: number, h: number, r: number) {
  const s = new THREE.Shape(),
    x = w / 2,
    y = h / 2;
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y);
  s.absarc(x - r, -y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x, y - r);
  s.absarc(x - r, y - r, r, 0, Math.PI / 2, false);
  s.lineTo(-x + r, y);
  s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-x, -y + r);
  s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}
/** a flat piece with rounded corners, facing us */
const flat = (w: number, h: number, r: number, x = 0, y = 0, z = 0) =>
  new THREE.ShapeGeometry(outline(w, h, r), 6).translate(x, y, z);
/** a solid slab with rounded corners and a small bevel, its middle at z */
function slab(w: number, h: number, r: number, deep: number, x = 0, y = 0, z = 0) {
  const b = 0.018;
  return new THREE.ExtrudeGeometry(outline(w - b * 2, h - b * 2, Math.max(0.005, r - b)), {
    depth: deep - b * 2,
    bevelSize: b,
    bevelThickness: b,
    bevelSegments: 3,
    curveSegments: 8,
  }).translate(x, y, z - deep / 2 + b);
}
const disc = (r: number, x = 0, y = 0, z = 0) => new THREE.CircleGeometry(r, 28).translate(x, y, z);
/** the same shade, darker or lighter */
const shade = (c: number, k: number) => new THREE.Color(c).multiplyScalar(k).getHex();

export interface Thing {
  /** takes the light */ body: THREE.BufferGeometry;
  /** gives its own */ lit: THREE.BufferGeometry;
  w: number;
  h: number;
  /** how far its face stands out of the web */ deep: number;
}

type Make = (colour: number, body: Part[], lit: Part[]) => [w: number, h: number, deep: number];
const part = (list: Part[]) => (geo: THREE.BufferGeometry, color: number) => void list.push({geo, color});

/* Frontend: a browser window */
const browser: Make = (c, body, lit) => {
  const b = part(body),
    l = part(lit);
  l(flat(1.14 + EDGE * 2, 0.9 + EDGE * 2, 0.11), PALE);
  b(slab(1.14, 0.9, 0.09, 0.12), c);
  l(flat(1.04, 0.64, 0.03, 0, -0.09, 0.064), CREAM);
  for (const [i, dot] of [0xffffff, 0xffe27a, 0x8cf09a].entries()) l(disc(0.033, -0.46 + i * 0.09, 0.34, 0.064), dot);
  l(flat(0.62, 0.085, 0.04, 0.17, 0.34, 0.064), CREAM);
  b(slab(0.96, 0.15, 0.025, 0.04, 0, 0.13, 0.075), 0x24477f);
  l(flat(0.3, 0.035, 0.015, -0.27, 0.13, 0.099), CREAM);
  b(slab(0.26, 0.39, 0.025, 0.04, -0.35, -0.19, 0.075), c);
  for (const x of [0.01, 0.34]) {
    b(slab(0.29, 0.22, 0.025, 0.04, x, -0.105, 0.075), x > 0.2 ? 0x2f9e8f : 0x3b6fd0);
    l(flat(0.27, 0.035, 0.015, x, -0.285, 0.068), 0x8a8494);
    l(flat(0.19, 0.035, 0.015, x - 0.04, -0.355, 0.068), 0xaaa4b2);
  }
  return [1.14, 0.9, 0.1];
};

/* Backend: a rack unit of three servers */
const rack: Make = (c, body, lit) => {
  const b = part(body),
    l = part(lit);
  l(flat(1.04 + EDGE * 2, 0.86 + EDGE * 2, 0.07), PALE);
  l(flat(1.2 + EDGE, 0.8 + EDGE, 0.03, 0, 0, -0.01), PALE);
  b(slab(1.18, 0.78, 0.02, 0.06), STEEL);
  b(slab(1.04, 0.86, 0.05, 0.26), c);
  for (let i = 0; i < 3; i++) {
    const y = 0.265 - i * 0.265;
    b(slab(0.94, 0.22, 0.025, 0.05, 0, y, 0.135), INK);
    for (let k = 0; k < 7; k++) l(flat(0.026, 0.13, 0.01, -0.4 + k * 0.058, y, 0.163), 0x6d7488);
    l(disc(0.036, 0.2, y, 0.163), i === 1 ? 0xffc23a : 0x6dff8f);
    l(disc(0.036, 0.31, y, 0.163), 0x6dff8f);
    l(flat(0.05, 0.1, 0.012, 0.41, y, 0.163), 0x8ad8ff);
  }
  for (const x of [-0.56, 0.56]) for (const y of [-0.3, 0.3]) l(disc(0.02, x, y, 0.034), INK);
  return [1.2, 0.86, 0.16];
};

/* Mobile: a phone */
const phone: Make = (c, body, lit) => {
  const b = part(body),
    l = part(lit);
  l(flat(0.64 + EDGE * 2, 1.12 + EDGE * 2, 0.14), PALE);
  b(slab(0.64, 1.12, 0.12, 0.11), c);
  b(slab(0.57, 1.04, 0.09, 0.03, 0, 0, 0.055), 0x10162e);
  l(flat(0.19, 0.055, 0.027, 0, 0.45, 0.073), 0x000000);
  l(flat(0.46, 0.2, 0.04, 0, 0.27, 0.072), 0x2a55c8);
  l(flat(0.26, 0.035, 0.015, -0.07, 0.3, 0.074), CREAM);
  const icons = [0xff8a3d, 0x4ad0c0, 0xffd23e, 0xff5c8a, 0x7fd858, 0x5ab0ff, 0xb58cff, 0xffffff, 0xff6a5a];
  icons.forEach((colour, i) =>
    l(flat(0.11, 0.11, 0.028, -0.155 + (i % 3) * 0.155, 0.04 - Math.floor(i / 3) * 0.155, 0.072), colour),
  );
  l(flat(0.22, 0.022, 0.011, 0, -0.465, 0.073), CREAM);
  b(new RoundedBoxGeometry(0.035, 0.2, 0.05, 2, 0.015).translate(0.335, 0.22, 0), shade(c, 0.7));
  return [0.64, 1.12, 0.09];
};

/* Data: a stack of database drums */
const drums: Make = (c, body, lit) => {
  const b = part(body),
    l = part(lit),
    r = 0.43;
  l(flat(r * 2 + EDGE * 2, 0.92 + EDGE * 2, 0.13), PALE);
  for (let i = 0; i < 3; i++) {
    const y = 0.28 - i * 0.3;
    b(new THREE.CylinderGeometry(r, r, 0.25, 36).translate(0, y, 0), c);
    b(new THREE.CylinderGeometry(r * 0.82, r * 0.82, 0.02, 36).translate(0, y + 0.13, 0), shade(c, 1.5));
    for (const edge of [-0.115, 0.115])
      l(
        new THREE.TorusGeometry(r, 0.014, 6, 40).rotateX(Math.PI / 2).translate(0, y + edge, 0),
        edge > 0 ? 0xd9ccff : 0x8f78d8,
      );
    for (const [k, dot] of [0x7dffb0, CREAM, CREAM].entries())
      l(new THREE.SphereGeometry(0.028, 10, 8).translate(-0.17 + k * 0.085, y, r - 0.012 - k * 0.001), dot);
  }
  return [r * 2, 0.94, r];
};

/* Cloud: sculpted, soft and solid */
const cloud: Make = (c, body, lit) => {
  const b = part(body),
    l = part(lit);
  const puffs: [number, number, number][] = [
    [-0.36, -0.1, 0.24],
    [-0.12, 0.08, 0.32],
    [0.22, 0.04, 0.29],
    [0.42, -0.12, 0.21],
    [0.05, -0.14, 0.27],
  ];
  for (const [x, y, r] of puffs) {
    l(disc(r + EDGE, x, y, -0.02), 0xffffff);
    b(new THREE.SphereGeometry(r, 28, 20).scale(1, 1, 0.55).translate(x, y, 0), c);
  }
  l(flat(0.82 + EDGE, 0.2 + EDGE * 2, 0.11, 0.02, -0.27, -0.02), 0xffffff);
  b(slab(0.82, 0.2, 0.1, 0.22, 0.02, -0.27), c);
  return [1.24, 0.78, 0.17];
};

/* Payments: a bank card with its chip, no name and no number on it */
const bankCard: Make = (c, body, lit) => {
  const b = part(body),
    l = part(lit);
  l(flat(1.18 + EDGE * 2, 0.76 + EDGE * 2, 0.11), PALE);
  b(slab(1.18, 0.76, 0.09, 0.06), c);
  l(flat(1.18, 0.13, 0.002, 0, 0.21, 0.033), INK);
  l(flat(0.25, 0.19, 0.04, -0.33, -0.03, 0.034), 0xf6f1e2);
  l(flat(0.25, 0.012, 0.004, -0.33, -0.03, 0.036), 0x6b5a28);
  for (const x of [-0.375, -0.285]) l(flat(0.012, 0.19, 0.004, x, -0.03, 0.036), 0x6b5a28);
  for (let i = 0; i < 3; i++)
    l(new THREE.RingGeometry(0.05 + i * 0.045, 0.072 + i * 0.045, 18, 1, -0.75, 1.5).translate(0.3, -0.04, 0.035), INK);
  b(slab(0.46, 0.055, 0.02, 0.02, -0.23, -0.25, 0.036), shade(c, 0.55));
  b(slab(0.18, 0.055, 0.02, 0.02, 0.16, -0.25, 0.036), shade(c, 0.55));
  return [1.18, 0.76, 0.05];
};

/* Quality: an enamel badge with a check mark */
const badge: Make = (c, body, lit) => {
  const b = part(body),
    l = part(lit);
  const round = (r: number, deep: number) => new THREE.CylinderGeometry(r, r, deep, 44).rotateX(Math.PI / 2);
  l(disc(0.5 + EDGE), PALE);
  b(round(0.5, 0.09), 0xd9a533);
  b(round(0.43, 0.06).translate(0, 0, 0.035), shade(c, 0.6));
  l(new THREE.TorusGeometry(0.355, 0.012, 6, 48).translate(0, 0, 0.068), 0xffd77a);
  const tick = new THREE.Shape(
    [
      [-0.26, 0.02],
      [-0.17, 0.11],
      [-0.07, 0.01],
      [0.19, 0.24],
      [0.27, 0.15],
      [-0.07, -0.18],
    ].map(([x, y]) => new THREE.Vector2(x, y - 0.02)),
  );
  l(new THREE.ExtrudeGeometry(tick, {depth: 0.05, bevelEnabled: false}).translate(0, 0, 0.055), CREAM);
  return [1, 1, 0.1];
};

export function makeThings(): Thing[] {
  return [browser, rack, phone, drums, cloud, bankCard, badge].map((make, i) => {
    const body: Part[] = [],
      lit: Part[] = [],
      [w, h, deep] = make(COLOURS[i], body, lit);
    const out = {body: joined(body).body, lit: joined(lit).body, w, h, deep};
    for (const {geo} of [...body, ...lit]) geo.dispose();
    return out;
  });
}

/** strands thrown over its corners and out to the web behind, each end in a gob: it holds, and hides nothing that
    says what the thing is */
export function strands({w, h, deep}: Thing, rnd: (a: number, b?: number) => number) {
  const gob = new THREE.IcosahedronGeometry(1, 1),
    parts: Part[] = [],
    q = new THREE.Quaternion(),
    one = V(1, 1, 1);
  const thread = (from: THREE.Vector3, to: THREE.Vector3, thick: number) => {
    const long = from.distanceTo(to),
      geo = new THREE.CylinderGeometry(thick * 0.6, thick, long, 5);
    q.setFromUnitVectors(V(0, 1, 0), to.clone().sub(from).normalize());
    geo.applyMatrix4(new THREE.Matrix4().compose(from.clone().lerp(to, 0.5), q, one));
    parts.push({geo});
  };
  const blob = (at: THREE.Vector3, r: number) =>
    parts.push({
      geo: gob
        .clone()
        .scale(r, r * 0.8, r * 0.5)
        .translate(at.x, at.y, at.z),
    });
  const x = w / 2,
    y = h / 2,
    front = deep + 0.022;
  for (const [sx, sy] of [
    [-1, 1],
    [1, 1],
    [-1, -1],
    [1, -1],
  ]) {
    /* over the corner, from one side to the other */
    const a = V(sx * x * rnd(0.3, 0.55), sy * (y + 0.01), front),
      b = V(sx * (x + 0.01), sy * y * rnd(0.3, 0.55), front),
      out = V(sx * (x + rnd(0.13, 0.22)), sy * (y + rnd(0.08, 0.18)), -0.1);
    thread(a, b, 0.0085);
    blob(a, 0.028);
    blob(b, 0.028);
    thread(a.clone().lerp(b, 0.5), out, 0.009);
    blob(out, 0.026);
  }
  const out = joined(parts).body;
  for (const {geo} of parts) geo.dispose();
  gob.dispose();
  return out;
}
