/* a street lamp never stands in the way of a flight: one that would is moved along its kerb */
import * as THREE from 'three';
import {BLOCK, GY, INLET, Z0} from '@/engine/city/layout';
import type {StopPlace} from '@/engine/core/types';
import {arrival, makeLeg, type Leg} from '@/engine/flight/leg';
import {V} from '@/engine/lib/math';
import {lampPosts} from '@/engine/sky/night';

/** how far a lamp keeps from every flight, and from the trees and lamps beside it */
export const CLEARANCE = 3.5;
const APART = 3;
/** the box of pole and arm: from the arm's tip over the road to the back of the pole, pavement to head */
const TIP = 7.9,
  BACK = 10.54,
  HEAD = 6.9;

/** a lamp or a tree: the side of the avenue, -1 or 1, and z */
export type Spot = number[];
export interface Move {
  side: number;
  from: number;
  /** null: there was no room, and it is left out */
  to: number | null;
}

/** the flights of these stops, as `core/city.ts` makes them */
export const flights = (places: StopPlace[]) =>
  places.slice(0, -1).map((p, i) => {
    const next = places[i + 1];
    return makeLeg(p.position, next.position, i, p.wallRun, p.stance === 'cling', [arrival(p), arrival(next)]);
  });

/** where he is in these flights, only as low as a lamp could be met */
function lowPoints(legs: Leg[]) {
  const low: THREE.Vector3[] = [],
    p = V();
  for (const l of legs)
    for (const back of [false, true])
      for (let t = 0; t <= l.T; t += 0.02) {
        l.flown(t, back, p);
        if (p.y < HEAD + CLEARANCE && Math.abs(p.x) < BACK + CLEARANCE) low.push(p.clone());
      }
  return low;
}

export function distanceToLamp(p: {x: number; y: number; z: number}, side: number, z: number) {
  const x = side * p.x;
  return Math.hypot(Math.max(0, TIP - x, x - BACK), Math.max(0, GY - p.y, p.y - HEAD), p.z - z);
}

/** the pavement runs along the block, not across a side street or over the inlet */
const paved = (side: number, z: number) =>
  (((Z0 - z) % BLOCK) + BLOCK) % BLOCK <= 69 && !(side < 0 && z < INLET[1] && z > INLET[0]);

/** moves, in `lamps` itself, each lamp that stands in a flight to the nearest clear place, or takes it out */
export function clearLamps(lamps: Spot[], trees: Spot[], places: StopPlace[]) {
  const low = lowPoints(flights(places)),
    clear = (side: number, z: number) => low.every(p => distanceToLamp(p, side, z) >= CLEARANCE),
    moves: Move[] = [];
  for (let i = 0; i < lamps.length; i++) {
    const [side, from] = lamps[i];
    if (clear(side, from)) continue;
    const free = (z: number) =>
      paved(side, z) &&
      clear(side, z) &&
      trees.every(([s, at]) => s !== side || Math.hypot(11.6 - 10.4, at - z) >= APART) &&
      lamps.every(([s, at], n) => n === i || s !== side || Math.abs(at - z) >= APART);
    let to: number | null = null;
    for (let d = 0.1; d < 40 && to === null; d += 0.1) to = [from + d, from - d].find(free) ?? null;
    moves.push({side, from, to});
    if (to === null) lamps.splice(i--, 1);
    else lamps[i] = [side, to];
  }
  return moves;
}

/** the sky stands its glow, its cones and the lamps that light things before the city is built: they go after
    their posts */
export function followLamps(scene: THREE.Scene, moves: Move[]) {
  if (!moves.length) return;
  const posts = lampPosts() as THREE.Vector3[],
    gone = -1000;
  for (const {side, from, to} of moves) {
    const was = (x: number, z: number) => Math.sign(x) === side && Math.abs(z - from) < 0.01;
    const post = posts.find(q => was(q.x, q.z));
    if (post) {
      if (to === null) posts.splice(posts.indexOf(post), 1);
      else post.z = to;
    }
    scene.traverse(o => {
      const cones = o as THREE.InstancedMesh;
      if (cones.name === 'lamp-cones') {
        const m = new THREE.Matrix4(),
          at = V();
        for (let i = 0; i < cones.count; i++) {
          cones.getMatrixAt(i, m);
          at.setFromMatrixPosition(m);
          if (!was(at.x, at.z)) continue;
          cones.setMatrixAt(i, m.setPosition(at.x, to === null ? gone : at.y, to ?? from));
          cones.instanceMatrix.needsUpdate = true;
        }
      }
      /* the glow is one sprite drawn once a post, placed by an attribute its paint reads */
      const paint = (o as THREE.Sprite).isSprite ? ((o as THREE.Sprite).material as object) : null;
      const at = (paint as {positionNode?: {value?: THREE.BufferAttribute}} | null)?.positionNode?.value;
      if (!at?.isBufferAttribute) return;
      for (let i = 0; i < at.count; i++) {
        if (!was(at.getX(i), at.getZ(i))) continue;
        if (to === null) at.setY(i, gone);
        else at.setZ(i, to);
        at.needsUpdate = true;
      }
    });
  }
  /* the lamps that light things are looked for from high z to low */
  posts.sort((a, b) => b.z - a.z);
}
