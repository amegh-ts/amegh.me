/* the coast behind the jetty at golden hour: a wooded headland, hills in the haze, a spit with palms, boats and gulls */
import * as THREE from 'three';
import type {StopScene} from '@/engine/core/types';
import {inkMat} from '@/engine/lib/materials';
import {NARROW} from '@/engine/lib/props';
import {makeRandom} from '@/engine/lib/random';
import {gulls} from './gulls';
import {houseboat} from './houseboat';
import {land, waterline, type Shape} from './land';
import {palm} from './palm';
import {surf} from './surf';

/* where they lie in the stop's own frame, -z is out to sea */
const HEADLAND: Shape & {x: number; z: number} = {x: -17, z: -86, long: 44, deep: 27, high: 7.5, seed: 4, sand: 0.24},
  HILLS: (Shape & {x: number; z: number})[] = [
    {x: 46, z: -205, long: 90, deep: 34, high: 24, seed: 9, sand: 0.04},
    {x: -95, z: -230, long: 80, deep: 34, high: 30, seed: 13, sand: 0.04},
  ],
  SPIT: Shape & {x: number; z: number} = {
    x: NARROW ? -7.4 : -13.5,
    z: NARROW ? -17 : -14,
    long: 6.4,
    deep: 4.2,
    high: 0.5,
    seed: 21,
    sand: 0.5,
  };

export function coast(group: THREE.Group, height: number): StopScene {
  const sea = -height,
    rnd = makeRandom(57),
    ground = new THREE.MeshLambertMaterial({vertexColors: true}),
    leaves = new THREE.MeshLambertMaterial({vertexColors: true, side: THREE.DoubleSide}),
    turn = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    at = new THREE.Vector3(),
    size = new THREE.Vector3();
  const shore = (s: Shape & {x: number; z: number}, fine: number, wide: number) => {
    const o = new THREE.Group(),
      {geo, height: h} = land(s, fine);
    o.position.set(s.x, sea, s.z);
    group.add(o);
    o.add(new THREE.Mesh(geo, ground));
    if (wide) surf(o, waterline(h, s.long * 1.4), wide, 0.22);
    return {o, h};
  };

  /* headland: palms along the beach, round crowns on the slope */
  const {o: head, h} = shore(HEADLAND, NARROW ? 90 : 150, 9),
    beach: THREE.Matrix4[] = [],
    wood: THREE.Matrix4[] = [];
  for (let i = 0; i < 5000 && (beach.length < (NARROW ? 60 : 110) || wood.length < (NARROW ? 260 : 520)); i++) {
    const x = rnd(-60, 60),
      z = rnd(-20, 38),
      y = h(x, z);
    if (y < 0.7) continue;
    turn.setFromAxisAngle(up, rnd(6.28));
    const low = y < 2.6,
      k = low ? rnd(0.8, 1.25) : rnd(0.8, 1.7);
    /* the lighthouse has its clearing */
    if (Math.hypot(x + 4.3, z + 2.6) < 5) continue;
    if (low && rnd() < 0.5 && beach.length < (NARROW ? 60 : 110))
      beach.push(new THREE.Matrix4().compose(at.set(x, y - 0.1, z), turn, size.setScalar(k)));
    else if (y > 1.7 && wood.length < (NARROW ? 260 : 520))
      wood.push(new THREE.Matrix4().compose(at.set(x, y + 0.5 * k, z), turn, size.set(k * 1.25, k, k * 1.25)));
  }
  const forest = (geo: THREE.BufferGeometry, mat: THREE.Material, list: THREE.Matrix4[]) => {
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((x, i) => m.setMatrixAt(i, x));
    m.frustumCulled = false;
    head.add(m);
    return m;
  };
  forest(palm(6, 1.3, false, 3), leaves, beach);
  const crown = new THREE.IcosahedronGeometry(1.15, 1),
    bumps = crown.attributes.position;
  for (let i = 0; i < bumps.count; i++) {
    at.fromBufferAttribute(bumps, i);
    at.multiplyScalar(0.86 + 0.28 * Math.abs(Math.sin(at.x * 5.1 + at.y * 3.7 + at.z * 4.3)));
    bumps.setXYZ(i, at.x, at.y * 0.85, at.z);
  }
  crown.computeVertexNormals();
  const trees = forest(crown, new THREE.MeshLambertMaterial(), wood),
    shades = [0x2f5f30, 0x3f7434, 0x567f36, 0x2a5438].map(c => new THREE.Color(c));
  wood.forEach((_, i) => trees.setColorAt(i, shades[i % 4]));

  /* two ridges far out, only shapes in the haze */
  for (const s of HILLS) shore(s, 60, 0);

  /* a spit of sand close by; its palms lean into the picture */
  const {o: spit, h: sand} = shore(SPIT, 44, 3.4);
  for (const [x, z, high, lean, spin, seed] of [
    [1.6, 0.4, 6.6, 2.5, -0.15, 5],
    [-0.6, -0.9, 7.8, 1.5, 0.5, 6],
    [2.7, -1.1, 4.7, 1.9, 0.9, 7],
  ]) {
    const geo = palm(high, lean, true, seed),
      m = new THREE.Mesh(geo, leaves);
    m.position.set(x, sand(x, z) - 0.15, z);
    m.rotation.y = spin;
    m.add(new THREE.Mesh(geo, inkMat(0.35)));
    spit.add(m);
    m.userData.sway = seed;
  }
  const near = spit.children.filter(c => c.userData.sway);

  const boat = houseboat(group);
  boat.scale.setScalar(1.15);
  const fly = gulls(group, NARROW ? 5 : 9);
  return {
    update({time, calm}) {
      const t = calm ? 0 : time;
      boat.position.set(13 + 5 * Math.sin(t * 0.045), sea + 0.35 + 0.05 * Math.sin(t * 0.9), -45);
      boat.rotation.set(0.012 * Math.sin(t * 0.8), 2.95 + 0.06 * Math.sin(t * 0.1), 0.008 * Math.sin(t));
      near.forEach(p => (p.rotation.z = 0.014 * Math.sin(t * 0.8 + p.userData.sway)));
      fly(t);
    },
  };
}
