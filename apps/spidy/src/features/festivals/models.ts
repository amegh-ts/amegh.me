/* the things a festival here is really kept with, modelled near enough to be looked at closely: brass and bell metal,
 * clay, fruit, cloth. Every shape carries its colour point by point (darker in the hollows) and what it is made of, so
 * a whole table of them is one drawing call. One unit is 59 cm. `y` 0 is where a thing stands, its front to +z */
import * as THREE from 'three';
import {makeRandom} from '@/engine/lib/random';
import {merge, v} from './shapes';
import type {Surf} from './surface';

/* roughness, metalness, own light after dark */
export const BRASS: Surf = [0.24, 1, 0],
  BRONZE: Surf = [0.36, 0.95, 0],
  STEEL: Surf = [0.2, 1, 0],
  CLAY: Surf = [0.92, 0, 0],
  SKIN: Surf = [0.42, 0, 0],
  CLOTH: Surf = [0.9, 0, 0],
  WOOD: Surf = [0.66, 0, 0],
  WET: Surf = [0.08, 0, 0],
  LEAF: Surf = [0.5, 0, 0],
  FLAME: Surf = [0.6, 0, 1.6];

export const TONE = {
  brass: 0xd8a03a,
  bronze: 0xa8743a,
  copper: 0xb8683c,
  clay: 0xb0603a,
  wood: 0x5a3422,
  cream: 0xf4ecd6,
  gold: 0xc8982e,
} as const;

type Paint = number | ((p: THREE.Vector3, n: THREE.Vector3) => THREE.Color | number);
const P = new THREE.Vector3(),
  N = new THREE.Vector3(),
  C = new THREE.Color();

/** colours a shape and says what it is made of. Its own normals are kept, so what is round stays round */
export function fine(geo: THREE.BufferGeometry, paint: Paint, surf: Surf) {
  const g = geo.index ? geo.toNonIndexed() : geo,
    {position, normal} = g.attributes,
    n = position.count,
    color = new Float32Array(n * 3),
    made = new Float32Array(n * 3);
  if (typeof paint === 'number') C.set(paint);
  for (let i = 0; i < n; i++) {
    if (typeof paint === 'function') {
      const c = paint(P.fromBufferAttribute(position, i), N.fromBufferAttribute(normal, i));
      if (typeof c === 'number') C.set(c);
      else C.copy(c);
    }
    C.toArray(color, i * 3);
    made.set(surf, i * 3);
  }
  for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.setAttribute('aSurf', new THREE.BufferAttribute(made, 3));
  return g;
}

const mixed = new THREE.Color(),
  other = new THREE.Color();
/** a colour between two */
export const blend = (a: number, b: number, f: number) => mixed.set(a).lerp(other.set(b), Math.max(0, Math.min(1, f)));

/** turned on a lathe through `points` [radius, height]. A radius given twice in a row keeps a sharp edge */
export function turned(points: number[][], paint: Paint, surf: Surf, round = 28, smooth = 3) {
  const line: THREE.Vector2[] = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const [a, b] = [points[i], points[i + 1]],
      before = points[i - 1] ?? a,
      after = points[i + 2] ?? b;
    for (let k = 0; k < smooth; k++) {
      const t = k / smooth,
        at = (j: number) =>
          0.5 *
          (2 * a[j] +
            (b[j] - before[j]) * t +
            (2 * before[j] - 5 * a[j] + 4 * b[j] - after[j]) * t * t +
            (3 * a[j] - before[j] - 3 * b[j] + after[j]) * t * t * t);
      line.push(new THREE.Vector2(Math.max(0.0005, at(0)), at(1)));
    }
  }
  const [r, y] = points[points.length - 1];
  line.push(new THREE.Vector2(Math.max(0.0005, r), y));
  return fine(new THREE.LatheGeometry(line, round), paint, surf);
}

/** a round bar bent along points, `r` thick or thick by `f` (0 to 1 along it) */
export function bent(
  path: THREE.Vector3[],
  r: number | ((f: number) => number),
  paint: Paint,
  surf: Surf,
  steps = 12,
  sides = 7,
) {
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), steps, 1, sides),
    curve = g.parameters.path,
    p = g.attributes.position;
  for (let i = 0; i <= steps; i++) {
    const c = curve.getPointAt(i / steps),
      k = typeof r === 'number' ? r : Math.max(0.0008, r(i / steps));
    for (let j = 0; j <= sides; j++) {
      const n = i * (sides + 1) + j;
      P.fromBufferAttribute(p, n).sub(c).multiplyScalar(k).add(c);
      p.setXYZ(n, P.x, P.y, P.z);
    }
  }
  return fine(g, paint, surf);
}

/** a round thing pushed about by `shape`, which gets a point of the unit ball and changes it */
export function lump(shape: (p: THREE.Vector3) => void, paint: Paint, surf: Surf, across = 18, down = 12) {
  const g = new THREE.SphereGeometry(1, across, down),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    shape(P.fromBufferAttribute(p, i));
    p.setXYZ(i, P.x, P.y, P.z);
  }
  g.computeVertexNormals();
  /* the seam and the two ends are many points in one place: they must agree on their normals */
  const n = g.attributes.normal;
  for (let j = 0; j <= down; j++) {
    const a = j * (across + 1),
      b = a + across;
    N.fromBufferAttribute(n, a).add(P.fromBufferAttribute(n, b)).normalize();
    n.setXYZ(a, N.x, N.y, N.z);
    n.setXYZ(b, N.x, N.y, N.z);
  }
  return fine(g, paint, surf);
}

/** a box with its edges taken off */
export function block(w: number, h: number, d: number, paint: Paint, surf: Surf, edge = 0.02) {
  const e = Math.min(edge, w / 3, h / 3, d / 3),
    s = new THREE.Shape();
  s.moveTo(-w / 2 + e, -h / 2 + e);
  s.lineTo(w / 2 - e, -h / 2 + e);
  s.lineTo(w / 2 - e, h / 2 - e);
  s.lineTo(-w / 2 + e, h / 2 - e);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: d - e * 2,
    bevelThickness: e,
    bevelSize: e,
    bevelSegments: 1,
    steps: 1,
  }).translate(0, 0, -d / 2 + e);
  return fine(g, paint, surf);
}

/** a leaf or a petal: long, pointed, folded along its middle and drooping. It lies along +x from the origin */
export function blade(long: number, wide: number, droop: number, paint: Paint, fold = 0.25, steps = 6, surf = LEAF) {
  const g = new THREE.PlaneGeometry(1, 1, steps, 2),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const f = p.getX(i) + 0.5,
      s = p.getY(i) * 2,
      w = wide * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + f * 0.94)), 0.7);
    p.setXYZ(i, f * long, Math.abs(s) * w * fold - droop * f * f, s * w);
  }
  g.computeVertexNormals();
  return fine(g, paint, surf);
}

/** both faces of a thin thing: the material draws both, but shading wants a normal to each */
export const all = (...parts: (THREE.BufferGeometry | THREE.BufferGeometry[])[]) => merge(parts.flat());

/* ---- metal ---- */

/** worn metal: bright where hands polish it, dark where they do not reach */
const metal =
  (base: number, dark = 0.45) =>
  (_: THREE.Vector3, n: THREE.Vector3) =>
    C.set(base).multiplyScalar(1 - dark * Math.max(0, -n.y) - 0.12 * (1 - Math.abs(n.y)));

/** the lamp every home here has: a broad foot, a ringed stem, a shallow dish with five wicks and a finial. `lit`: its
 * flames are little shapes of their own (the stage adds the moving ones) */
export function nilavilakku(high = 1.5, round = 28) {
  const k = high / 1.5,
    s = (list: number[][]) => list.map(([r, y]) => [r * k, y * k]),
    dish = 0.98;
  const parts = [
    turned(
      s([
        [0.0, 0],
        [0.33, 0],
        [0.345, 0.03],
        [0.33, 0.06],
        [0.25, 0.085],
        [0.17, 0.13],
        [0.075, 0.2],
        [0.05, 0.25],
        [0.085, 0.285],
        [0.085, 0.31],
        [0.045, 0.34],
        [0.038, 0.42],
        [0.06, 0.47],
        [0.09, 0.505],
        [0.06, 0.54],
        [0.036, 0.6],
        [0.036, 0.72],
        [0.062, 0.76],
        [0.062, 0.785],
        [0.036, 0.82],
        [0.05, 0.9],
        [0.13, 0.94],
        [0.27, 0.985],
        [0.3, 1.02],
        [0.285, 1.028],
        [0.24, 0.998],
        [0.1, 0.975],
        [0.04, 0.99],
        [0.032, 1.08],
        [0.06, 1.12],
        [0.06, 1.14],
        [0.03, 1.17],
        [0.028, 1.24],
        [0.066, 1.3],
        [0.075, 1.345],
        [0.045, 1.4],
        [0.014, 1.45],
        [0.0, 1.5],
      ]),
      metal(TONE.brass),
      BRASS,
      round,
      2,
    ),
    /* oil in the dish */
    fine(
      new THREE.CircleGeometry(0.245 * k, round).rotateX(-Math.PI / 2).translate(0, (dish + 0.022) * k, 0),
      0x2a1a06,
      [0.3, 0, 0],
    ),
  ];
  const wicks: THREE.Vector3[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2,
      x = Math.sin(a),
      z = Math.cos(a),
      tip = v(x * 0.3 * k, 1.045 * k, z * 0.3 * k);
    parts.push(
      bent(
        [v(x * 0.16 * k, 1.004 * k, z * 0.16 * k), v(x * 0.25 * k, 1.02 * k, z * 0.25 * k), tip],
        0.011 * k,
        p => (Math.hypot(p.x, p.z) > 0.285 * k ? 0x2a1c14 : 0xf0e6cc),
        CLOTH,
        4,
        5,
      ),
    );
    wicks.push(tip);
  }
  return {geo: all(parts), wicks};
}

/** a wide bell-metal pan on three short feet, with two lugs */
export function uruli(r = 0.6, round = 36) {
  const k = r / 0.6,
    parts = [
      turned(
        [
          [0, 0.05],
          [0.3, 0.05],
          [0.47, 0.1],
          [0.555, 0.2],
          [0.57, 0.26],
          [0.63, 0.285],
          [0.635, 0.31],
          [0.61, 0.318],
          [0.55, 0.3],
          [0.52, 0.2],
          [0.42, 0.13],
          [0, 0.11],
        ].map(([a, y]) => [a * k, y * k]),
        p => C.set(TONE.bronze).multiplyScalar(p.y > 0.27 * k ? 1.25 : 0.7 + p.y),
        BRONZE,
        round,
      ),
    ];
  for (const s of [-1, 1])
    parts.push(
      bent(
        [v(0.6 * s, 0.29, -0.14), v(0.72 * s, 0.33, -0.1), v(0.72 * s, 0.33, 0.1), v(0.6 * s, 0.29, 0.14)].map(p =>
          p.multiplyScalar(k),
        ),
        0.022 * k,
        metal(TONE.bronze, 0.3),
        BRONZE,
        10,
        7,
      ),
    );
  return all(parts);
}

/* ---- what lies in it ---- */

const rice = makeRandom(5);
/** a heap of grain, uneven on top */
export function heap(r: number, high: number, light: number, dark: number, grains = 160) {
  const parts = [
    turned(
      [
        [r, 0],
        [r * 0.8, high * 0.45],
        [r * 0.45, high * 0.85],
        [0, high],
      ],
      dark,
      CLAY,
      26,
    ),
  ];
  const seed = new THREE.OctahedronGeometry(1, 0).scale(0.028, 0.011, 0.011),
    M = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    E = new THREE.Euler();
  for (let i = 0; i < grains; i++) {
    const a = i * 2.39996,
      f = Math.sqrt((i + 0.5) / grains),
      h = high * (1 - f * f * 0.95);
    M.compose(
      v(Math.cos(a) * f * r * 0.98, h, Math.sin(a) * f * r * 0.98),
      Q.setFromEuler(E.set(rice(-0.4, 0.4), rice(6.28), rice(-0.4, 0.4))),
      v(1, 1, 1),
    );
    parts.push(fine(seed.clone().applyMatrix4(M), i % 3 ? light : dark, CLAY));
  }
  return all(parts);
}

/** the golden cucumber of Vishu, kani vellari: long, blunt, striped with paler lines */
export function vellari(long = 0.62) {
  const k = long / 2;
  return lump(
    p => {
      const taper = 1 - 0.16 * p.x - 0.1 * p.x * p.x;
      p.set(p.x * k, p.y * 0.36 * k * taper, p.z * 0.36 * k * taper);
    },
    p => {
      const a = Math.atan2(p.z, p.y),
        line = Math.pow(Math.abs(Math.cos(a * 5)), 6),
        end = Math.pow(Math.abs(p.x) / k, 6);
      return blend(0xa87c04, 0xd0ac20, line * 0.8).lerp(other.set(0x8a7a2a), end * 0.7);
    },
    SKIN,
    30,
    18,
  );
}

/** half a coconut, its white up: husked shell with fibres, a thick white wall, a hollow */
export function coconutHalf(r = 0.17) {
  return all(
    turned(
      [
        [0, 0],
        [0.5, 0.06],
        [0.86, 0.36],
        [1, 0.8],
        [1, 0.93],
      ].map(([a, y]) => [a * r, y * r]),
      p => C.set(0x5a3820).multiplyScalar(0.75 + 0.4 * Math.abs(Math.sin(Math.atan2(p.z, p.x) * 17))),
      CLAY,
      22,
    ),
    turned(
      [
        [1, 0.93],
        [0.95, 0.95],
        [0.78, 0.94],
        [0.72, 0.8],
        [0.5, 0.52],
        [0, 0.4],
      ].map(([a, y]) => [a * r, y * r]),
      p => blend(0xfffdf4, 0xe2ddcf, 1 - p.y / r),
      SKIN,
      22,
    ),
  );
}

/** a whole one with its tuft, as it stands on a brass pot */
export function coconut(r = 0.17) {
  return all(
    lump(
      p => p.set(p.x * r * 0.94, p.y * r * 1.08 + r, p.z * r * 0.94),
      p => C.set(0x6a4526).multiplyScalar(0.7 + 0.45 * Math.abs(Math.sin(Math.atan2(p.z, p.x) * 13 + p.y * 9))),
      CLAY,
      20,
      12,
    ),
    turned(
      [
        [0.3 * r, 1.95 * r],
        [0.2 * r, 2.25 * r],
        [0.02 * r, 2.65 * r],
      ],
      0x8a6538,
      CLAY,
      7,
    ),
  );
}

export function mango(r = 0.13, ripe = 0.6) {
  return lump(
    p => {
      const lean = 0.18 * p.y;
      p.set((p.x * 1.05 + lean) * r, p.y * 1.25 * r + r, p.z * 0.85 * r);
    },
    p => blend(0x44701a, 0xb87a04, ripe + (p.y / r - 1) * 0.35 + p.x / r / 5),
    SKIN,
    16,
    12,
  );
}

/** a hand of small yellow bananas */
export function bananas(n = 7, long = 0.4) {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / (n - 1) - 0.5) * 1.7,
      row = i % 2,
      out = (f: number, y: number) =>
        v(Math.sin(a) * long * f * 0.85, y * long + row * 0.05, Math.cos(a) * long * f * 0.8);
    parts.push(
      bent(
        [out(0.05, 0.42), out(0.4, 0.34), out(0.78, 0.2), out(1, 0.24)],
        f => 0.047 * Math.pow(Math.sin(Math.PI * Math.min(0.97, 0.1 + f * 0.87)), 0.45),
        p => {
          const f = Math.hypot(p.x, p.z) / (long * 0.85);
          return blend(0xbc9400, 0x4a3c12, f > 0.92 ? 0.9 : f < 0.16 ? 0.5 : 0.06);
        },
        SKIN,
        9,
        6,
      ),
    );
  }
  parts.push(
    turned(
      [
        [0.055, 0.36 * long],
        [0.05, 0.5 * long],
        [0.03, 0.62 * long],
        [0, 0.63 * long],
      ],
      0x8a8a34,
      LEAF,
      8,
    ),
  );
  return all(parts);
}

/** a small jackfruit, all blunt spikes */
export function jackfruit(r = 0.24) {
  return all(
    lump(
      p => {
        const a = Math.atan2(p.z, p.x),
          b = Math.acos(Math.max(-1, Math.min(1, p.y))),
          spike = Math.pow(Math.abs(Math.sin(a * 11 + Math.round(b * 8) * 1.57) * Math.sin(b * 25)), 0.7);
        p.multiplyScalar(r * (1 + 0.09 * spike));
        p.y = p.y * 1.3 + r * 1.3;
      },
      (p, n) => blend(0x5f7a26, 0xa8a83c, 0.35 + n.y * 0.25 + Math.sin(p.x * 60) * Math.sin(p.y * 60) * 0.3),
      [0.75, 0, 0],
      44,
      32,
    ),
    bent([v(0, r * 2.5, 0), v(0.01, r * 2.8, 0), v(0.05, r * 3.05, 0)], 0.02, 0x5a4a2a, WOOD, 4, 6),
  );
}

/** valkannadi: the round hand mirror on its tall brass handle, standing in the uruli */
export function mirror(high = 0.95) {
  const k = high / 0.95,
    r = 0.19 * k,
    y = high - r,
    face = (g: THREE.BufferGeometry) => g.rotateX(Math.PI / 2).translate(0, y, 0);
  const rim = turned(
    [
      [0, -0.02],
      [r, -0.022],
      [r * 1.06, 0],
      [r, 0.024],
      [r * 0.86, 0.02],
      [r * 0.84, 0.01],
    ],
    metal(TONE.brass, 0.2),
    BRASS,
    36,
    2,
  );
  const glass = fine(
    new THREE.CircleGeometry(r * 0.85, 32).rotateX(-Math.PI / 2).translate(0, 0.011, 0),
    0xe4eef0,
    [0.03, 1, 0],
  );
  const beads: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    beads.push(
      fine(
        new THREE.IcosahedronGeometry(0.014 * k, 1).translate(Math.cos(a) * r * 0.95, 0.026, Math.sin(a) * r * 0.95),
        TONE.brass,
        BRASS,
      ),
    );
  }
  return all(
    face(rim),
    face(glass),
    beads.map(face),
    turned(
      [
        [0.028, 0],
        [0.034, 0.1],
        [0.02, 0.16],
        [0.03, 0.22],
        [0.018, 0.3],
        [0.026, 0.42],
        [0.044, 0.5],
        [0.03, 0.56],
      ].map(([a, b]) => [a * k, (b * k * (y - r * 0.9)) / (0.56 * k)]),
      metal(TONE.brass),
      BRASS,
      12,
    ),
  );
}

/** a length of off-white handloom folded flat, its gold border showing down the front */
export function folded(w = 0.5, d = 0.34, layers = 5, cloth: number = TONE.cream, border: number = TONE.gold) {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < layers; i++) {
    const y = 0.018 + i * 0.03;
    parts.push(
      block(w - (i % 2) * 0.012, 0.028, d, cloth, CLOTH, 0.012).translate(0, y, 0),
      block(w + 0.002 - (i % 2) * 0.012, 0.0285, 0.05, border, [0.42, 0.6, 0], 0.012).translate(0, y, d / 2 - 0.022),
    );
  }
  parts.push(
    block(w * 0.16, 0.004, d * 0.995, border, [0.42, 0.6, 0], 0.001).translate(
      w * 0.32,
      0.018 + layers * 0.03 - 0.016,
      0,
    ),
  );
  return all(parts);
}

/** an old palm-leaf book between two boards, tied with a cord */
export function palmBook(long = 0.5) {
  const parts = [
    block(long, 0.022, 0.1, 0x6a3f22, WOOD, 0.006).translate(0, 0.011, 0),
    block(long, 0.022, 0.1, 0x6a3f22, WOOD, 0.006).translate(0, 0.089, 0),
  ];
  for (let i = 0; i < 7; i++)
    parts.push(
      block(long * 0.97, 0.007, 0.092 - (i % 2) * 0.004, i % 2 ? 0xc9a566 : 0xb08a4c, CLAY, 0.002).translate(
        0,
        0.027 + i * 0.0077,
        0,
      ),
    );
  for (const x of [-0.18, 0.18])
    parts.push(
      bent(
        [v(x * long, 0.102, -0.054), v(x * long, 0.104, 0.054), v(x * long, -0.0, 0.056)],
        0.006,
        0x9a2a24,
        CLOTH,
        6,
        5,
      ),
    );
  return all(parts);
}

/** coins fallen over one another */
export function coins(n = 9, r = 0.03) {
  const rnd = makeRandom(n),
    parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++)
    parts.push(
      fine(
        new THREE.CylinderGeometry(r, r, 0.007, 14)
          .rotateX(rnd(-0.12, 0.12))
          .translate(rnd(-0.09, 0.09), 0.006 + i * 0.004, rnd(-0.07, 0.07)),
        i % 3 ? 0xe0b040 : 0xc8ccd0,
        BRASS,
      ),
    );
  return all(parts);
}

/** para: the turned wooden measure with brass bands, heaped with paddy, a coconut-flower spray standing in it. With
 * the lamp beside it, this is how a good day is marked at a door in Kerala */
export function nirapara(r = 0.34) {
  const h = r * 1.25,
    band = (y: number) =>
      turned(
        [
          [r * 1.0, y - 0.035],
          [r * 1.05, y - 0.03],
          [r * 1.05, y + 0.03],
          [r * 1.0, y + 0.035],
        ],
        metal(TONE.brass),
        BRASS,
        32,
        1,
      );
  const parts = [
    turned(
      [
        [0, 0],
        [r, 0],
        [r * 1.01, h * 0.5],
        [r, h],
        [r * 0.9, h],
        [r * 0.88, h * 0.8],
      ],
      p => C.set(0x6a3a20).multiplyScalar(0.8 + 0.3 * Math.abs(Math.sin(Math.atan2(p.z, p.x) * 9 + p.y * 3))),
      WOOD,
      32,
      1,
    ),
    band(0.05),
    band(h * 0.5),
    band(h - 0.045),
    heap(r * 0.9, r * 0.5, 0xd9b25a, 0xa87f34, 200).translate(0, h * 0.94, 0),
    spray(r * 3.1).translate(0, h, 0),
  ];
  return all(parts);
}

/** a young coconut flower: a sheaf of cream strings beaded with buds, standing and falling over like a fountain */
export function spray(high: number, strands = 26) {
  const rnd = makeRandom(26),
    parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < strands; i++) {
    const a = i * 2.39996,
      lean = 0.12 + 0.5 * Math.sqrt(i / strands),
      top = high * (1 - 0.28 * (i / strands)) * rnd(0.88, 1.05),
      at = (f: number) => {
        const out = lean * high * f * f * 0.62,
          y = top * (f - 0.22 * lean * f * f * f);
        return v(Math.cos(a) * out, y, Math.sin(a) * out);
      };
    parts.push(bent([at(0), at(0.35), at(0.7), at(1)], f => 0.009 * (1.2 - f * 0.6), 0xe8dcae, LEAF, 6, 4));
    for (let k = 0; k < 9; k++) {
      const p = at(0.4 + k * 0.066),
        s = 0.019 - k * 0.0009;
      parts.push(
        fine(
          new THREE.OctahedronGeometry(s, 0)
            .scale(1, 1.5, 1)
            .translate(p.x + rnd(-0.012, 0.012), p.y, p.z + rnd(-0.012, 0.012)),
          k % 3 ? 0xf3e6b0 : 0xd8c070,
          LEAF,
        ),
      );
    }
  }
  return all(parts);
}

/* ---- flowers ---- */

/** a marigold head as it is threaded: many rows of ruffled petals round a ball, darker between them. White, so that
 * each copy takes its own colour. `rows` of petals decide how near it may be looked at */
export function marigold(r: number, rows = 5) {
  const position: number[] = [],
    color: number[] = [],
    normal: number[] = [];
  for (let row = 0; row < rows; row++) {
    const up = (row + 0.5) / rows,
      tilt = up * Math.PI * 0.86,
      n = Math.max(4, Math.round(11 * Math.sin(tilt))),
      rad = r * (0.86 + 0.16 * Math.sin(tilt));
    for (let i = 0; i < n; i++) {
      const a = ((i + (row % 2) * 0.5) / n) * Math.PI * 2,
        half = (Math.PI / n) * 1.12,
        put = (t: number, b: number, d: number, shade: number) => {
          const p = v(Math.sin(t) * Math.cos(b) * d, Math.cos(t) * d, Math.sin(t) * Math.sin(b) * d);
          position.push(p.x, p.y, p.z);
          p.normalize();
          p.y += 0.25;
          p.normalize();
          normal.push(p.x, p.y, p.z);
          color.push(shade, shade * (0.86 + 0.14 * shade), shade);
        };
      const root = tilt - 0.3,
        edge = tilt + 0.34;
      /* a petal: narrow at its root, two lobes at its edge, the edge standing off the ball */
      put(root, a, rad * 0.66, 0.55);
      put(edge - 0.1, a, rad * 1.0, 0.86);
      put(edge, a - half, rad * 1.06, 1.08);
      put(root, a, rad * 0.66, 0.55);
      put(edge, a + half, rad * 1.06, 1.15);
      put(edge - 0.1, a, rad * 1.0, 0.86);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  return g;
}

/** Onathappan, Thrikkakara Appan: a four-sided cone of red clay with a flat top, washed with rice flour, a flower
 * stuck on it. He stands in the flower carpet, a big one among small ones */
export function onathappan(high = 0.55) {
  const w = high * 0.36,
    parts: THREE.BufferGeometry[] = [];
  const body = new THREE.CylinderGeometry(w * 0.3, w * 1.15, high, 4, 8).rotateY(Math.PI / 4).translate(0, high / 2, 0),
    p = body.attributes.position,
    rnd = makeRandom(Math.round(high * 100));
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 + 0.02 * Math.sin(p.getY(i) * 31)));
  body.computeVertexNormals();
  parts.push(
    fine(
      body,
      q => {
        /* rice-flour lines run down from the top and round the foot */
        const f = q.y / high,
          drip = Math.abs(Math.sin(q.x * 38) * Math.cos(q.z * 38));
        return blend(0x9a4326, 0xf3e8d6, f > 0.9 ? 0.9 : f < 0.1 ? 0.6 : drip > 0.72 ? 0.5 : 0);
      },
      CLAY,
    ),
  );
  /* dots of rice flour down each face, set by a fingertip */
  for (let side = 0; side < 4; side++)
    for (let i = 0; i < 9; i++) {
      const row = i < 4 ? 0 : i < 7 ? 1 : 2,
        n = [4, 3, 2][row],
        k = i - [0, 4, 7][row],
        f = 0.22 + row * 0.25,
        half = THREE.MathUtils.lerp(w * 1.15, w * 0.3, f) * 0.7071;
      parts.push(
        fine(
          new THREE.SphereGeometry(w * 0.085, 7, 5)
            .scale(1, 1, 0.3)
            .translate((k - (n - 1) / 2) * w * 0.38, f * high, half + 0.004)
            .rotateY((side * Math.PI) / 2),
          0xf6eee0,
          CLAY,
        ),
      );
    }
  for (let i = 0; i < 5; i++)
    parts.push(
      blade(w * 0.62, w * 0.16, -w * 0.12, 0xd8342a, 0.2, 3)
        .rotateY((i / 5) * Math.PI * 2 + rnd(0.3))
        .translate(0, high * 1.0, 0),
    );
  parts.push(
    fine(new THREE.SphereGeometry(w * 0.16, 8, 6).translate(0, high * 1.02, 0), 0xffc81e, LEAF),
    bent([v(0, high, 0), v(0.02, high * 1.13, 0.01), v(0.05, high * 1.22, 0.02)], 0.006, 0xffd86a, LEAF, 4, 4),
  );
  return all(parts);
}

/* ---- food ---- */

/** a tinned copper biryani pot with its lid sealed on with dough, live coals on the lid as dum is done */
export function biryaniPot(r = 0.52, round = 36) {
  const k = r / 0.52,
    s = (list: number[][]) => list.map(([a, y]) => [a * k, y * k]);
  const parts = [
    turned(
      s([
        [0, 0],
        [0.3, 0],
        [0.44, 0.08],
        [0.52, 0.24],
        [0.5, 0.4],
        [0.4, 0.52],
        [0.385, 0.56],
        [0.45, 0.6],
        [0.46, 0.625],
      ]),
      p => C.set(TONE.copper).multiplyScalar(p.y < 0.16 * k ? 0.35 + (p.y / k) * 3.4 : 0.95),
      [0.3, 1, 0],
      round,
    ),
    /* the rope of dough */
    turned(
      s([
        [0.44, 0.6],
        [0.475, 0.625],
        [0.46, 0.665],
        [0.41, 0.665],
      ]),
      p => C.set(0xdcc08c).multiplyScalar(0.85 + 0.2 * Math.abs(Math.sin(Math.atan2(p.z, p.x) * 23))),
      CLAY,
      round * 2,
    ),
    turned(
      s([
        [0.445, 0.655],
        [0.42, 0.69],
        [0.28, 0.72],
        [0.27, 0.725],
        [0.05, 0.74],
        [0.035, 0.78],
        [0.06, 0.82],
        [0.04, 0.85],
        [0, 0.855],
      ]),
      metal(0xc87a48, 0.2),
      [0.28, 1, 0],
      round,
    ),
  ];
  for (const side of [-1, 1])
    parts.push(
      new THREE.TorusGeometry(0.075 * k, 0.014 * k, 6, 16)
        .rotateY(Math.PI / 2)
        .rotateZ(side * 0.4)
        .translate(side * 0.55 * k, 0.34 * k, 0) as THREE.BufferGeometry,
    );
  for (let i = 0; i < 2; i++) parts[3 + i] = fine(parts[3 + i], metal(TONE.brass, 0.2), BRASS);
  return all(parts);
}

/** dates heaped on a round tray */
export function dates(r = 0.5, n = 46) {
  const rnd = makeRandom(n),
    parts = [
      turned(
        [
          [0, 0.02],
          [r * 0.86, 0.02],
          [r * 0.96, 0.07],
          [r, 0.075],
          [r, 0.06],
          [r * 0.9, 0],
          [0, 0],
        ],
        metal(TONE.brass, 0.3),
        BRASS,
        36,
      ),
    ];
  for (let i = 0; i < n; i++) {
    const f = Math.sqrt((i + 0.5) / n),
      a = i * 2.39996,
      dark = rnd(0.7, 1.25);
    parts.push(
      lump(
        p => p.set(p.x * 0.082, p.y * 0.036 * (1 + 0.1 * Math.sin(p.x * 14)), p.z * 0.038),
        (_, m) => C.set(0x4a1f0e).multiplyScalar(dark * (0.8 + 0.4 * Math.max(0, m.y))),
        [0.28, 0, 0],
        8,
        6,
      )
        .rotateZ(rnd(-0.35, 0.35))
        .rotateY(rnd(6.28))
        .translate(Math.cos(a) * f * r * 0.76, 0.06 + (1 - f) * r * 0.42, Math.sin(a) * f * r * 0.76),
    );
  }
  return all(parts);
}

/** an open box from a sweet shop, 30 by 20 cm: card walls, a paper lining, and what is in it */
export function sweetBox(kind: 'laddu' | 'jalebi' | 'halwa', card = 0xa8182e) {
  const parts = [
      block(0.52, 0.02, 0.36, card, [0.4, 0, 0], 0.004).translate(0, 0.01, 0),
      block(0.49, 0.008, 0.33, 0xfff6e0, CLOTH, 0.002).translate(0, 0.025, 0),
    ],
    wall = (w: number, d: number, x: number, z: number) =>
      parts.push(block(w, 0.11, d, card, [0.4, 0, 0], 0.003).translate(x, 0.06, z));
  wall(0.52, 0.012, 0, 0.174);
  wall(0.52, 0.012, 0, -0.174);
  wall(0.012, 0.36, 0.254, 0);
  wall(0.012, 0.36, -0.254, 0);
  /* the lid stands open behind it, gold inside */
  parts.push(
    block(0.52, 0.36, 0.012, card, [0.4, 0, 0], 0.003).rotateX(-0.32).translate(0, 0.28, -0.235),
    block(0.48, 0.32, 0.004, 0xe0b04a, [0.35, 0.7, 0], 0.001).rotateX(-0.32).translate(0, 0.283, -0.226),
  );
  const rnd = makeRandom(kind.length);
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 3; j++) {
      const x = -0.2 + i * 0.1,
        z = -0.11 + j * 0.108;
      if (kind === 'laddu')
        parts.push(
          lump(
            p => {
              const bump = 1 + 0.07 * Math.sin(p.x * 19 + i) * Math.sin(p.y * 17) * Math.sin(p.z * 21 + j);
              p.multiplyScalar(0.051 * bump);
            },
            p => blend(0xb85a04, 0xe88a12, 0.5 + 0.5 * Math.sin(p.x * 190) * Math.sin(p.y * 170 + p.z * 200)),
            [0.45, 0, 0],
            12,
            9,
          ).translate(x, 0.078, z),
        );
      else if (kind === 'jalebi') {
        const path = Array.from({length: 16}, (_, k) => {
          const a = k * 0.95 + rnd(0.2),
            r = 0.014 + k * 0.0023;
          return v(x + Math.cos(a) * r, 0.045 + (k % 4) * 0.003 + (j % 2) * 0.012, z + Math.sin(a) * r);
        });
        parts.push(bent(path, 0.0085, 0xd85404, [0.12, 0, 0], 30, 5));
      } else
        /* Kozhikode halwa: clear slabs in every colour, oiled */
        parts.push(
          block(
            0.086,
            0.07,
            0.092,
            [0x780812, 0xb84c04, 0x24560c, 0x1c0806, 0xb87c08][i],
            [0.1, 0, 0.12],
            0.008,
          ).translate(x, 0.065, z),
        );
    }
  return all(parts);
}

/* ---- December ---- */

/** a painted clay figure, robed: `lean` bows it forward, `veil` covers the head */
function figure(high: number, robe: number, cloak: number, veil: number | null, lean = 0, skin = 0xa8714a) {
  const k = high,
    parts = [
      turned(
        [
          [0, 0],
          [0.2, 0],
          [0.205, 0.03],
          [0.16, 0.3],
          [0.13, 0.5],
          [0.15, 0.68],
          [0.12, 0.76],
          [0.05, 0.8],
          [0.045, 0.84],
        ].map(([r, y]) => [r * k, y * k]),
        p =>
          C.set(Math.abs(Math.atan2(p.x, p.z)) < 0.55 ? robe : cloak).multiplyScalar(
            0.82 + 0.22 * Math.sin(Math.atan2(p.z, p.x) * 11),
          ),
        [0.45, 0, 0],
        24,
        2,
      ),
      lump(
        p => p.set(p.x * 0.075 * k, p.y * 0.092 * k + 0.89 * k, p.z * 0.08 * k),
        (p, n) => (n.z < 0.1 || p.y > 0.945 * k ? C.set(0x24160f) : C.set(skin)),
        [0.45, 0, 0],
        14,
        10,
      ),
    ];
  if (veil !== null)
    parts.push(
      lump(
        p => {
          const open = p.z > 0.35 && p.y < 0.75 ? 0.55 : 1;
          p.set(p.x * 0.105 * k, (p.y < 0 ? p.y * 2.3 : p.y) * 0.11 * k + 0.9 * k, (p.z * open - 0.12) * 0.11 * k);
        },
        veil,
        [0.5, 0, 0],
        16,
        10,
      ),
    );
  for (const s of [-1, 1])
    parts.push(
      bent(
        [v(s * 0.13 * k, 0.7 * k, 0), v(s * 0.17 * k, 0.55 * k, 0.07 * k), v(s * 0.03 * k, 0.56 * k, 0.17 * k)],
        f => (0.045 - f * 0.015) * k,
        p => (p.z > 0.13 * k ? C.set(skin) : C.set(cloak)),
        [0.45, 0, 0],
        7,
        7,
      ),
    );
  return all(parts).rotateX(lean);
}

/** a beast lying down: an ox, or a lamb when small and pale */
function beast(long: number, coat: number, wool: boolean) {
  const k = long,
    parts = [
      lump(
        p => {
          const fluff = wool ? 1 + 0.08 * Math.sin(p.x * 13) * Math.sin(p.y * 11) * Math.sin(p.z * 12) : 1;
          p.set(p.x * 0.42 * k * fluff, p.y * 0.2 * k * fluff + 0.2 * k, p.z * 0.2 * k * fluff);
        },
        (_, n) => C.set(coat).multiplyScalar(0.75 + 0.3 * Math.max(0, n.y)),
        [0.8, 0, 0],
        18,
        12,
      ),
      lump(
        p =>
          p.set(
            p.x * 0.14 * k + 0.5 * k + (p.x > 0 ? 0.03 * k : 0),
            p.y * 0.085 * k + 0.4 * k - p.x * 0.05 * k,
            p.z * 0.075 * k,
          ),
        p => blend(coat, 0x3a2418, p.x > 0.6 * k ? 0.8 : 0),
        [0.7, 0, 0],
        12,
        9,
      ),
      bent(
        [v(0.3 * k, 0.26 * k, 0), v(0.4 * k, 0.36 * k, 0), v(0.47 * k, 0.41 * k, 0)],
        0.075 * k,
        coat,
        [0.8, 0, 0],
        4,
        8,
      ),
    ];
  for (const s of [-1, 1]) {
    parts.push(
      blade(0.11 * k, 0.035 * k, 0.03 * k, coat, 0.3, 3)
        .rotateY(-s * 1.4)
        .translate(0.43 * k, 0.45 * k, s * 0.05 * k),
      bent(
        [v(0.24 * k, 0.1 * k, s * 0.14 * k), v(0.42 * k, 0.05 * k, s * 0.17 * k), v(0.3 * k, 0.03 * k, s * 0.2 * k)],
        0.035 * k,
        coat,
        [0.8, 0, 0],
        6,
        6,
      ),
    );
    if (!wool)
      parts.push(
        bent(
          [v(0.45 * k, 0.47 * k, s * 0.04 * k), v(0.46 * k, 0.54 * k, s * 0.1 * k), v(0.5 * k, 0.6 * k, s * 0.09 * k)],
          f => 0.018 * k * (1.1 - f),
          0xd8ccb0,
          SKIN,
          5,
          5,
        ),
      );
  }
  return all(parts);
}

/** pulkoodu, the crib of hay and sticks that every family with a star outside also builds: painted clay figures on
 * straw under a thatched lean-to. 1.7 wide at `size` 1, open to the front */
export function pulkoodu(straws = 420) {
  const rnd = makeRandom(1225),
    parts: THREE.BufferGeometry[] = [],
    bark = 0x5a4028,
    hay = () => blend(0xc9a552, 0x8a6a2c, rnd()).getHex(),
    pole = (a: THREE.Vector3, b: THREE.Vector3, r = 0.028) =>
      parts.push(
        bent(
          [
            a,
            a
              .clone()
              .lerp(b, 0.5)
              .add(v(rnd(-0.02, 0.02), 0, rnd(-0.02, 0.02))),
            b,
          ],
          r,
          bark,
          WOOD,
          4,
          6,
        ),
      );
  parts.push(block(1.8, 0.07, 1.05, 0x6a4a2c, WOOD, 0.02).translate(0, 0.035, 0.05));
  for (const x of [-0.78, 0.78]) {
    pole(v(x, 0.06, 0.42), v(x, 0.78, 0.42));
    pole(v(x, 0.06, -0.4), v(x, 0.72, -0.4));
    pole(v(x * 1.08, 0.74, 0.5), v(0, 1.22, 0.5), 0.024);
    pole(v(x * 1.08, 0.7, -0.46), v(0, 1.18, -0.46), 0.024);
  }
  pole(v(0, 1.21, 0.56), v(0, 1.18, -0.5), 0.026);
  pole(v(-0.84, 0.77, 0.43), v(0.84, 0.77, 0.43), 0.022);
  /* a back wall of split bamboo */
  for (let i = 0; i < 17; i++) {
    const x = -0.76 + i * 0.095;
    parts.push(
      block(0.085, 0.72 + 0.36 * (1 - Math.abs(x) / 0.8), 0.018, i % 2 ? 0x8a6a3c : 0x6f5230, WOOD, 0.006).translate(
        x,
        0.06 + (0.72 + 0.36 * (1 - Math.abs(x) / 0.8)) / 2,
        -0.43,
      ),
    );
  }
  /* thatch: hay laid down both slopes in rows, ragged at the eaves */
  for (const s of [-1, 1])
    parts.push(
      block(1.02, 0.05, 1.08, 0x8f6f34, CLAY, 0.02)
        .rotateZ(-s * 0.52)
        .translate(s * 0.43, 1.0, 0.02),
    );
  const straw = (a: THREE.Vector3, b: THREE.Vector3, r = 0.009) => {
    const long = a.distanceTo(b),
      g = new THREE.CylinderGeometry(r * 0.5, r, long, 3, 1, true),
      turn = new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), b.clone().sub(a).normalize());
    g.applyQuaternion(turn).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    parts.push(fine(g, hay(), CLAY));
  };
  for (let i = 0; i < straws; i++) {
    const s = i % 2 ? 1 : -1,
      row = Math.floor(rnd(5)),
      f = row * 0.2 + rnd(0.05),
      z = rnd(-0.55, 0.62),
      at = (d: number) => v(s * d * 0.92, 1.27 - d * 0.525 + rnd(0.03), z + rnd(-0.06, 0.06));
    straw(at(f), at(Math.min(1.12, f + rnd(0.26, 0.4))), rnd(0.008, 0.014));
  }
  /* loose straw over the floor */
  for (let i = 0; i < straws * 0.45; i++) {
    const p = v(rnd(-0.82, 0.82), rnd(0.075, 0.1), rnd(-0.38, 0.55)),
      a = rnd(6.28),
      l = rnd(0.1, 0.22);
    straw(p, v(p.x + Math.cos(a) * l, rnd(0.078, 0.125), p.z + Math.sin(a) * l), 0.007);
  }
  /* the manger and the child in it */
  for (const s of [-1, 1]) {
    pole(v(s * 0.13, 0.07, 0.3), v(-s * 0.1, 0.27, 0.3), 0.014);
    pole(v(s * 0.13, 0.07, 0.06), v(-s * 0.1, 0.27, 0.06), 0.014);
  }
  parts.push(
    lump(p => p.set(p.x * 0.13, p.y * 0.05 + 0.21, p.z * 0.17 + 0.18), 0xb8923f, CLAY, 12, 8),
    lump(p => p.set(p.x * 0.055, p.y * 0.04 + 0.27, p.z * 0.1 + 0.2), 0xfbf6ea, CLOTH, 12, 8),
    lump(p => p.set(p.x * 0.036, p.y * 0.038 + 0.285, p.z * 0.036 + 0.075), 0xb27a50, SKIN, 10, 8),
    figure(0.52, 0xf4f0e6, 0x2a5aa8, 0x3a6cc0, 0.12).rotateY(0.75).translate(-0.3, 0.07, 0.08),
    figure(0.6, 0xc9b48a, 0x6a3a20, null, 0.08).rotateY(-0.7).translate(0.3, 0.07, 0.04),
    figure(0.52, 0xd8c8a0, 0x4a6a3a, null, 0.05).rotateY(-1.1).translate(0.64, 0.07, 0.34),
    beast(0.5, 0x7a4a2c, false).rotateY(-0.35).translate(-0.6, 0.07, -0.2),
    beast(0.26, 0xf0eadc, true).rotateY(0.6).translate(-0.42, 0.07, 0.42),
    beast(0.24, 0xe6dfcf, true).rotateY(2.6).translate(0.38, 0.07, 0.46),
  );
  return all(parts);
}

/** a round plum cake on a board, dark, iced on top with cherries: bakeries here sell nothing else in the last weeks
 * of December */
export function plumCake(r = 0.34) {
  const parts = [
    turned(
      [
        [0, 0],
        [r * 1.3, 0],
        [r * 1.32, 0.02],
        [r * 1.3, 0.035],
        [0, 0.035],
      ],
      TONE.gold,
      [0.35, 0.8, 0],
      36,
      1,
    ),
    turned(
      [
        [r, 0.035],
        [r * 1.02, 0.1],
        [r, 0.24],
        [r * 0.93, 0.27],
        [0, 0.275],
      ],
      p => C.set(0x4a220f).multiplyScalar(0.75 + 0.5 * Math.abs(Math.sin(p.x * 61) * Math.cos(p.z * 53 + p.y * 40))),
      [0.75, 0, 0],
      40,
      2,
    ),
    /* icing run over the edge in tongues */
    fine(
      (() => {
        const g = new THREE.CylinderGeometry(r * 0.95, r * 1.035, 0.1, 64, 3).translate(0, 0.25, 0),
          p = g.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const a = Math.atan2(p.getZ(i), p.getX(i));
          if (p.getY(i) < 0.22) p.setY(i, 0.215 - 0.05 * Math.pow(Math.abs(Math.sin(a * 6.5) * Math.cos(a * 2)), 0.8));
        }
        g.computeVertexNormals();
        return g;
      })(),
      0xfff8ec,
      [0.3, 0, 0],
    ),
  ];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    parts.push(
      lump(p => p.multiplyScalar(0.034), 0xb01020, [0.08, 0, 0], 10, 8).translate(
        Math.cos(a) * r * 0.76,
        0.322,
        Math.sin(a) * r * 0.76,
      ),
    );
  }
  for (let i = 0; i < 3; i++)
    parts.push(
      blade(0.13, 0.035, 0.02, 0x2a6a2c, 0.3, 4)
        .rotateY(i * 2.1)
        .translate(0, 0.31, 0),
    );
  parts.push(lump(p => p.multiplyScalar(0.03), 0xc01424, [0.08, 0, 0], 10, 8).translate(0, 0.325, 0));
  return all(parts);
}

/* ---- the rest of the year ---- */

/** a moon a few days old, bent from a strip of lights, as it hangs over the shops in Ramzan and at Eid. 2 high at
 * `size` 1; `tint` shines after dark */
export function crescent(size: number, tint = 0xffd88a) {
  const R = size,
    line = (r: number, x: number, from: number, to: number) =>
      Array.from({length: 13}, (_, i) => {
        const a = from + ((to - from) * i) / 12;
        return v(x + Math.cos(a) * r, Math.sin(a) * r, 0);
      }),
    outer = line(R, 0, 0.62, Math.PI * 2 - 0.62),
    /* the inner arc ends where the outer one does */
    tip = outer[0],
    r = R * 0.72,
    x = tip.x - Math.sqrt(Math.max(0, r * r - tip.y * tip.y)),
    a = Math.atan2(tip.y, tip.x - x),
    inner = line(Math.hypot(tip.x - x, tip.y), x, a, Math.PI * 2 - a);
  const parts = [outer, inner].flatMap(path => [
    bent(path, size * 0.05, 0x8a8a84, STEEL, 40, 6),
    bent(
      path.map(p => p.clone().setZ(size * 0.05)),
      size * 0.026,
      tint,
      FLAME,
      40,
      6,
    ),
  ]);
  for (let i = 2; i < 11; i += 2) parts.push(bent([outer[i], inner[i]], size * 0.018, 0x8a8a84, STEEL, 1, 5));
  return all(parts);
}

/** a plastic chair as every function here hires by the hundred: one moulding, arms, slots in the back */
export function chair(color: number) {
  const surf: Surf = [0.38, 0, 0],
    parts = [
      block(0.72, 0.045, 0.7, color, surf, 0.02).translate(0, 0.72, 0),
      bent([v(-0.36, 1.46, -0.42), v(0, 1.54, -0.47), v(0.36, 1.46, -0.42)], 0.05, color, surf, 6, 6),
      bent([v(-0.34, 0.86, -0.36), v(0, 0.86, -0.4), v(0.34, 0.86, -0.36)], 0.035, color, surf, 5, 6),
    ];
  for (let i = 0; i < 5; i++) {
    const x = -0.24 + i * 0.12;
    parts.push(block(0.075, 0.62, 0.025, color, surf, 0.01).rotateX(-0.1).translate(x, 1.17, -0.42));
  }
  for (const s of [-1, 1]) {
    parts.push(
      bent([v(s * 0.36, 1.46, -0.42), v(s * 0.36, 0.74, -0.35), v(s * 0.42, 0, -0.44)], 0.045, color, surf, 6, 6),
      bent(
        [
          v(s * 0.38, 1.12, -0.38),
          v(s * 0.41, 1.13, 0.1),
          v(s * 0.4, 1.06, 0.34),
          v(s * 0.38, 0.7, 0.33),
          v(s * 0.43, 0, 0.42),
        ],
        0.043,
        color,
        surf,
        12,
        6,
      ),
    );
  }
  return all(parts);
}

/** a plantain stem with its leaves, cut whole and tied up beside a door on a feast day, a bunch hanging from it */
export function plantain(high = 3.4) {
  const parts = [
    turned(
      [
        [0.2, 0],
        [0.18, high * 0.3],
        [0.14, high * 0.7],
        [0.08, high],
      ],
      p => blend(0xa8b45a, 0x6a7a30, 0.5 + 0.5 * Math.sin(Math.atan2(p.z, p.x) * 5 + p.y * 1.5)),
      LEAF,
      12,
      2,
    ),
  ];
  for (let i = 0; i < 8; i++) {
    const a = i * 2.3,
      up = 0.95 - (i % 3) * 0.25,
      long = 1.55 + (i % 3) * 0.2;
    parts.push(
      blade(
        long,
        0.3,
        0.55,
        p => blend(0x3f8a2c, 0xa8c860, Math.abs(p.z) < 0.03 ? 0.9 : 0.18 + 0.2 * Math.sin(p.x * 26)),
        0.4,
        9,
      )
        .rotateZ(up)
        .rotateY(a)
        .translate(0, high * 0.96 - (i % 3) * 0.1, 0),
    );
  }
  parts.push(
    bananas(8, 0.42)
      .rotateX(Math.PI)
      .translate(0.2, high * 0.92, 0.22),
  );
  parts.push(
    bananas(8, 0.36)
      .rotateX(Math.PI)
      .rotateY(0.5)
      .translate(0.22, high * 0.8, 0.24),
  );
  return all(parts);
}
