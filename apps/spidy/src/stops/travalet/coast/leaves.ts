/* not a swap: the coast's own paints and tree crowns */
import * as THREE from 'three/webgpu';
import {
  cameraPosition,
  diffuseColor,
  dot,
  max,
  normalize,
  positionGeometry,
  positionLocal,
  positionWorld,
  sin,
  uniform,
  vec3,
} from 'three/tsl';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {foliage} from '@/engine/lib/materials';
import {makeRandom} from '@/engine/lib/random';
import {live, look} from '@/engine/core/shared';
import {SKY, worn} from '@/engine/villains/kit';

const sunDir = uniform(new THREE.Vector3(0, 1, 0)),
  through = uniform(new THREE.Color());
live.before.add(() => {
  sunDir.value.copy(look.sunDir);
  through.value.copy(look.sun).multiplyScalar(look.sunPower * 0.13);
});

/** sand, soil and rock, coloured by the points */
export function ground() {
  const m = worn(0xffffff, {
    vertexColors: true,
    grain: [0.55, 0.55, 0.55],
    bump: 1.1,
    vary: 0.45,
    roughness: 0.95,
    porous: 0.8,
  });
  /* not a street tree: no swaying */
  m.type = 'MeshStandardNodeMaterial';
  return foliage(m);
}

/** leaves: light comes through them, and they stir */
export function leafage(instanced = false) {
  const m = new THREE.MeshStandardNodeMaterial({
    roughness: 0.62,
    side: THREE.DoubleSide,
    vertexColors: !instanced,
  });
  const t = SKY.time,
    stir = sin(t.mul(2.3).add(dot(positionGeometry, vec3(1.7, 0.9, 2.3)))).mul(0.045);
  m.positionNode = positionLocal.add(vec3(stir.mul(0.6), stir, stir.mul(0.4)));
  /* they stir by a finger's breadth: where a copy stands says whether it is in view (outside.ts) */
  m.userData.stirs = true;
  const toward = normalize(positionWorld.sub(cameraPosition)),
    back = max(dot(toward, sunDir), 0).pow(3).mul(0.9).add(0.07),
    own = diffuseColor.rgb;
  m.emissiveNode = own
    .mul(vec3(through as unknown as THREE.Node<'vec3'>))
    .mul(back)
    .mul(vec3(0.9, 1.1, 0.35));
  return foliage(m);
}

/** a tree's crown: a dark heart and clumps of leaves about it */
export function crown(leaves: number, seed: number) {
  const rnd = makeRandom(seed),
    pos: number[] = [],
    nor: number[] = [],
    at = new THREE.Vector3(),
    a = new THREE.Vector3(),
    b = new THREE.Vector3();
  for (let i = 0; i < leaves; i++) {
    const y = 1 - (2 * (i + 0.5)) / leaves,
      r = Math.sqrt(1 - y * y),
      turn = i * 2.4;
    at.set(Math.cos(turn) * r, y * 0.85, Math.sin(turn) * r).multiplyScalar(rnd(0.85, 1.28));
    a.set(rnd(-1, 1), rnd(-0.5, 0.5), rnd(-1, 1)).normalize().multiplyScalar(rnd(0.36, 0.6));
    b.crossVectors(a, at).normalize().multiplyScalar(rnd(0.14, 0.24));
    const p = [
        at.clone().add(a),
        at.clone().add(b),
        at
          .clone()
          .sub(a)
          .setY(at.y - a.y - 0.12),
        at.clone().sub(b),
      ],
      n = at
        .clone()
        .setY(at.y + 0.5)
        .normalize();
    for (const k of [0, 1, 2, 0, 2, 3]) {
      pos.push(p[k]!.x, p[k]!.y, p[k]!.z);
      nor.push(n.x, n.y, n.z);
    }
  }
  const cards = new THREE.BufferGeometry();
  cards.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  cards.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const heart = new THREE.IcosahedronGeometry(0.78, 0).scale(1, 0.85, 1);
  heart.deleteAttribute('uv');
  return mergeGeometries([cards, heart]);
}
