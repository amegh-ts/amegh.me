/* many copies in one drawing are never left out by the engine: it is told not to test them, as the copies are spread
   over the whole city. Here each copy is tested, and a drawing with none in view is not asked for at all. What a shader
   puts in its place, or what moves by itself, cannot be told from here and is always drawn */
import * as THREE from 'three';
import {live} from '@/engine/core/shared';

/** units of room round a copy, for what its paint adds to it */
const ROOM = 1.5;

interface Copies {
  geometry: THREE.BufferGeometry;
  version: number;
  count: number;
  /** x, y, z and radius of each in the mesh's own space, once they have stood still for a picture */
  balls: Float32Array | null;
}
const known = new WeakMap<THREE.Object3D, Copies>(),
  view = new THREE.Matrix4(),
  place = new THREE.Matrix4(),
  frustum = new THREE.Frustum(),
  ball = new THREE.Sphere();

/** before each picture: where the camera looks now */
export function turnView() {
  const {camera} = live;
  if (!camera) return;
  camera.updateMatrixWorld();
  frustum.setFromProjectionMatrix(
    view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    camera.coordinateSystem,
  );
}

function measure(mesh: THREE.InstancedMesh) {
  const {geometry, count} = mesh,
    balls = new Float32Array(count * 4);
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  for (let i = 0; i < count; i++) {
    mesh.getMatrixAt(i, place);
    ball.copy(geometry.boundingSphere!).applyMatrix4(place);
    /* one shrunk to nothing was taken away */
    balls.set([...ball.center.toArray(), ball.radius], i * 4);
  }
  return balls;
}

/** the same for a joined drawing. The engine counts what is in view only while it draws it: its count is that of the
    last time, and one that was left out once for having none would never be looked at again */
function noneOf(batch: THREE.BatchedMesh) {
  const parts = (batch as unknown as {_instanceInfo: {active: boolean; visible: boolean; geometryIndex: number}[]})
    ._instanceInfo;
  for (let i = 0; i < parts.length; i++) {
    const {active, visible, geometryIndex} = parts[i]!;
    if (!active || !visible) continue;
    batch.getBoundingSphereAt(geometryIndex, ball);
    batch.getMatrixAt(i, place);
    if (frustum.intersectsSphere(ball.applyMatrix4(place).applyMatrix4(batch.matrixWorld))) return false;
  }
  return true;
}

/** nothing of it can be in the picture */
export function outside(object: THREE.Object3D, material: THREE.Material) {
  if ((object as THREE.BatchedMesh).isBatchedMesh) return noneOf(object as THREE.BatchedMesh);
  const mesh = object as THREE.InstancedMesh,
    placed = material as {positionNode?: unknown; vertexNode?: unknown};
  if (!mesh.isInstancedMesh || placed.vertexNode || mesh.morphTexture) return false;
  /* `stirs`: its paint moves it by less than ROOM */
  if (placed.positionNode && !material.userData.stirs) return false;
  const {geometry, count} = mesh,
    {version} = mesh.instanceMatrix;
  if (!count) return true;
  const had = known.get(mesh);
  if (!had || had.version !== version || had.count !== count || had.geometry !== geometry) {
    known.set(mesh, {geometry, version, count, balls: null});
    return false;
  }
  const balls = (had.balls ??= measure(mesh)),
    {matrixWorld} = mesh,
    scale = matrixWorld.getMaxScaleOnAxis();
  for (let i = 0; i < balls.length; i += 4) {
    if (!balls[i + 3]) continue;
    ball.center.fromArray(balls, i).applyMatrix4(matrixWorld);
    ball.radius = balls[i + 3]! * scale + ROOM;
    if (frustum.intersectsSphere(ball)) return false;
  }
  return true;
}
