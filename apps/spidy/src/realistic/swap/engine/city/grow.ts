/* a street tree grown by space colonization: points are scattered where the crown is to be, and the trunk grows
   toward whichever are near until they are used up. Its branches are drawn as wood and its ends carry clusters of leaf
   cards. Its foot is at y 0 */
import * as THREE from 'three/webgpu';
import {makeRandom} from '@/engine/lib/random';
import {treeShape, type Crown} from './tree';

export const CROWN = {y: 3.2, rx: 1.3, ry: 1.05};
export const MAX_TRIANGLES = 700;
const POINTS = 70,
  STEP = 0.48,
  REACH = 1.5,
  KILL = 0.62,
  /** joints, the foot among them */ NODES = 23,
  BLOBS = 10;

export interface Joint {
  at: THREE.Vector3;
  /** the joint it grew from, -1 for the foot */ from: number;
}

export function skeleton(seed: number): Joint[] {
  const rand = makeRandom(seed);
  rand();
  const left: THREE.Vector3[] = [];
  while (left.length < POINTS) {
    const p = new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1));
    if (p.lengthSq() <= 1) left.push(p.set(p.x * CROWN.rx, CROWN.y + p.y * CROWN.ry, p.z * CROWN.rx));
  }
  const joints: Joint[] = [{at: new THREE.Vector3(), from: -1}];
  /* the bare trunk, up to the underside of the crown */
  for (const y of [1.1, 2.1]) joints.push({at: new THREE.Vector3(0, y, 0), from: joints.length - 1});
  while (joints.length < NODES && left.length) {
    const pull = new Map<number, THREE.Vector3>();
    for (const p of left) {
      let best = -1,
        near = REACH;
      for (let i = 2; i < joints.length; i++) {
        const d = joints[i]!.at.distanceTo(p);
        if (d < near) [best, near] = [i, d];
      }
      if (best < 0) continue;
      const sum = pull.get(best) ?? new THREE.Vector3();
      pull.set(best, sum.add(p.clone().sub(joints[best]!.at).normalize()));
    }
    let grew = false;
    for (const [from, way] of pull) {
      if (joints.length >= NODES) break;
      const at = way.normalize().multiplyScalar(STEP).add(joints[from]!.at);
      if (joints.some(j => j.at.distanceTo(at) < STEP * 0.5)) continue;
      joints.push({at, from});
      grew = true;
    }
    if (!grew) break;
    for (let i = left.length - 1; i >= 0; i--)
      if (joints.some(j => j.at.distanceTo(left[i]!) < KILL)) left.splice(i, 1);
  }
  return joints;
}

/** where the leaves sit: the ends of the branches, spread as far from each other as they can be */
function clumps(joints: Joint[]) {
  const ends = joints.filter((_, i) => i > 2 && !joints.some(j => j.from === i)),
    inner = joints.filter((j, i) => i > 2 && !ends.includes(j)),
    chosen: THREE.Vector3[] = [new THREE.Vector3(0, CROWN.y, 0)];
  for (const pool of [ends, inner]) {
    const left = pool.map(j => j.at);
    const apart = (p: THREE.Vector3) => Math.min(...chosen.map(c => c.distanceTo(p)));
    while (left.length && chosen.length < BLOBS) {
      left.sort((a, b) => apart(b) - apart(a));
      chosen.push(left.shift()!);
    }
  }
  return chosen;
}

function crownOf(seed: number, thin: boolean): Crown {
  const joints = skeleton(seed),
    rand = makeRandom(seed + 977);
  rand();
  /* a branch is as thick as what it carries */
  const load = joints.map(() => 1);
  for (let i = joints.length - 1; i > 0; i--) load[joints[i]!.from]! += load[i]!;
  const thick = (i: number) => 0.03 + 0.16 * Math.sqrt(load[i]! / load[0]!);
  return {
    /* from far off only the trunk shows under the leaves */
    limbs: joints.flatMap(({at, from}, i) =>
      from < 0 || (thin && i > 2) ? [] : [{from: joints[from]!.at, to: at, r0: thick(from), r1: thick(i)}],
    ),
    clumps: clumps(joints).map((at, i) => ({at, r: i ? rand(0.55, 0.75) : 0.9})),
    greens: [0x4d8a3a, 0x3c7236, 0x6a9a44, 0x356030, 0x5a8c2e],
    bark: 0x5a4a3e,
  };
}

export const grownTree = (seed: number) => treeShape(crownOf(seed, false), seed, 16, 0.34, 4);
/** the same tree for further off: fewer, bigger sprays on a bare trunk */
export const farTree = (seed: number) => treeShape(crownOf(seed, true), seed, 6, 0.56, 4);
