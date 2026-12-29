/* The dhoti, its pleats and the tails of his sash: real cloth, not skin. Every point has a place his bones give it and
   may leave that place by so many millimetres, less where the cloth is held (waist, calf), more where it hangs free.
   In between it keeps its length, falls, lags behind him, blows in his own wind and lies on his legs instead of
   cutting through them. All of it is worked out in his own space, in metres, on the processor: a few thousand points,
   the same with WebGPU, with WebGL and in the tests */
import * as THREE from 'three';
import {FULL, wind} from '@/engine/sky/wind';
import {bounds, distance, keepOut, near, settle, shown, type Shape} from '@/engine/solids/shapes';

/** what hero.bin says of the cloth: how far each point may stray, in 2 mm, and what it belongs to */
export interface Cut {
  far: Uint8Array;
  kind: Uint8Array;
}
/* the kinds */
export const TROUSERS = 0,
  PLEATS = 1,
  SASH = 2,
  TAILS = 3;

/** a leg or the trunk as the cloth feels it: from one end to the other in the bone's own space, thick there and here */
type Round = {
  bone: string;
  a: THREE.Vector3;
  b: THREE.Vector3;
  ra: number;
  rb: number;
  /** its far end lies half-way between this place on both thighs instead */ between?: THREE.Vector3;
};
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const legs = (thigh: [number, number], shin: [number, number]): Round[] =>
  ['L', 'R'].flatMap(e => [
    {bone: 'th' + e, a: v(0, -0.04, 0.004), b: v(0, -0.47, 0.004), ra: thigh[0], rb: thigh[1]},
    {bone: 'shin' + e, a: v(0, 0, 0), b: v(0, -0.36, -0.012), ra: shin[0], rb: shin[1]},
  ]);
/** the trousers feel his legs, what hangs over them feels the trousers */
export const INNER = legs([0.104, 0.082], [0.08, 0.058]),
  OUTER = [
    ...legs([0.138, 0.128], [0.12, 0.08]),
    {bone: 'hips', a: v(-0.07, -0.07, 0.005), b: v(0.07, -0.07, 0.005), ra: 0.136, rb: 0.136},
    {bone: 'hips', a: v(-0.03, 0.03, 0.03), b: v(0.03, 0.03, 0.03), ra: 0.128, rb: 0.128},
    /* the cloth that hangs between his legs */
    {bone: 'hips', a: v(0, -0.09, 0.02), b: v(0, 0, 0), ra: 0.098, rb: 0.115, between: v(0, -0.22, 0.012)},
    /* his forearms and hands push it too */
    ...['L', 'R'].flatMap((e, i) => [
      {bone: 'fore' + e, a: v(0, -0.02, 0), b: v(0, -0.29, 0), ra: 0.049, rb: 0.038},
      {bone: 'hand' + e, a: v(i ? -0.016 : 0.016, -0.02, 0), b: v(i ? -0.03 : 0.03, -0.17, 0.06), ra: 0.043, rb: 0.042},
    ]),
  ];

/** many small steps of one turn each, so the cloth answers the same at any frame rate */
const RATE = 120,
  SLOW = 60,
  /** a weak device takes one for each of its thirty pictures a second */ THRIFTY = 36,
  /** and never more than this in one frame, however long the frame was */
  MOST = 4,
  /** a pose that is simply put on him is let hang this long */
  SETTLE = 90,
  /** how far cloth keeps off what is solid, metres, and how far from him that is looked for, city units */
  CLEAR = 0.004,
  REACH = 2.6,
  /** how far past the place his bones give it cloth may go, metres, and the most shapes taken at once */
  LOOSE = 0.2,
  MANY = 12,
  /** city units to a metre */
  METRE = 1.7;
/* per kind: how much of the way his skin moves it goes along with, how hard it is drawn back there, how much of its own
   speed it keeps, how stiff it is in a fold, how easily it is pushed together, how much the air takes hold of it.
   `home`, `keep` are said for a sixtieth of a second */
const LIKE = [
  {follow: 0.78, home: 0.085, keep: 0.9, bend: 0.14, give: 0.35, drag: 0.7},
  {follow: 0.28, home: 0.0045, keep: 0.955, bend: 0.1, give: 0.2, drag: 1.7},
  {follow: 1, home: 1, keep: 0, bend: 0, give: 0, drag: 0},
  {follow: 0.2, home: 0.0008, keep: 0.975, bend: 0.05, give: 0.2, drag: 2.4},
];

export function makeDrape(
  geometry: THREE.BufferGeometry,
  {far, kind}: Cut,
  names: string[],
  rest: Record<string, [number, number, number]>,
  bones: Record<string, THREE.Object3D>,
  body: THREE.Object3D,
  /** a phone takes fewer steps */ small = false,
) {
  /** what is solid about him, in the world: lists that whoever owns them may add to */
  const around: (readonly Shape[])[] = [];
  const position = geometry.attributes.position as THREE.BufferAttribute,
    normal = geometry.attributes.normal as THREE.BufferAttribute,
    skinIndex = geometry.attributes.skinIndex!,
    skinWeight = geometry.attributes.skinWeight!,
    faces = geometry.index!.array,
    drawn = position.count;
  position.setUsage(THREE.DynamicDrawUsage);
  normal.setUsage(THREE.DynamicDrawUsage);

  /* points drawn twice, along a seam of the picture, are one piece of cloth */
  const of = new Uint16Array(drawn),
    first: number[] = [];
  {
    const seen = new Map<string, number>();
    for (let i = 0; i < drawn; i++) {
      const key = `${kind[i]},${[0, 1, 2].map(k => Math.round(position.getComponent(i, k) * 1e4)).join()}`;
      let n = seen.get(key);
      if (n === undefined) {
        seen.set(key, (n = first.length));
        first.push(i);
      }
      of[i] = n;
    }
  }
  const N = first.length,
    base = new Float32Array(N * 3),
    skin = new Float32Array(N * 3),
    was = new Float32Array(N * 3),
    x = new Float32Array(N * 3),
    old = new Float32Array(N * 3),
    away = new Float32Array(N),
    like = new Uint8Array(N),
    loose: number[] = [],
    normals = new Float32Array(N * 3);
  first.forEach((i, n) => {
    for (let k = 0; k < 3; k++) base[n * 3 + k] = position.getComponent(i, k);
    away[n] = far[i]! * 0.002;
    like[n] = kind[i]!;
    if (away[n]! > 0) loose.push(n);
  });

  /* what keeps its length: every edge of the weave, and across every fold */
  const tri = Uint16Array.from(faces, i => of[i]!),
    ends: number[] = [],
    long: number[] = [],
    firm: number[] = [];
  {
    const open = new Map<number, number>();
    const span = (a: number, b: number, stiff: number) => {
      if (a === b || (!away[a] && !away[b])) return;
      ends.push(a, b);
      long.push(Math.hypot(...[0, 1, 2].map(k => base[a * 3 + k]! - base[b * 3 + k]!)));
      firm.push(stiff);
    };
    for (let t = 0; t < tri.length; t += 3)
      for (let k = 0; k < 3; k++) {
        const a = tri[t + k]!,
          b = tri[t + ((k + 1) % 3)]!,
          c = tri[t + ((k + 2) % 3)]!,
          key = Math.min(a, b) * 65536 + Math.max(a, b),
          other = open.get(key);
        if (other === undefined) {
          open.set(key, c);
          span(a, b, 1);
        } else if (other >= 0) {
          const bend = LIKE[like[a]!]!.bend;
          if (bend) span(other, c, -bend);
          open.set(key, -1);
        }
      }
  }
  const pairs = Uint16Array.from(ends),
    lengths = Float32Array.from(long),
    stiff = Float32Array.from(firm),
    /* how much of a squeeze an edge gives back */
    soft = Float32Array.from(lengths, (_, i) => LIKE[like[pairs[i * 2]!]!]!.give),
    free = Uint16Array.from(loose),
    /* how much of a correction either end takes: a point that is held takes none */
    share = (end: 0 | 1) =>
      Float32Array.from(lengths, (_, i) => {
        const me = away[pairs[i * 2 + end]!]! > 0,
          other = away[pairs[i * 2 + 1 - end]!]! > 0;
        return me ? (other ? 0.5 : 1) : 0;
      }),
    giveA = share(0),
    giveB = share(1);

  /* what hangs from the waist cannot grow longer than it was woven: each point of it knows where it is tied and how far
     that is along the cloth. One turn of the edges at a time would let it stretch under its own weight */
  const tied = new Uint16Array(N),
    reach = new Float32Array(N).fill(Infinity);
  for (let n = 0; n < N; n++)
    if (!away[n] && (like[n] === PLEATS || like[n] === TAILS)) {
      reach[n] = 0;
      tied[n] = n;
    }
  for (let again = true; again;) {
    again = false;
    for (let i = 0; i < lengths.length; i++) {
      if (stiff[i]! < 0) continue;
      for (let end = 0; end < 2; end++) {
        const a = pairs[i * 2 + end]!,
          b = pairs[i * 2 + 1 - end]!;
        if (reach[a]! + lengths[i]! < reach[b]! - 1e-6) {
          reach[b] = reach[a]! + lengths[i]!;
          tied[b] = tied[a]!;
          again = true;
        }
      }
    }
  }
  /* the trousers as what hangs over them meets them: their points, sorted into little boxes each time */
  const BOX = 0.064,
    head = new Int32Array(2048),
    next = new Int32Array(N),
    legCloth = Uint16Array.from([...like.keys()].filter(n => like[n] === TROUSERS)),
    over = Uint16Array.from([...free].filter(n => like[n] !== TROUSERS));
  const box = (i: number, j: number, k: number) => (i * 73 + j * 179 + k * 283) & 2047;

  /** pleats and tails lie on the trousers, not through them */
  function layOver() {
    head.fill(-1);
    for (let i = 0; i < legCloth.length; i++) {
      const n = legCloth[i]!,
        h = box(Math.floor(x[n * 3]! / BOX), Math.floor(x[n * 3 + 1]! / BOX), Math.floor(x[n * 3 + 2]! / BOX));
      next[n] = head[h]!;
      head[h] = n;
    }
    for (let m = 0; m < over.length; m++) {
      const o = over[m]! * 3,
        a = x[o]!,
        b = x[o + 1]!,
        c = x[o + 2]!,
        /* the eight boxes nearest, which hold all that lies within half a box */
        I = Math.floor(a / BOX - 0.5),
        J = Math.floor(b / BOX - 0.5),
        K = Math.floor(c / BOX - 0.5);
      let near = -1,
        best = (BOX * BOX) / 4;
      for (let i = I; i <= I + 1; i++)
        for (let j = J; j <= J + 1; j++)
          for (let k = K; k <= K + 1; k++)
            for (let n = head[box(i, j, k)]!; n >= 0; n = next[n]!) {
              const d = (a - x[n * 3]!) ** 2 + (b - x[n * 3 + 1]!) ** 2 + (c - x[n * 3 + 2]!) ** 2;
              if (d < best) {
                best = d;
                near = n * 3;
              }
            }
      if (near < 0) continue;
      const nx = normals[near]!,
        ny = normals[near + 1]!,
        nz = normals[near + 2]!,
        by = 0.008 - ((a - x[near]!) * nx + (b - x[near + 1]!) * ny + (c - x[near + 2]!) * nz);
      if (by <= 0) continue;
      /* moved, not thrown */
      x[o] = a + nx * by;
      x[o + 1] = b + ny * by;
      x[o + 2] = c + nz * by;
      /* and it lies there: no speed into the cloth below, and little along it */
      const into = Math.min(0, (a - old[o]!) * nx + (b - old[o + 1]!) * ny + (c - old[o + 2]!) * nz);
      old[o] = old[o]! + nx * (by + into);
      old[o + 1] = old[o + 1]! + ny * (by + into);
      old[o + 2] = old[o + 2]! + nz * (by + into);
      for (let k = o; k < o + 3; k++) old[k] = old[k]! + (x[k]! - old[k]!) * 0.3;
    }
  }

  /* the bones it hangs on, each as twelve numbers from his rest pose to where he is now */
  const used = names
      .map((name, i) => ({name, i}))
      .filter(({i}) => {
        for (let n = 0; n < drawn; n++)
          for (let k = 0; k < 4; k++)
            if (skinWeight.getComponent(n, k) > 0 && skinIndex.getComponent(n, k) === i) return true;
        return false;
      }),
    at = new Map<string, THREE.Matrix4>(),
    table = new Float32Array(names.length * 12),
    own = new THREE.Matrix4(),
    half = v(0, 0, 0);
  const touching = new Set([...used.map(u => u.name), ...OUTER.map(o => o.bone)]);
  function place(o: THREE.Object3D): THREE.Matrix4 {
    let m = at.get(o.name);
    if (!m) at.set(o.name, (m = new THREE.Matrix4()));
    if (done.has(o.name)) return m;
    done.add(o.name);
    o.updateMatrix();
    if (o.parent && o.parent !== body) m.multiplyMatrices(place(o.parent), o.matrix);
    else m.copy(o.matrix);
    return m;
  }
  const done = new Set<string>();
  const joints = new Uint8Array(N * 4),
    shares = new Float32Array(N * 4);
  first.forEach((i, n) => {
    for (let k = 0; k < 4; k++) {
      joints[n * 4 + k] = skinIndex.getComponent(i, k);
      shares[n * 4 + k] = skinWeight.getComponent(i, k);
    }
  });

  /** where his bones alone would put every point */
  function dressUp() {
    done.clear();
    for (const name of touching) place(bones[name]!);
    for (const {name, i} of used) {
      const e = at.get(name)!.elements,
        [rx, ry, rz] = rest[name]!,
        o = i * 12;
      for (let r = 0; r < 3; r++) {
        table[o + r * 4] = e[r]!;
        table[o + r * 4 + 1] = e[4 + r]!;
        table[o + r * 4 + 2] = e[8 + r]!;
        table[o + r * 4 + 3] = e[12 + r]! - e[r]! * rx - e[4 + r]! * ry - e[8 + r]! * rz;
      }
    }
    for (let n = 0; n < N; n++) {
      const a = base[n * 3]!,
        b = base[n * 3 + 1]!,
        c = base[n * 3 + 2]!;
      let X = 0,
        Y = 0,
        Z = 0;
      for (let k = n * 4; k < n * 4 + 4; k++) {
        const w = shares[k]!;
        if (!w) continue;
        const o = joints[k]! * 12;
        X += w * (table[o]! * a + table[o + 1]! * b + table[o + 2]! * c + table[o + 3]!);
        Y += w * (table[o + 4]! * a + table[o + 5]! * b + table[o + 6]! * c + table[o + 7]!);
        Z += w * (table[o + 8]! * a + table[o + 9]! * b + table[o + 10]! * c + table[o + 11]!);
      }
      skin[n * 3] = X;
      skin[n * 3 + 1] = Y;
      skin[n * 3 + 2] = Z;
    }
  }

  const rounds = (list: Round[]) => list.map(r => ({...r, p: v(0, 0, 0), q: v(0, 0, 0)})),
    inner = rounds(INNER),
    outer = rounds(OUTER);
  /* the same as plain numbers: an end, the way to the other, one over its square, and both thicknesses */
  const ROW = 13,
    solid = [new Float64Array(INNER.length * ROW), new Float64Array(OUTER.length * ROW)];
  function gauge() {
    for (let w = 0; w < 2; w++) {
      const list = w ? outer : inner;
      for (let i = 0; i < list.length; i++) {
        const {p, q, ra, rb} = list[i]!;
        const dx = q.x - p.x,
          dy = q.y - p.y,
          dz = q.z - p.z;
        const long2 = dx * dx + dy * dy + dz * dz,
          /* a ball round the whole of it */
          reach = Math.sqrt(long2) / 2 + Math.max(ra, rb),
          s = solid[w]!,
          o = i * ROW;
        s[o] = p.x;
        s[o + 1] = p.y;
        s[o + 2] = p.z;
        s[o + 3] = dx;
        s[o + 4] = dy;
        s[o + 5] = dz;
        s[o + 6] = 1 / long2;
        s[o + 7] = ra;
        s[o + 8] = rb - ra;
        s[o + 9] = p.x + dx / 2;
        s[o + 10] = p.y + dy / 2;
        s[o + 11] = p.z + dz / 2;
        s[o + 12] = reach * reach;
      }
    }
  }
  /** out of his legs, to their surface */
  function clear(o: number, list: Float64Array) {
    for (let c = 0; c < list.length; c += ROW) {
      const fx = x[o]! - list[c + 9]!,
        fy = x[o + 1]! - list[c + 10]!,
        fz = x[o + 2]! - list[c + 11]!;
      if (fx * fx + fy * fy + fz * fz >= list[c + 12]!) continue;
      const X = x[o]! - list[c]!,
        Y = x[o + 1]! - list[c + 1]!,
        Z = x[o + 2]! - list[c + 2]!,
        dx = list[c + 3]!,
        dy = list[c + 4]!,
        dz = list[c + 5]!;
      let t = (X * dx + Y * dy + Z * dz) * list[c + 6]!;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const r = list[c + 7]! + list[c + 8]! * t,
        ex = X - dx * t,
        ey = Y - dy * t,
        ez = Z - dz * t,
        d = ex * ex + ey * ey + ez * ez;
      if (d >= r * r || d < 1e-10) continue;
      const by = r / Math.sqrt(d) - 1;
      x[o] = x[o]! + ex * by;
      x[o + 1] = x[o + 1]! + ey * by;
      x[o + 2] = x[o + 2]! + ez * by;
      /* and it rubs there */
      for (let k = o; k < o + 3; k++) old[k] = old[k]! + (x[k]! - old[k]!) * rub;
    }
  }

  function relax(floor: number) {
    for (let i = 0, e = 0; i < lengths.length; i++, e += 2) {
      const p = pairs[e]! * 3,
        q = pairs[e + 1]! * 3,
        dx = x[q]! - x[p]!,
        dy = x[q + 1]! - x[p + 1]!,
        dz = x[q + 2]! - x[p + 2]!,
        l = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9,
        want = lengths[i]!,
        s = stiff[i]!,
        /* cloth does not stretch, but it is easily pushed together */
        by = ((l - want) / l) * (s > 0 ? (l > want ? 1 : soft[i]!) : -s),
        a = by * giveA[i]!,
        b = by * giveB[i]!;
      x[p] = x[p]! + dx * a;
      x[p + 1] = x[p + 1]! + dy * a;
      x[p + 2] = x[p + 2]! + dz * a;
      x[q] = x[q]! - dx * b;
      x[q + 1] = x[q + 1]! - dy * b;
      x[q + 2] = x[q + 2]! - dz * b;
    }
    for (let i = 0; i < free.length; i++) {
      const n = free[i]!,
        o = n * 3,
        dx = x[o]! - skin[o]!,
        dy = x[o + 1]! - skin[o + 1]!,
        dz = x[o + 2]! - skin[o + 2]!,
        d = dx * dx + dy * dy + dz * dz,
        most = away[n]!;
      if (d > most * most) {
        const k = most / Math.sqrt(d);
        x[o] = skin[o]! + dx * k;
        x[o + 1] = skin[o + 1]! + dy * k;
        x[o + 2] = skin[o + 2]! + dz * k;
      }
      if (reach[n]! < Infinity) {
        const t = tied[n]! * 3,
          tx = x[o]! - x[t]!,
          ty = x[o + 1]! - x[t + 1]!,
          tz = x[o + 2]! - x[t + 2]!,
          l = tx * tx + ty * ty + tz * tz,
          long = reach[n]! * 1.03;
        if (l > long * long) {
          const k = long / Math.sqrt(l);
          x[o] = x[t]! + tx * k;
          x[o + 1] = x[t + 1]! + ty * k;
          x[o + 2] = x[t + 2]! + tz * k;
        }
      }
      if (floor - x[o + 1]! > 0) x[o + 1] = floor;
      /* his legs before the ground: a knee on the ground is not to be pushed into */
      clear(o, solid[like[n] === TROUSERS ? 0 : 1]!);
      /* and what is truly solid has the last word */
      if (close.length) keep(n);
    }
  }

  /** one of them is what he is on */
  let grounded = false;
  /** the shapes within reach of his cloth, in his own space, and the straight box round each */
  const close: Shape[] = [],
    walls = new Float64Array(MANY * 6),
    into = new THREE.Matrix4(),
    middle = v(0, 0, 0),
    off = v(0, 0, 0);
  function gather(root: THREE.Object3D) {
    close.length = 0;
    grounded = false;
    if (!around.length) return;
    into.compose(root.position, root.quaternion, root.scale).invert();
    const {x: X, y: Y, z: Z} = root.position;
    /* a ball round where his bones have the cloth */
    let wide = 0;
    middle.set(0, 0, 0);
    for (let i = 0; i < free.length; i += 4) middle.add(off.fromArray(skin, free[i]! * 3));
    middle.divideScalar(Math.ceil(free.length / 4));
    for (let i = 0; i < free.length; i += 4)
      wide = Math.max(wide, middle.distanceToSquared(off.fromArray(skin, free[i]! * 3)));
    wide = Math.sqrt(wide) + LOOSE;
    for (const list of around)
      for (let i = 0; i < list.length; i++) {
        const s = list[i]!;
        if (!shown(s) || !near(settle(s), X, Y + 1, Z, REACH)) continue;
        settle(s, into, true);
        if (distance(s, middle.x, middle.y, middle.z, off) > wide || close.length === MANY) continue;
        bounds(s, CLEAR, walls, close.length * 6);
        close.push(s);
        grounded ||= s.seat;
      }
  }
  /** out of everything solid */
  function keep(n: number) {
    const o = n * 3;
    for (let i = 0; i < close.length; i++) {
      const w = i * 6;
      if (
        x[o]! <= walls[w]! ||
        x[o]! >= walls[w + 3]! ||
        x[o + 1]! <= walls[w + 1]! ||
        x[o + 1]! >= walls[w + 4]! ||
        x[o + 2]! <= walls[w + 2]! ||
        x[o + 2]! >= walls[w + 5]!
      )
        continue;
      const s = close[i]!,
        top = keepOut(s, x, old, o, CLEAR);
      if (top < 0) continue;
      /* it rubs there */
      for (let k = o; k < o + 3; k++) old[k] = old[k]! + (x[k]! - old[k]!) * rub;
      /* on a seat what hangs does not heap up where it lands: it is drawn on over the edge */
      if (top && s.over && like[n] !== TROUSERS) x[o + 2] = x[o + 2]! + Math.min(top, 0.02);
    }
  }
  function keepAll() {
    if (close.length) for (let i = 0; i < free.length; i++) keep(free[i]!);
  }

  const down = v(0, -1, 0),
    push = v(0, 0, 0),
    speed = v(0, 0, 0),
    before = v(0, 0, 0),
    last = v(0, 0, 0),
    /** the air as it goes past him, in his own space, metres a second */
    air = v(0, 0, 0),
    turn = new THREE.Quaternion(),
    faced = new THREE.Quaternion(),
    swung = new THREE.Quaternion(),
    part = new THREE.Quaternion(),
    pivot = v(0, 0, 0),
    spun = LIKE.map(() => new THREE.Matrix4());
  function spinAbout(list: Float32Array, o: number, e: number[]) {
    const {x: px, y: py, z: pz} = pivot,
      a = list[o]! - px,
      b = list[o + 1]! - py,
      c = list[o + 2]! - pz;
    list[o] = px + e[0]! * a + e[4]! * b + e[8]! * c;
    list[o + 1] = py + e[1]! * a + e[5]! * b + e[9]! * c;
    list[o + 2] = pz + e[2]! * a + e[6]! * b + e[10]! * c;
  }
  /* each kind's numbers for the step now taken */
  const pull = new Float32Array(LIKE.length),
    hold = new Float32Array(LIKE.length),
    take = new Float32Array(LIKE.length);
  /** set by the device's level */
  const thrift = {on: false};
  let clock = 0,
    rub = 0.2,
    fresh = true;

  function pace(h: number, still: boolean) {
    const sixtieths = h * 60;
    for (let k = 0; k < LIKE.length; k++) {
      const {home, keep, drag} = LIKE[k]!;
      /* a spring: it sags by the same amount however short the steps */
      pull[k] = home >= 1 ? 1 : Math.min(1, home * sixtieths * sixtieths);
      hold[k] = Math.pow(still ? 0.6 : keep, sixtieths);
      take[k] = still ? 0 : drag * h;
    }
    rub = 1 - Math.pow(still ? 0.6 : 0.75, sixtieths);
  }

  function step(h: number, floor: number) {
    const g = 9.8 * h * h;
    clock += h;
    const blows = air.lengthSq(),
      ax = air.x,
      ay = air.y,
      az = air.z;
    for (let i = 0; i < free.length; i++) {
      const n = free[i]!,
        o = n * 3,
        k = like[n]!,
        home = pull[k]!,
        keep = hold[k]!,
        a = x[o]!,
        b = x[o + 1]!,
        c = x[o + 2]!;
      let A = a + (a - old[o]!) * keep + down.x * g + push.x * h * h,
        B = b + (b - old[o + 1]!) * keep + down.y * g + push.y * h * h,
        C = c + (c - old[o + 2]!) * keep + down.z * g + push.z * h * h;
      const drag = take[k]!;
      if (drag) {
        /* the air takes hold of a face that stands across it, and hardly of one that lies along it. Gusts run over
           the cloth from where it comes */
        const gust = blows
            ? 1 + 0.55 * Math.sin(clock * 6.3 - (base[o]! * ax + base[o + 2]! * az) * 5 + base[o + 1]! * 11)
            : 1,
          rx = ax * gust - (a - old[o]!) / h,
          ry = ay * gust - (b - old[o + 1]!) / h,
          rz = az * gust - (c - old[o + 2]!) / h,
          nx = normals[o]!,
          ny = normals[o + 1]!,
          nz = normals[o + 2]!,
          into = (nx * rx + ny * ry + nz * rz) * 0.8;
        A += (nx * into + rx * 0.2) * drag * h;
        B += (ny * into + ry * 0.2) * drag * h;
        C += (nz * into + rz * 0.2) * drag * h;
      }
      old[o] = a;
      old[o + 1] = b;
      old[o + 2] = c;
      x[o] = A + (skin[o]! - A) * home;
      x[o + 1] = B + (skin[o + 1]! - B) * home;
      x[o + 2] = C + (skin[o + 2]! - C) * home;
    }
    relax(floor);
  }

  function shade() {
    normals.fill(0);
    for (let t = 0; t < tri.length; t += 3) {
      const a = tri[t]! * 3,
        b = tri[t + 1]! * 3,
        c = tri[t + 2]! * 3;
      const ux = x[b]! - x[a]!,
        uy = x[b + 1]! - x[a + 1]!,
        uz = x[b + 2]! - x[a + 2]!,
        wx = x[c]! - x[a]!,
        wy = x[c + 1]! - x[a + 1]!,
        wz = x[c + 2]! - x[a + 2]!;
      const nx = uy * wz - uz * wy,
        ny = uz * wx - ux * wz,
        nz = ux * wy - uy * wx;
      normals[a] = normals[a]! + nx;
      normals[a + 1] = normals[a + 1]! + ny;
      normals[a + 2] = normals[a + 2]! + nz;
      normals[b] = normals[b]! + nx;
      normals[b + 1] = normals[b + 1]! + ny;
      normals[b + 2] = normals[b + 2]! + nz;
      normals[c] = normals[c]! + nx;
      normals[c + 1] = normals[c + 1]! + ny;
      normals[c + 2] = normals[c + 2]! + nz;
    }
    for (let o = 0; o < N * 3; o += 3) {
      const l = Math.sqrt(normals[o]! ** 2 + normals[o + 1]! ** 2 + normals[o + 2]! ** 2) || 1;
      normals[o] = normals[o]! / l;
      normals[o + 1] = normals[o + 1]! / l;
      normals[o + 2] = normals[o + 2]! / l;
    }
    const P = position.array,
      Q = normal.array;
    for (let i = 0; i < drawn; i++) {
      const o = of[i]! * 3;
      for (let k = 0; k < 3; k++) {
        P[i * 3 + k] = x[o + k]!;
        Q[i * 3 + k] = normals[o + k]!;
      }
    }
    position.needsUpdate = normal.needsUpdate = true;
  }

  /** root: where he is in the world, for his own wind. dt 0 puts the cloth where it would hang by itself */
  function update(root: THREE.Object3D, dt: number) {
    was.set(skin);
    dressUp();
    let moved = 0;
    for (let i = 0; i < skin.length; i += 7) moved = Math.max(moved, Math.abs(skin[i]! - was[i]!));
    for (let w = 0; w < 2; w++)
      for (const r of w ? outer : inner) {
        own.copy(at.get(r.bone)!);
        r.p.copy(r.a).applyMatrix4(own);
        r.q.copy(r.b).applyMatrix4(own);
        if (r.between) {
          r.q.copy(r.between).applyMatrix4(at.get('thL')!);
          r.q.add(half.copy(r.between).applyMatrix4(at.get('thR')!)).multiplyScalar(0.5);
        }
      }
    gauge();
    turn.copy(root.quaternion).invert();
    down.set(0, -1, 0).applyQuaternion(turn);
    gather(root);
    /* the ground under him, unless a leg hangs below it. Where the shape of what he is on is known, that does */
    const ankle = Math.min(inner[1]!.q.y, inner[3]!.q.y),
      floor = !grounded && ankle > -0.12 && down.y < -0.9 ? 0.012 : -Infinity;
    const snap = dt <= 0;
    if (snap && !fresh && moved < 0.002) {
      for (let i = 0; i < x.length; i++) {
        const d = skin[i]! - was[i]!;
        x[i] = x[i]! + d;
        old[i] = old[i]! + d;
      }
      keepAll();
      last.copy(root.position);
      faced.copy(root.quaternion);
      shade();
      return;
    }
    const rate = thrift.on ? THRIFTY : small ? SLOW : RATE;
    /* a frame that long (a tab left and come back to) says nothing of how fast he goes */
    if (snap || fresh || dt > 0.25) {
      x.set(skin);
      old.set(skin);
      speed.set(0, 0, 0);
      before.set(0, 0, 0);
      push.set(0, 0, 0);
      air.set(0, 0, 0);
      shade();
      pace(1 / rate, true);
      for (let i = 0; i < SETTLE; i++) step(1 / rate, floor);
      layOver();
      keepAll();
      old.set(x);
    } else {
      const h = Math.min(dt, 1 / 24),
        scale = root.scale.x || 1;
      /* his own speed, and every change of it, felt as weight */
      speed.subVectors(root.position, last).divideScalar(dt * scale);
      if (speed.length() > 80) speed.copy(before);
      push.subVectors(before, speed).divideScalar(dt).multiplyScalar(0.3).clampLength(0, 14).applyQuaternion(turn);
      before.copy(speed);
      /* the town's wind, and his own going through it */
      const blow = (wind.strength * FULL) / METRE;
      air
        .set(wind.x * blow, 0, wind.z * blow)
        .addScaledVector(speed, -1)
        .clampLength(0, 16)
        .applyQuaternion(turn);
      const n = Math.min(small ? MOST - 1 : MOST, Math.max(1, Math.round(h * rate)));
      /* when he turns, what hangs free is left behind a little */
      swung.copy(turn).multiply(faced);
      const turned = Math.abs(swung.w) < 0.99999;
      pivot.set(at.get('hips')!.elements[12]!, at.get('hips')!.elements[13]!, at.get('hips')!.elements[14]!);
      if (turned) {
        /* all cloth of a kind is turned alike: one matrix for each, in plain numbers */
        for (let k = 0; k < LIKE.length; k++)
          spun[k]!.makeRotationFromQuaternion(part.identity().slerp(swung, (1 - LIKE[k]!.follow) * 0.6));
        for (let i = 0; i < free.length; i++) {
          const m = free[i]!,
            o = m * 3,
            e = spun[like[m]!]!.elements;
          spinAbout(x, o, e);
          spinAbout(old, o, e);
        }
      }
      pace(h / n, false);
      for (let i = 0; i < n; i++) {
        /* his skin moves on a little at a time, and takes the cloth some of the way with it */
        for (let m = 0; m < N; m++) {
          const {follow} = LIKE[like[m]!]!,
            o = m * 3;
          if (away[m] === 0)
            for (let k = o; k < o + 3; k++) {
              old[k] = x[k]!;
              x[k] = was[k]! + ((skin[k]! - was[k]!) * (i + 1)) / n;
            }
          else
            for (let k = o; k < o + 3; k++) {
              const d = ((skin[k]! - was[k]!) * follow) / n;
              x[k] = x[k]! + d;
              old[k] = old[k]! + d;
            }
        }
        step(h / n, floor);
      }
      layOver();
      keepAll();
    }
    fresh = false;
    last.copy(root.position);
    faced.copy(root.quaternion);
    shade();
  }
  return {update, thrift, points: x, skin, away, like, pairs, lengths, stiff, inner, outer, around};
}
export type Drape = ReturnType<typeof makeDrape>;
