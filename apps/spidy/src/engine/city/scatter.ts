/* draws only the copies of an instanced mesh that can be in the picture, each in the level of detail its distance asks
   for. The source stays in the scene as it was, for those who read it, on a layer no camera shows. A copy behind the
   camera or beyond its sides cannot be seen, so none of this can be watched. Not a swap itself */
import * as THREE from 'three/webgpu';
import {live} from '@/engine/core/shared';

export interface Level {
  geo: THREE.BufferGeometry;
  material: THREE.Material;
  /** drawn up to this far from the camera */ to: number;
}

/** a layer that no camera of the site has on */
const HIDDEN = 30;

interface Draw {
  mesh: THREE.InstancedMesh;
  to: number;
  ids: THREE.InstancedBufferAttribute;
  next: number[];
  shown: string;
}
interface Taken {
  source: THREE.InstancedMesh;
  draws: Draw[];
  balls: Float32Array;
  version: number;
}

const taken: Taken[] = [];
const M = new THREE.Matrix4(),
  view = new THREE.Matrix4(),
  last = new THREE.Matrix4(),
  frustum = new THREE.Frustum(),
  ball = new THREE.Sphere();
let dirty = true;

/** where every copy of the source is, as a ball */
function measure(set: Taken) {
  const {source} = set,
    geo = set.draws[0]!.mesh.geometry;
  const {center, radius} = geo.boundingSphere!;
  for (let i = 0; i < source.instanceMatrix.count; i++) {
    source.getMatrixAt(i, M);
    ball.center.copy(center).applyMatrix4(M);
    set.balls.set([ball.center.x, ball.center.y, ball.center.z, radius * M.getMaxScaleOnAxis()], i * 4);
  }
  set.version = source.instanceMatrix.version;
}

function fill({source, draws, balls, version}: Taken, eye: THREE.Vector3) {
  draws.forEach(d => (d.next.length = 0));
  for (let i = 0; i < source.count; i++) {
    const r = balls[i * 4 + 3]!;
    /* a copy shrunk to nothing is one that was taken away */
    if (!r) continue;
    ball.center.fromArray(balls, i * 4);
    ball.radius = r + 1.5;
    if (!frustum.intersectsSphere(ball)) continue;
    const far = ball.center.distanceTo(eye) - r;
    draws.find(d => far < d.to)?.next.push(i);
  }
  for (const d of draws) {
    const key = `${version}:${d.next.join()}`;
    if (key === d.shown) continue;
    d.shown = key;
    d.next.forEach((i, n) => {
      source.getMatrixAt(i, M);
      d.mesh.setMatrixAt(n, M);
      d.ids.array[n] = i;
      if (source.instanceColor)
        d.mesh.instanceColor!.array.set(source.instanceColor.array.slice(i * 3, i * 3 + 3), n * 3);
    });
    d.mesh.count = d.next.length;
    d.mesh.visible = d.next.length > 0;
    d.mesh.instanceMatrix.needsUpdate = true;
    d.ids.needsUpdate = true;
    if (d.mesh.instanceColor) d.mesh.instanceColor.needsUpdate = true;
  }
}

function update() {
  const camera = live.camera;
  if (!camera) return;
  camera.updateMatrixWorld();
  view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const moved = dirty || !view.equals(last);
  last.copy(view);
  frustum.setFromProjectionMatrix(view, camera.coordinateSystem);
  dirty = false;
  for (let k = taken.length - 1; k >= 0; k--) {
    const set = taken[k]!;
    /* its group has left the city: a season that was changed */
    let top: THREE.Object3D = set.source;
    while (top.parent) top = top.parent;
    if (!(top as THREE.Scene).isScene) {
      set.draws.forEach(d => d.mesh.removeFromParent());
      taken.splice(k, 1);
      continue;
    }
    const changed = set.version !== set.source.instanceMatrix.version;
    if (changed) measure(set);
    if (moved || changed) fill(set, camera.position);
  }
}

/** takes `source` over. The levels are nearest first; beyond the last one's `to` nothing is drawn */
export function scatter(source: THREE.InstancedMesh, levels: Level[], into: THREE.Object3D) {
  const n = source.instanceMatrix.count,
    draws = levels.map(({geo, material, to}): Draw => {
      const own = new THREE.BufferGeometry();
      own.index = geo.index;
      for (const [name, a] of Object.entries(geo.attributes)) own.setAttribute(name, a);
      const ids = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
      own.setAttribute('aTree', ids);
      if (!geo.boundingSphere) geo.computeBoundingSphere();
      own.boundingSphere = geo.boundingSphere;
      const mesh = new THREE.InstancedMesh(own, material, n);
      if (source.instanceColor) mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
      mesh.frustumCulled = false;
      mesh.castShadow = source.castShadow;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      into.add(mesh);
      return {mesh, to, ids, next: [], shown: ''};
    });
  source.layers.set(HIDDEN);
  live.before.add(update);
  taken.push({source, draws, balls: new Float32Array(n * 4), version: -1});
  dirty = true;
}
