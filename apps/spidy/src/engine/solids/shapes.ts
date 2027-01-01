/* What is solid, as exact simple shapes: boxes turned any way and capsules, each standing by itself or carried by an
   object, so that what moves takes its shape along. `settle` puts a shape where it is now, in the world or in any other
   space; everything else is asked of it there. Nothing here makes anything new while a scene runs */
import * as THREE from 'three';

export interface Shape {
  box: boolean;
  /** a box: its middle. A capsule: one end */ a: THREE.Vector3;
  /** a box: half its sizes. A capsule: the other end */ b: THREE.Vector3;
  /** a capsule's radius, a box's rounding */ r: number;
  /** a box's turn about its own up */ yaw: number;
  on?: THREE.Object3D;
  /** he is on it: the ground, and what lies on it may not be pushed out through its underside */ seat: boolean;
  /** what lands on its top is drawn on over its front edge */ over: boolean;
  /** room to be left round it */ room: number;
  /** only the first share of an arm's length minds it: its claw takes hold of it */ upto: number;
  /** and only past this share: the arm grows out of it */ from: number;
  /* as settled: a box as middle, three axes and half sizes, a capsule as two ends; the radius last */
  at: Float64Array;
  /** a ball round the whole of it: middle and radius */ ball: Float64Array;
}
type Extra = Partial<Pick<Shape, 'on' | 'seat' | 'over' | 'room' | 'upto' | 'from' | 'yaw' | 'r'>>;
const make = (box: boolean, a: THREE.Vector3, b: THREE.Vector3, more: Extra): Shape => ({
  box,
  a,
  b,
  r: 0,
  yaw: 0,
  seat: false,
  over: false,
  room: 0,
  upto: 1,
  from: 0,
  at: new Float64Array(16),
  ball: new Float64Array(4),
  ...more,
});
/** a box by its middle and its sizes */
export const box = (x: number, y: number, z: number, w: number, h: number, d: number, more: Extra = {}) =>
  make(true, new THREE.Vector3(x, y, z), new THREE.Vector3(w / 2, h / 2, d / 2), more);
export const capsule = (a: THREE.Vector3, b: THREE.Vector3, r: number, more: Extra = {}) =>
  make(false, a, b, {...more, r});

/** neither it nor anything that carries it is hidden */
export function shown(s: Shape) {
  for (let o: THREE.Object3D | null | undefined = s.on; o; o = o.parent) if (!o.visible) return false;
  return true;
}

const m = new THREE.Matrix4(),
  p = new THREE.Vector3(),
  q = new THREE.Vector3(),
  turn = new THREE.Matrix4();

/** where it is now. `into` takes the world to another space. `fresh`: its carrier's matrix is already up to date */
export function settle(s: Shape, into?: THREE.Matrix4, fresh = false): Shape {
  if (s.on && !fresh) s.on.updateWorldMatrix(true, false);
  if (s.on) m.copy(s.on.matrixWorld);
  else m.identity();
  if (into) m.premultiply(into);
  const e = m.elements,
    at = s.at,
    scale = Math.hypot(e[0]!, e[1]!, e[2]!);
  at[15] = s.r * scale;
  p.copy(s.a).applyMatrix4(m);
  at[0] = p.x;
  at[1] = p.y;
  at[2] = p.z;
  if (s.box) {
    if (s.yaw) m.multiply(turn.makeRotationY(s.yaw));
    for (let k = 0; k < 3; k++) {
      q.set(e[k * 4]!, e[k * 4 + 1]!, e[k * 4 + 2]!).normalize();
      at[3 + k * 3] = q.x;
      at[4 + k * 3] = q.y;
      at[5 + k * 3] = q.z;
    }
    at[12] = s.b.x * scale;
    at[13] = s.b.y * scale;
    at[14] = s.b.z * scale;
    s.ball[0] = p.x;
    s.ball[1] = p.y;
    s.ball[2] = p.z;
    s.ball[3] = s.b.length() * scale;
  } else {
    q.copy(s.b).applyMatrix4(m);
    at[3] = q.x;
    at[4] = q.y;
    at[5] = q.z;
    s.ball[0] = (p.x + q.x) / 2;
    s.ball[1] = (p.y + q.y) / 2;
    s.ball[2] = (p.z + q.z) / 2;
    s.ball[3] = p.distanceTo(q) / 2 + at[15]!;
  }
  return s;
}

/** the ball check: may anything within `r` of the point touch it at all */
export function near(s: Shape, x: number, y: number, z: number, r = 0) {
  const b = s.ball,
    dx = x - b[0]!,
    dy = y - b[1]!,
    dz = z - b[2]!,
    reach = b[3]! + r;
  return dx * dx + dy * dy + dz * dz < reach * reach;
}

/** how far the point is from its surface, less than nothing inside it. `out` gets the way out */
export function distance(s: Shape, x: number, y: number, z: number, out: THREE.Vector3): number {
  const at = s.at;
  if (!s.box) {
    const dx = at[3]! - at[0]!,
      dy = at[4]! - at[1]!,
      dz = at[5]! - at[2]!,
      long = dx * dx + dy * dy + dz * dz;
    let t = long ? ((x - at[0]!) * dx + (y - at[1]!) * dy + (z - at[2]!) * dz) / long : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    out.set(x - at[0]! - dx * t, y - at[1]! - dy * t, z - at[2]! - dz * t);
    const d = out.length();
    if (d > 1e-9) out.divideScalar(d);
    else out.set(0, 1, 0);
    return d - at[15]!;
  }
  const X = x - at[0]!,
    Y = y - at[1]!,
    Z = z - at[2]!,
    round = at[15]!;
  let ox = 0,
    oy = 0,
    oz = 0,
    far = 0,
    best = -Infinity,
    axis = 0,
    side = 1;
  for (let k = 0; k < 3; k++) {
    const i = 3 + k * 3,
      v = X * at[i]! + Y * at[i + 1]! + Z * at[i + 2]!,
      d = Math.abs(v) - (at[12 + k]! - round),
      way = v < 0 ? -1 : 1;
    if (d > 0) {
      ox += at[i]! * d * way;
      oy += at[i + 1]! * d * way;
      oz += at[i + 2]! * d * way;
      far += d * d;
    }
    if (d > best && !(s.seat && k === 1 && way < 0)) {
      best = d;
      axis = i;
      side = way;
    }
  }
  if (far > 0) {
    far = Math.sqrt(far);
    out.set(ox / far, oy / far, oz / far);
    return far - round;
  }
  out.set(at[axis]! * side, at[axis + 1]! * side, at[axis + 2]! * side);
  return best - round;
}

/** the straight box round a settled shape, `gap` wider: low x, y, z, then high, into `out` at `i` */
export function bounds(s: Shape, gap: number, out: Float64Array, i: number) {
  const at = s.at;
  for (let k = 0; k < 3; k++) {
    const half = s.box
      ? Math.abs(at[3 + k]!) * at[12]! + Math.abs(at[6 + k]!) * at[13]! + Math.abs(at[9 + k]!) * at[14]!
      : Math.abs(at[3 + k]! - at[k]!) / 2 + at[15]!;
    const middle = s.box ? at[k]! : (at[k]! + at[3 + k]!) / 2;
    out[i + k] = middle - half - gap;
    out[i + 3 + k] = middle + half + gap;
  }
}

const way = new THREE.Vector3();
/** how far a capsule from `from` to `to`, `r` thick, is from the shape. `out` gets the way to move the capsule */
export function capsuleDistance(s: Shape, from: THREE.Vector3, to: THREE.Vector3, r: number, out: THREE.Vector3) {
  const at = (t: number) =>
    distance(s, from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t, from.z + (to.z - from.z) * t, way);
  /* the distance to either kind has one hollow along a straight line: close in on it */
  let low = 0,
    high = 1;
  for (let i = 0; i < 24; i++) {
    const a = low + (high - low) / 3,
      b = high - (high - low) / 3;
    if (at(a) < at(b)) high = b;
    else low = a;
  }
  const d = at((low + high) / 2);
  out.copy(way);
  return d - r;
}

/** Moves a point of cloth at `x[o]` out of it, `gap` clear of its surface. It leaves by the face it came in through, as
    `old` says, so that it never comes out on the far side of something thin. Returns how deep it was where it left by
    the top, else 0, and -1 where it was not in it */
export function keepOut(s: Shape, x: Float32Array, old: Float32Array, o: number, gap: number): number {
  const at = s.at;
  if (!s.box) {
    if (!near(s, x[o]!, x[o + 1]!, x[o + 2]!, gap)) return -1;
    const d = distance(s, x[o]!, x[o + 1]!, x[o + 2]!, way);
    if (d >= gap) return -1;
    x[o] = x[o]! + way.x * (gap - d);
    x[o + 1] = x[o + 1]! + way.y * (gap - d);
    x[o + 2] = x[o + 2]! + way.z * (gap - d);
    return 0;
  }
  const X = x[o]! - at[0]!,
    Y = x[o + 1]! - at[1]!,
    Z = x[o + 2]! - at[2]!,
    u = X * at[3]! + Y * at[4]! + Z * at[5]!,
    v = X * at[6]! + Y * at[7]! + Z * at[8]!,
    w = X * at[9]! + Y * at[10]! + Z * at[11]!,
    a = at[12]! + gap - Math.abs(u),
    b = at[13]! + gap - Math.abs(v),
    c = at[14]! + gap - Math.abs(w);
  if (a <= 0 || b <= 0 || c <= 0) return -1;
  const OX = old[o]! - at[0]!,
    OY = old[o + 1]! - at[1]!,
    OZ = old[o + 2]! - at[2]!;
  let face = -1,
    side = 1,
    most = -1e-4;
  for (let k = 0; k < 3; k++) {
    const i = 3 + k * 3,
      was = OX * at[i]! + OY * at[i + 1]! + OZ * at[i + 2]!,
      past = Math.abs(was) - at[12 + k]! - gap;
    if (past > most && !(s.seat && k === 1 && was < 0)) {
      most = past;
      face = k;
      side = was < 0 ? -1 : 1;
    }
  }
  if (face < 0) {
    /* it was in already: the nearest face, the top of a seat before others */
    const under = s.seat && v < 0 ? b + at[13]! * 4 : b;
    face = a < c ? (a < under ? 0 : 1) : c < under ? 2 : 1;
    side = (face === 0 ? u : face === 1 ? v : w) < 0 ? -1 : 1;
    if (s.seat && face === 1) side = 1;
  }
  const now = face === 0 ? u : face === 1 ? v : w,
    by = side * (at[12 + face]! + gap) - now,
    i = 3 + face * 3;
  x[o] = x[o]! + at[i]! * by;
  x[o + 1] = x[o + 1]! + at[i + 1]! * by;
  x[o + 2] = x[o + 2]! + at[i + 2]! * by;
  return face === 1 && side > 0 ? Math.abs(by) : 0;
}
