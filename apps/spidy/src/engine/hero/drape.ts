/* The dhoti, its pleats and the tails of his sash: real cloth, not skin. Every point has a place his bones give it and
   may leave that place by so many millimetres, less where the cloth is held (waist, calf), more where it hangs free.
   In between it keeps its length, falls, lags behind him, blows in his own wind and lies on his legs instead of
   cutting through them. All of it is worked out in his own space, in metres, on the processor: a few thousand points,
   the same with WebGPU, with WebGL and in the tests */
import * as THREE from 'three';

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
export const INNER = legs([0.092, 0.07], [0.072, 0.056]),
  OUTER = [
    ...legs([0.138, 0.128], [0.12, 0.08]),
    {bone: 'hips', a: v(-0.07, -0.07, 0.005), b: v(0.07, -0.07, 0.005), ra: 0.136, rb: 0.136},
    {bone: 'hips', a: v(-0.03, 0.03, 0.03), b: v(0.03, 0.03, 0.03), ra: 0.128, rb: 0.128},
    /* the cloth that hangs between his legs */
    {bone: 'hips', a: v(0, -0.09, 0.02), b: v(0, 0, 0), ra: 0.098, rb: 0.115, between: v(0, -0.22, 0.012)},
  ];

const STEP = 1 / 60,
  /** a pose that is simply put on him is let hang this long */
  SETTLE = 45;
/* per kind: how much of the way his skin moves it goes along with, how hard it is drawn back there, how much of its own
   speed it keeps, how stiff it is in a fold, how much wind it catches */
const LIKE = [
  {follow: 0.82, home: 0.14, keep: 0.93, bend: 0, wind: 0.5},
  {follow: 0.4, home: 0.022, keep: 0.965, bend: 0.5, wind: 0.42},
  {follow: 1, home: 1, keep: 0, bend: 0, wind: 0},
  {follow: 0.3, home: 0.002, keep: 0.978, bend: 0.3, wind: 1.1},
];

export function makeDrape(
  geometry: THREE.BufferGeometry,
  {far, kind}: Cut,
  names: string[],
  rest: Record<string, [number, number, number]>,
  bones: Record<string, THREE.Object3D>,
  body: THREE.Object3D,
) {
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
  const ROW = 9,
    solid = [new Float64Array(INNER.length * ROW), new Float64Array(OUTER.length * ROW)];
  function gauge() {
    [inner, outer].forEach((list, w) => {
      list.forEach(({p, q, ra, rb}, i) => {
        const dx = q.x - p.x,
          dy = q.y - p.y,
          dz = q.z - p.z;
        solid[w]!.set([p.x, p.y, p.z, dx, dy, dz, 1 / (dx * dx + dy * dy + dz * dz), ra, rb - ra], i * ROW);
      });
    });
  }
  /** out of his legs, to their surface */
  function clear(o: number, list: Float64Array) {
    for (let c = 0; c < list.length; c += ROW) {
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
      for (let k = o; k < o + 3; k++) old[k] = old[k]! + (x[k]! - old[k]!) * 0.35;
    }
  }

  function relax(times: number, floor: number) {
    for (let turn = 0; turn < times; turn++) {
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
          by = ((l - want) / l) * (s > 0 ? (l > want ? 1 : 0.5) : -s),
          a = by * giveA[i]!,
          b = by * giveB[i]!;
        x[p] = x[p]! + dx * a;
        x[p + 1] = x[p + 1]! + dy * a;
        x[p + 2] = x[p + 2]! + dz * a;
        x[q] = x[q]! - dx * b;
        x[q + 1] = x[q + 1]! - dy * b;
        x[q + 2] = x[q + 2]! - dz * b;
      }
      const touch = turn >= times - 2;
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
        if (!touch) continue;
        clear(o, solid[like[n] === TROUSERS ? 0 : 1]!);
        if (x[o + 1]! < floor) x[o + 1] = floor;
      }
    }
  }

  const down = v(0, -1, 0),
    push = v(0, 0, 0),
    speed = v(0, 0, 0),
    before = v(0, 0, 0),
    last = v(0, 0, 0),
    turn = new THREE.Quaternion();
  let clock = 0,
    fresh = true;

  function step(h: number, times: number, floor: number, still: boolean) {
    const g = 9.8 * h * h;
    clock += h;
    const flutter = Math.min(1, speed.length() / 9);
    for (let i = 0; i < free.length; i++) {
      const n = free[i]!,
        o = n * 3,
        {home, keep, wind} = LIKE[like[n]!]!,
        blown = wind * h * h,
        /* gusts run along the cloth */
        gust = flutter ? flutter * blown * Math.sin(clock * 17 + base[o]! * 21 + base[o + 1]! * 13) * 5 : 0,
        calm = still ? 0.6 : keep;
      const a = x[o]!,
        b = x[o + 1]!,
        c = x[o + 2]!,
        A = a + (a - old[o]!) * calm + down.x * g + push.x * blown + gust,
        B = b + (b - old[o + 1]!) * calm + down.y * g + push.y * blown,
        C = c + (c - old[o + 2]!) * calm + down.z * g + push.z * blown + gust * 0.8;
      old[o] = a;
      old[o + 1] = b;
      old[o + 2] = c;
      x[o] = A + (skin[o]! - A) * home;
      x[o + 1] = B + (skin[o + 1]! - B) * home;
      x[o + 2] = C + (skin[o + 2]! - C) * home;
    }
    relax(times, floor);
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
    const P = position.array,
      Q = normal.array;
    for (let i = 0; i < drawn; i++) {
      const o = of[i]! * 3,
        l = Math.sqrt(normals[o]! ** 2 + normals[o + 1]! ** 2 + normals[o + 2]! ** 2) || 1;
      for (let k = 0; k < 3; k++) {
        P[i * 3 + k] = x[o + k]!;
        Q[i * 3 + k] = normals[o + k]! / l;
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
    for (const list of [inner, outer])
      for (const r of list) {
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
    /* the ground under him, unless a leg hangs below it */
    const low = Math.min(...['L', 'R'].map(e => at.get('shin' + e)!.elements[13]! - 0.48));
    const floor = low > -0.12 && down.y < -0.9 ? 0.012 : -Infinity;
    const snap = dt <= 0;
    if (snap && !fresh && moved < 0.002) {
      for (let i = 0; i < x.length; i++) {
        const d = skin[i]! - was[i]!;
        x[i] = x[i]! + d;
        old[i] = old[i]! + d;
      }
      last.copy(root.position);
      shade();
      return;
    }
    if (snap || fresh) {
      x.set(skin);
      old.set(skin);
      speed.set(0, 0, 0);
      before.set(0, 0, 0);
      push.set(0, 0, 0);
      for (let i = 0; i < SETTLE; i++) step(STEP, 3, floor, true);
      old.set(x);
    } else {
      const h = Math.min(dt, 1 / 24),
        scale = root.scale.x || 1;
      /* his own speed, felt as wind, and every change of it, felt as weight */
      speed.subVectors(root.position, last).divideScalar(dt * scale);
      if (speed.length() > 80) speed.copy(before);
      push
        .subVectors(before, speed)
        .divideScalar(dt)
        .multiplyScalar(0.35)
        .clampLength(0, 12)
        .addScaledVector(speed, -0.8)
        .clampLength(0, 15)
        .applyQuaternion(turn);
      before.copy(speed);
      for (let n = 0; n < N; n++) {
        const {follow} = LIKE[like[n]!]!,
          o = n * 3,
          held = away[n] === 0;
        for (let k = o; k < o + 3; k++) {
          if (held) {
            old[k] = x[k]!;
            x[k] = skin[k]!;
          } else {
            const d = (skin[k]! - was[k]!) * follow;
            x[k] = x[k]! + d;
            old[k] = old[k]! + d;
          }
        }
      }
      const n = Math.max(1, Math.round(h / STEP));
      for (let i = 0; i < n; i++) step(h / n, 3, floor, false);
    }
    fresh = false;
    last.copy(root.position);
    shade();
  }
  return {update, points: x, skin, away, like, pairs, lengths, stiff, inner, outer};
}
export type Drape = ReturnType<typeof makeDrape>;
