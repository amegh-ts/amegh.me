import * as THREE from 'three';
import type {CityExtra, Engine} from '@/engine/core/engine';
import {inkMat, toon} from '@/engine/lib/materials';
import {makeRandom} from '@/engine/lib/random';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const paint = (g: THREE.BufferGeometry, color: number) => {
  const flat = g.index ? g.toNonIndexed() : g,
    c = new THREE.Color(color),
    n = flat.attributes.position.count;
  flat.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(Array.from({length: n}, () => [c.r, c.g, c.b]).flat(), 3),
  );
  flat.deleteAttribute('uv');
  return flat;
};
const block = (w: number, h: number, d: number, x: number, y: number, z: number, c: number) =>
  paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);

/** black body, yellow roof, one wheel in front; nose along +z */
const auto = () =>
  mergeGeometries([
    block(1.3, 0.62, 2.1, 0, 0.62, -0.2, 0x1a1720),
    block(0.8, 0.7, 0.6, 0, 0.62, 1.0, 0x1a1720),
    block(1.24, 0.75, 0.1, 0, 1.3, -1.15, 0x1a1720),
    block(1.34, 0.16, 2.2, 0, 1.75, -0.15, 0xffc61a),
    block(1.1, 0.62, 0.06, 0, 1.32, 0.86, 0xa8d4e6),
    block(1.32, 0.12, 2.12, 0, 0.98, -0.2, 0xffc61a),
    block(0.22, 0.18, 0.06, 0, 0.8, 1.32, 0xfff3c4),
    ...[
      [-0.6, -0.8],
      [0.6, -0.8],
      [0, 1.05],
    ].map(([x, z]) =>
      paint(new THREE.CylinderGeometry(0.28, 0.28, 0.16, 10).rotateZ(Math.PI / 2).translate(x, 0.28, z), 0x0f0d14),
    ),
  ]);

/** they keep to the kerb, a little faster than is good for anybody */
export function makeAutos({scene, trip, mobile}: Engine): CityExtra {
  const rnd = makeRandom(77),
    count = mobile ? 14 : 30,
    /* evenly spread and equally fast on each side, so none drives through another */
    list = Array.from({length: count}, (_, i) => ({
      s: i % 2 ? 1 : -1,
      z: -900 + (i * 1000) / count + rnd(0, 20),
      v: i % 2 ? 9 : 8,
      beat: rnd(6),
    })),
    shape = auto(),
    body = new THREE.InstancedMesh(shape, toon(0xffffff, {vertexColors: true}), list.length),
    edge = new THREE.InstancedMesh(shape, inkMat(0.9), list.length);
  edge.instanceMatrix = body.instanceMatrix;
  body.frustumCulled = edge.frustumCulled = false;
  scene.add(body, edge);
  const at = new THREE.Vector3(),
    turn = new THREE.Quaternion(),
    one = new THREE.Vector3(1.15, 1.15, 1.15),
    place = new THREE.Matrix4(),
    up = new THREE.Vector3(0, 1, 0);
  return {
    update() {
      const {time} = trip;
      list.forEach((a, i) => {
        /* 1000 units of street, driven in a loop */
        const run = (((a.z + 900 - a.s * a.v * time) % 1000) + 1000) % 1000;
        at.set(a.s * 4.9 + 0.35 * Math.sin(time * 0.7 + a.beat), 0.5 + 0.025 * Math.sin(time * 19 + a.beat), run - 900);
        turn.setFromAxisAngle(up, a.s > 0 ? Math.PI : 0);
        body.setMatrixAt(i, place.compose(at, turn, one));
      });
      body.instanceMatrix.needsUpdate = true;
    },
  };
}
