import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {describe, expect, it, vi} from 'vitest';
import * as THREE from 'three';
import type {Kit} from '@/engine/hero/suit';
import {dress} from '@/engine/hero/suit.base';
import {V} from '@/engine/lib/math';
import {TROUSERS} from './drape';
import {POSES} from './poses';
import {ARM, L, LEG, TRUNK, type Capsule, type Stretch} from './shapes';
import {makeRunner} from './skeleton';

vi.mock('@/engine/hero/suit', () => ({dress: () => ({mood: null})}));

/* the real model, weighted exactly as the site dresses him */
const bin = readFileSync(fileURLToPath(new URL('../../assets/hero.bin', import.meta.url))),
  size = bin.readUInt32LE(0),
  data = bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length) as ArrayBuffer;
const kit = {
  ...JSON.parse(bin.toString('utf8', 4, 4 + size)),
  data,
  base: 4 + size,
  skin: new THREE.Texture(),
  cloth: new THREE.Texture(),
  mask: new THREE.Texture(),
} as Kit;

/* the trousers are solid to a hand; the sash and knot hang free: a hand may go through them, as through his hair */
const {kind, n: many} = kit.parts.cloth!,
  kinds = new Uint8Array(data, kit.base + kind!, many);

type Vertex = {at: THREE.Vector3; part: string; free: boolean; bone: string; skin: [string, number][]};
function vertices() {
  const bones = Object.fromEntries(kit.names.map(n => [n, new THREE.Bone()])),
    root = new THREE.Group(),
    out: Vertex[] = [];
  dress(kit, bones, root);
  /* every part is drawn twice, the second time as its outline */
  const parts = Object.keys(kit.parts);
  for (const [n, mesh] of (root.children.filter((_, i) => i % 2 === 0) as THREE.Mesh[]).entries()) {
    const {position, skinIndex, skinWeight} = mesh.geometry.attributes;
    for (let i = 0; i < position!.count; i++) {
      const skin = [0, 1, 2, 3]
        .map(j => [kit.names[skinIndex!.getComponent(i, j)]!, skinWeight!.getComponent(i, j)] as [string, number])
        .filter(s => s[1] > 0);
      const bone = skin.reduce((a, b) => (b[1] > a[1] ? b : a))[0];
      const part = parts[n]!,
        free = part === 'hair' || (part === 'cloth' && kinds[i] !== TROUSERS);
      out.push({at: V().fromBufferAttribute(position as THREE.BufferAttribute, i), part, free, bone, skin});
    }
  }
  return out;
}
const mesh = vertices(),
  rest = (n: string) => V(...kit.rest[n]!);
/** points of the dhoti, and how far it gives when a hand is laid on it */
const soft = new Set<THREE.Vector3>(),
  GIVE = 0.045;
const seen = (v: Vertex, from: THREE.Vector3) => {
  const p = v.at.clone().sub(from);
  if (v.part === 'cloth') soft.add(p);
  return p;
};
/** the vertices a bone moves most, seen from the joint `from` */
const of = (bones: string[], from: string) =>
  mesh.filter(v => !v.free && bones.includes(v.bone)).map(v => seen(v, rest(from)));

type Solid = {a: THREE.Vector3; b: THREE.Vector3; r: number};
const solid = (c: Capsule, at = V()): Solid => ({
  a: V(c[0], c[1], c[2]).add(at),
  b: V(c[3], c[4], c[5]).add(at),
  r: c[6],
});
const along = (list: Stretch[], on: number, length: number) =>
  list.filter(s => s[0] === on).map(s => ({a: V(0, -s[1] * length, 0), b: V(0, -s[2] * length, 0), r: s[3]}));
const line = new THREE.Line3(),
  near = V();
const outside = (p: THREE.Vector3, set: Solid[]) =>
  Math.min(...set.map(c => line.set(c.a, c.b).closestPointToPoint(p, true, near).distanceTo(p) - c.r));
/** share of the points inside the capsules or no further out than `by` */
const covered = (points: THREE.Vector3[], set: Solid[], by: number) =>
  points.filter(p => outside(p, set) <= (soft.has(p) ? GIVE : by)).length / points.length;
/** share of the capsules' outer surface that has mesh close by */
function filled(points: THREE.Vector3[], set: Solid[], by: number) {
  let all = 0,
    close = 0;
  const p = V(),
    d = V();
  set.forEach(c => {
    for (let i = 0; i < 300; i++) {
      const y = 1 - (2 * (i + 0.5)) / 300,
        a = i * 2.39996;
      d.set(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y));
      p.lerpVectors(c.a, c.b, (i % 7) / 6).addScaledVector(d, c.r);
      if (outside(p, set) < -0.002) continue;
      all++;
      if (points.some(v => v.distanceToSquared(p) < by * by)) close++;
    }
  });
  return close / all;
}

/* the hand as it mostly is, fingers loosely curled: skin it on a standing rig, then look from the hand */
function curled() {
  const rig = makeRunner(kit),
    off = {w: 0, dir: V(0, 1, 0)};
  rig.pose(POSES.stand, 0, {x: 0, y: 0}, {L: off, R: off}, 0, 0);
  rig.root.updateMatrixWorld(true);
  const back = rig.bones.handL!.matrixWorld.clone().invert(),
    part = /^(hand|t[123]|f[0-3][012])L$/;
  return mesh
    .filter(v => part.test(v.bone))
    .map(v => {
      const out = V();
      for (const [n, w] of v.skin)
        out.addScaledVector(v.at.clone().sub(rest(n)).applyMatrix4(rig.bones[n]!.matrixWorld), w);
      return out.applyMatrix4(back);
    });
}

const trunkAt = {chest: 'chest', belly: 'spine', hips: 'hips', neck: 'neck', head: 'head'} as const;
const trunk = Object.entries(TRUNK).flatMap(([k, list]) =>
  list.map(c => solid(c, rest(trunkAt[k as keyof typeof trunkAt]))),
);
const whole = mesh.map(v => v.at);

describe('the measured shapes', () => {
  it.each([
    ['chest', ['chest']],
    ['belly', ['spine']],
    ['hips', ['hips', 'buttL', 'buttR']],
    ['neck', ['neck']],
    ['head', ['head']],
  ])('cover the %s', (_, bones) => {
    expect(
      covered(
        mesh.filter(v => !v.free && bones.includes(v.bone)).map(v => seen(v, V())),
        trunk,
        0.012,
      ),
    ).toBeGreaterThan(0.9);
  });
  it.each([
    /* the shoulder end belongs to the trunk */
    ['upper arm', of(['upL', 'upSL'], 'upL').filter(p => p.y < -0.45 * L.ua), along(ARM.along, 0, L.ua)],
    ['forearm', of(['foreL', 'twL'], 'foreL'), along(ARM.along, 1, L.fa)],
    ['hand', curled(), ARM.end.map(c => solid(c))],
    ['thigh', of(['thL'], 'thL'), along(LEG.along, 0, L.th)],
    ['shin', of(['shinL'], 'shinL'), along(LEG.along, 1, L.sh)],
    ['foot', of(['footL'], 'footL'), LEG.end.map(c => solid(c))],
  ])('cover the %s', (_, points, set) => {
    expect(points.length).toBeGreaterThan(100);
    expect(covered(points, set, 0.012)).toBeGreaterThan(0.9);
  });
  it('are not much fatter than he is', () => {
    expect(filled(whole, trunk, 0.035)).toBeGreaterThan(0.85);
  });
});
