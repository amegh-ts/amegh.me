/* the hero's own thickness as shapes carried by his bones, for what has to keep clear of him */
import * as THREE from 'three';
import {ARM, L, LEG, TRUNK, type Capsule} from '@/engine/hero/shapes';
import {capsule, type Shape} from './shapes';

/** 6 cm, in city units */
const ROOM = 0.1;

export function himShapes(bones: Record<string, THREE.Object3D>): Shape[] {
  const out: Shape[] = [];
  const add = (bone: string, c: Capsule, s = 1) =>
    out.push(
      capsule(new THREE.Vector3(c[0] * s, c[1], c[2]), new THREE.Vector3(c[3] * s, c[4], c[5]), c[6], {
        on: bones[bone],
        room: ROOM,
      }),
    );
  for (const [part, bone] of [
    ['chest', 'chest'],
    ['belly', 'spine'],
    ['hips', 'hips'],
    ['neck', 'neck'],
    ['head', 'head'],
  ] as const)
    for (const c of TRUNK[part]) add(bone, c);
  for (const [e, s] of [
    ['L', 1],
    ['R', -1],
  ] as const) {
    for (const [on, f, t, r] of ARM.along)
      add((on ? 'fore' : 'up') + e, [0, -f * (on ? L.fa : L.ua), 0, 0, -t * (on ? L.fa : L.ua), 0, r]);
    for (const c of ARM.end) add('hand' + e, c, s);
    for (const [on, f, t, r] of LEG.along)
      add((on ? 'shin' : 'th') + e, [0, -f * (on ? L.sh : L.th), 0, 0, -t * (on ? L.sh : L.th), 0, r]);
    for (const c of LEG.end) add('foot' + e, c, s);
  }
  return out;
}
