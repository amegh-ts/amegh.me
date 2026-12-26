/* a street tree grown by space colonization: points are scattered where the crown is to be, and the trunk grows
   toward whichever are near until they are used up. Low poly, its foot at y 0 */
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {makeRandom} from '@/engine/lib/random';

export const CROWN = {y: 3.2, rx: 1.3, ry: 1.05};
export const MAX_TRIANGLES = 400;
const POINTS = 70,
  STEP = 0.48,
  REACH = 1.5,
  KILL = 0.62,
  /** joints, the foot among them */ NODES = 23,
  BLOBS = 10,
  SIDES = 4;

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
        const d = joints[i].at.distanceTo(p);
        if (d < near) [best, near] = [i, d];
      }
      if (best < 0) continue;
      const sum = pull.get(best) ?? new THREE.Vector3();
      pull.set(best, sum.add(p.clone().sub(joints[best].at).normalize()));
    }
    let grew = false;
    for (const [from, way] of pull) {
      if (joints.length >= NODES) break;
      const at = way.normalize().multiplyScalar(STEP).add(joints[from].at);
      if (joints.some(j => j.at.distanceTo(at) < STEP * 0.5)) continue;
      joints.push({at, from});
      grew = true;
    }
    if (!grew) break;
    for (let i = left.length - 1; i >= 0; i--) if (joints.some(j => j.at.distanceTo(left[i]) < KILL)) left.splice(i, 1);
  }
  return joints;
}

const painted = (g: THREE.BufferGeometry, color: number) => {
  const flat = g.index ? g.toNonIndexed() : g,
    n = flat.attributes.position.count,
    a = new Float32Array(n * 3),
    c = new THREE.Color(color);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  flat.setAttribute('color', new THREE.BufferAttribute(a, 3));
  flat.deleteAttribute('uv');
  return flat;
};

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

export function grownTree(seed: number) {
  const joints = skeleton(seed),
    rand = makeRandom(seed + 977),
    parts: THREE.BufferGeometry[] = [],
    up = new THREE.Vector3(0, 1, 0);
  rand();
  /* a branch is as thick as what it carries */
  const load = joints.map(() => 1);
  for (let i = joints.length - 1; i > 0; i--) load[joints[i].from] += load[i];
  const thick = (i: number) => 0.035 + 0.15 * Math.sqrt(load[i] / load[0]);
  joints.forEach(({at, from}, i) => {
    if (from < 0) return;
    const way = at.clone().sub(joints[from].at),
      long = way.length();
    const branch = new THREE.CylinderGeometry(thick(i), thick(from), long, SIDES, 1, true)
      .translate(0, long / 2, 0)
      .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, way.normalize()))
      .translate(joints[from].at.x, joints[from].at.y, joints[from].at.z);
    parts.push(painted(branch, 0x5a4238));
  });
  const greens = [0x3f8f52, 0x347a48, 0x55a75c];
  clumps(joints).forEach((c, i) => {
    const r = i ? rand(0.52, 0.74) : 0.95,
      blob = new THREE.IcosahedronGeometry(r, 0).rotateY(rand(6.28)),
      p = blob.attributes.position,
      n = blob.attributes.normal,
      v = new THREE.Vector3();
    /* rounded light and a closed ink line, on few faces */
    for (let k = 0; k < p.count; k++) {
      v.fromBufferAttribute(p, k).normalize();
      n.setXYZ(k, v.x, v.y, v.z);
    }
    blob.translate(c.x, c.y, c.z);
    parts.push(painted(blob, greens[i % greens.length]));
  });
  return mergeGeometries(parts);
}
