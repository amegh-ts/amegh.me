import type {StopPlace} from '@/engine/core/types';
import type {Leg} from '@/engine/flight/leg';
import * as THREE from 'three';
import {TALL} from '@/engine/camera/framing';
import {AVE, overWater, SHORE_X} from '@/engine/city/layout';
import {toon} from '@/engine/lib/materials';
import {rad, V} from '@/engine/lib/math';
import {joined, place, still, type Part} from '@/engine/lib/merge';

/** how far behind the building line the mast stands, and the shortest jib */
const BEHIND = 2,
  SHORTEST = 6;
const STEEL = 0xb8202c,
  CAB = 0x1b1820;

/* cranes of one height are the same crane: built once, shared */
const shapes = new Map<string, ReturnType<typeof joined>>();
let paint: THREE.Material | null = null;

/** a jib longer than this is held up from a head above the mast */
const HEADED = 42;

/** the whole crane, joined: it has no moving part */
function shape(H: number, X: number) {
  const key = `${H} ${X}`;
  let made = shapes.get(key);
  if (made) return made;
  const parts: Part[] = [];
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: number, ink = 1.4, tip = 0) =>
    parts.push({
      geo: new THREE.BoxGeometry(w, h, d).rotateZ(tip).translate(x, y, z),
      color,
      ink,
    });
  for (const x of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) box(0.16, H + 3, 0.16, X + x, H / 2 - 1, z, STEEL, 1);
  for (let y = 1.5; y < H; y += 2.2) {
    box(1.1, 0.1, 0.1, X, y, 0.5, STEEL, 0.7);
    box(0.08, 2.3, 0.08, X, y + 1.1, 0.5, STEEL, 0.7, ((y / 2.2) | 0) % 2 ? 0.45 : -0.45);
  }
  /* a long jib wants a head to be tied from, and a longer counter-jib with more weight on it */
  const long = X > HEADED,
    tail = long ? 4 : 0;
  if (long) {
    const top = H + X * 0.12,
      tie = (x: number, y: number) => {
        const dx = x - X,
          dy = y - top;
        box(Math.hypot(dx, dy), 0.09, 0.09, X + dx / 2, top + dy / 2, 0, STEEL, 0.6, Math.atan(dy / dx));
      };
    for (const x of [-0.5, 0.5]) box(0.14, top - H + 0.3, 0.14, X + x * 0.6, (H + top) / 2, 0, STEEL, 1, x * 0.1);
    tie(X * 0.3, H + 1.1);
    tie(X * 0.65, H + 1.1);
    tie(X + 4 + tail, H);
    for (const z of [-0.35, 0.35]) box(tail, 0.18, 0.18, X + 4 + tail / 2, H, z, STEEL, 1);
    box(1.8, 1.6, 1.3, X + 3.4 + tail, H - 0.7, 0, 0x56607c);
  }
  box(X + 5, 0.18, 0.18, X / 2 + 1.5, H, -0.35, STEEL, 1);
  box(X + 5, 0.18, 0.18, X / 2 + 1.5, H, 0.35, STEEL, 1);
  box(X + 3, 0.14, 0.14, X / 2 + 1, H + 1.1, 0, STEEL, 1);
  for (let x = 0; x < X + 3; x += 1.5) box(0.07, 1.5, 0.07, x, H + 0.55, 0, STEEL, 0.6, (x / 1.5) % 2 ? 0.75 : -0.75);
  box(1.5, 1.3, 1.3, X, H - 0.8, 0, CAB);
  box(1.4, 1.2, 1.2, X + 3.8, H - 0.5, 0, 0x56607c);
  box(0.5, 0.6, 0.9, 0, H - 0.45, 0, CAB);
  parts.push({geo: new THREE.TorusGeometry(0.24, 0.07, 8, 18).translate(0, H - 0.9, 0), color: 0xc8202c, ink: 1});
  shapes.set(key, (made = joined(parts)));
  return made;
}

/** the roof a mast at (x, z) comes through: the highest top under it, or 0 where it stands on the ground.
    `boxes` as `build` returns them: x, z, width, depth, bottom, top */
export function roofAt(boxes: number[][], x: number, z: number) {
  return boxes.reduce(
    (top, [bx, bz, w, d, , b]) => (Math.abs(x - bx) <= w / 2 && Math.abs(z - bz) <= d / 2 ? Math.max(top, b) : top),
    0,
  );
}

let base: ReturnType<typeof joined> | null = null;
/** the concrete block and steel collar a mast is bolted to where it passes a roof, and round it the bare columns and
    beams of the floor being put up, so that a crane on a roof reads as a building site */
function footing() {
  if (base) return base;
  const parts: Part[] = [
    {geo: new THREE.BoxGeometry(2.2, 0.45, 2.2).translate(0, 0.22, 0), color: 0x8a8494, ink: 1.2},
    {geo: new THREE.BoxGeometry(1.5, 0.35, 1.5).translate(0, 0.62, 0), color: CAB, ink: 1},
  ];
  const bare = (w: number, h: number, d: number, x: number, y: number, z: number) =>
    parts.push({geo: new THREE.BoxGeometry(w, h, d).translate(x, y, z), color: 0x8a8494, ink: 1});
  for (const x of [-3, 0, 3]) for (const z of [-3, 3]) bare(0.35, 3.2, 0.35, x, 1.6, z);
  for (const z of [-3, 3]) bare(6.35, 0.25, 0.35, 0, 3.2, z);
  for (const x of [-3, 3]) bare(0.35, 0.25, 6, x, 3.2, 0);
  return (base = joined(parts));
}

/** where the mast of the crane for an anchor stands: off the avenue, behind the row of buildings on the anchor's own
    side, so that neither he nor the camera meets it. An anchor over the middle takes `side` */
export function mast(x: number, side: number) {
  const s = Math.abs(x) > 1.5 ? Math.sign(x) : side;
  return {side: s, reach: Math.max(SHORTEST, AVE + BEHIND - s * x)};
}

/** what must not have a mast in front of it */
export interface Views {
  stops: StopPlace[];
  legs: Leg[];
}
/** half the picture at a distance of 1, sideways and up, with room for the frame being shifted off its middle */
const WIDE = 0.85,
  TALLEST = 0.55,
  /** further than this a mast is one more thin line in the haze */
  FAR = 110,
  /** how close to a flight's camera a mast is too close */
  NEAR = 38,
  LONGEST = 42,
  /** the longest jib that reaches out over the inlet from dry land */
  OUTREACH = 58;

/** the camera at a stop on a desktop, near enough: where it is and its three axes */
function eye(s: StopPlace) {
  const a = rad(s.azimuth),
    e = rad(s.elevation),
    away = V(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)),
    at = V(...s.position);
  at.y += s.middle ?? TALL * 0.5;
  const from = at.addScaledVector(away, TALL / (s.share * 2 * Math.tan(rad(20)))),
    to = away.negate(),
    right = V(-to.z, 0, to.x).normalize();
  return {from, to, right, up: right.clone().cross(to)};
}

/** where the camera can be in the flights of these legs, both ways, with the way it looks */
function trails(legs: Leg[]) {
  const all: {from: THREE.Vector3; to: THREE.Vector3}[] = [],
    p = V();
  for (const l of legs)
    for (let i = 1; i < 24; i++) {
      l.at((l.T * i) / 24, p);
      for (const d of [1, -1]) {
        const from = p.clone().addScaledVector(l.F, -11 * d);
        from.y += 1.5;
        all.push({from, to: l.F.clone().multiplyScalar(d)});
      }
    }
  return all;
}

/** how much of a mast of height `H` at (x, z) is in a stop's picture or in front of a flight's camera. 0: none */
export function intrusion(
  x: number,
  z: number,
  H: number,
  eyes: ReturnType<typeof eye>[],
  cameras: ReturnType<typeof trails>,
) {
  let cost = 0;
  const v = V();
  for (let y = H + 1; y > 0; y -= 3) {
    for (const c of eyes) {
      v.set(x, y, z).sub(c.from);
      const deep = v.dot(c.to);
      if (deep > 1 && deep < FAR && Math.abs(v.dot(c.right)) < WIDE * deep && Math.abs(v.dot(c.up)) < TALLEST * deep)
        cost += 4 * (1 + (FAR - deep) / FAR);
    }
    for (const c of cameras) {
      v.set(x, y, z).sub(c.from);
      const deep = v.x * c.to.x + v.z * c.to.z,
        off = Math.abs(v.x * c.to.z - v.z * c.to.x);
      if (deep > 0 && deep < NEAR && off < 2 + deep * 0.7 && Math.abs(v.y) < 3 + deep * 0.5) cost += 0.4;
    }
  }
  return cost;
}

/** out on the bay or in the inlet, where nothing can be stood */
const wet = (x: number, z: number) => x < SHORE_X || (x < -AVE && overWater({x, z}));

const within = (boxes: number[][], x: number, z: number, y: number) =>
  boxes.some(([bx, bz, w, d, a, b]) => Math.abs(x - bx) <= w / 2 && Math.abs(z - bz) <= d / 2 && y >= a && y <= b);

/** where the mast for the anchor `an` stands: which way the jib runs from the anchor, and how long it is. The mast is
    off the avenue, clear of every stop's picture and of the foreground of the flights as far as the city allows, and
    its jib goes through nothing. `eyes` and `flights` come from `views` */
export function siteFor(an: THREE.Vector3, leg: Leg, n: number, boxes: number[][], views: Views, k: number) {
  const eyes = views.stops.slice(Math.max(0, k - 1), k + 3).map(eye),
    cameras = trails(views.legs.slice(Math.max(0, k - 1), k + 2)),
    path: THREE.Vector3[] = [];
  for (const l of views.legs.slice(Math.max(0, k - 1), k + 2))
    for (let i = 0; i <= 60; i++) {
      const p = V();
      l.at((l.T * i) / 60, p);
      path.push(p);
    }
  const H = an.y + 0.9,
    usual = mast(an.x, Math.sign(leg.left.x * leg.sides[n]) || 1),
    spots: {yaw: number; reach: number; x: number; z: number; cost: number}[] = [];
  for (let turn = 0; turn < 24; turn++) {
    const yaw = (turn * Math.PI) / 12;
    for (let reach = SHORTEST; reach <= (overWater(an) ? OUTREACH : LONGEST); reach += 2) {
      const x = an.x + Math.cos(yaw) * reach,
        z = an.z + Math.sin(yaw) * reach;
      if (Math.abs(x) < AVE + BEHIND) continue;
      /* a short jib and the anchor's own side are how a site is laid out; the ground is better than a roof */
      const cost =
        intrusion(x, z, H, eyes, cameras) +
        reach * 0.05 +
        (Math.sign(x) === usual.side ? 0 : 1) +
        (roofAt(boxes, x, z) ? 0.5 : 0) +
        /* a building site is on land, not out on the water */
        (wet(x, z) ? 3 : 0);
      spots.push({yaw, reach, x, z, cost});
    }
  }
  spots.sort((a, b) => a.cost - b.cost);
  const clear = (s: (typeof spots)[number]) => {
    /* not inside a taller building, and nothing of it in the way of a flight */
    if (roofAt(boxes, s.x, s.z) > an.y - 2) return false;
    for (let d = 1; d <= s.reach + 4; d += 1.5)
      if (within(boxes, an.x + Math.cos(s.yaw) * d, an.z + Math.sin(s.yaw) * d, H)) return false;
    return path.every(p => p.y > H + 1 || Math.hypot(p.x - s.x, p.z - s.z) > 4);
  };
  const best = spots.find(s => s.reach <= LONGEST && clear(s));
  /* an anchor over the inlet whose crane would stand in the water has it on good land instead, on a longer jib */
  const ashore = overWater(an) && (!best || wet(best.x, best.z)) ? spots.find(s => !wet(s.x, s.z) && clear(s)) : null;
  return ashore ?? best ?? {yaw: usual.side > 0 ? 0 : Math.PI, reach: usual.reach};
}

/* cranes that carry the swing anchors, so every thread is tied to something */
export function crane(scene: THREE.Scene, leg: Leg, n: number, boxes: number[][] = [], views?: Views) {
  const g = new THREE.Group(),
    an = leg.anchors[n];
  scene.add(g);
  /* a wall run takes the place of the first swing: nothing hangs there, so nothing is built */
  if (leg.wall && n === 0) return g;
  const usual = mast(an.x, Math.sign(leg.left.x * leg.sides[n]) || 1),
    {yaw, reach} = views
      ? siteFor(an, leg, n, boxes, views, views.legs.indexOf(leg))
      : {yaw: usual.side > 0 ? 0 : Math.PI, reach: usual.reach};
  g.position.set(an.x, 0, an.z);
  g.rotation.y = -yaw;
  paint ||= toon(0xffffff, {vertexColors: true});
  place(g, shape(an.y + 0.9, reach), paint, true);
  /* a mast that rises out of a building stands on something there, instead of through the tar */
  const roof = roofAt(boxes, an.x + Math.cos(yaw) * reach, an.z + Math.sin(yaw) * reach);
  if (roof > 0 && roof < an.y - 2) place(g, footing(), paint, true).position.set(reach, roof, 0);
  still(g);
  return g;
}
