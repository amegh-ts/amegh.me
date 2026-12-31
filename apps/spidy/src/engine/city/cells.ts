/* which bays of the built fronts are drawn this frame: those in the picture, turned this way and near, the nearest with
   their sills and bars and the rest plain. Beyond them the box's own painted windows stand in the same places. Not a swap
   itself */
import * as THREE from 'three/webgpu';
import {CINE, DEEP} from '@/engine/core/grade';
import {live} from '@/engine/core/shared';
import {FLOOR} from './walls';

export interface Cells {
  /** twelve numbers a bay: iAt, iFace, iCell */ data: number[];
  /** the box each bay is on */ building: number[];
}

const EACH = 12;
/** how far bays are drawn, and how far in full, by level: desktop, then phone */
const REACH = {full: CINE ? [210, 80] : [150, 40], medium: [50, 16]},
  PHONE = {full: CINE ? [90, 40] : [60, 24], medium: [0, 0]};
/** a box whose bays are left out, because something else stands there: see `look/kit.ts` */
export const dropped = {box: -1};
/** buildings a phone draws in full */
const NEAREST = DEEP ? 6 : 3;

export function cellCull(
  cells: Cells,
  full: THREE.InstancedBufferGeometry,
  plain: THREE.InstancedBufferGeometry,
  paint: THREE.Material,
  into: THREE.Object3D,
  phone: boolean,
) {
  const data = new Float32Array(cells.data),
    count = data.length / EACH,
    middle = new Float32Array(count * 3),
    far = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const [x, y, z, , nx, nz, width] = data.subarray(i * EACH, i * EACH + 7) as unknown as number[];
    middle.set([x! + (nz! * width!) / 2, y! + FLOOR / 2, z! - (nx! * width!) / 2], i * 3);
  }
  const drawn = [full, plain].map(shape => {
    const store = new THREE.InstancedInterleavedBuffer(new Float32Array(data.length), EACH);
    ['iAt', 'iFace', 'iCell'].forEach((name, k) =>
      shape.setAttribute(name, new THREE.InterleavedBufferAttribute(store, 4, k * 4)),
    );
    shape.instanceCount = 0;
    const mesh = new THREE.Mesh(shape, paint);
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.frustumCulled = false;
    into.add(mesh);
    return {mesh, shape, store, list: [] as number[], shown: ''};
  });
  const view = new THREE.Matrix4(),
    last = new THREE.Matrix4(),
    frustum = new THREE.Frustum(),
    ball = new THREE.Sphere(),
    near = new Map<number, number>();
  let tier = '';
  return (camera: THREE.PerspectiveCamera) => {
    camera.updateMatrixWorld();
    view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const now = `${live.tier} ${dropped.box}`;
    if (view.equals(last) && tier === now) return;
    last.copy(view);
    tier = now;
    frustum.setFromProjectionMatrix(view, camera.coordinateSystem);
    const level = live.tier === 'full' ? 'full' : live.tier === 'medium' ? 'medium' : null,
      [reach, whole] = level ? (phone ? PHONE : REACH)[level] : [0, 0],
      eye = camera.position;
    /* a level that has none need not look through them all */
    if (!reach) {
      for (const d of drawn) d.mesh.visible = false;
      return;
    }
    near.clear();
    const inView: number[] = [];
    for (let i = 0; i < count; i++) {
      if (cells.building[i] === dropped.box) continue;
      ball.center.fromArray(middle, i * 3);
      const d = ball.center.distanceTo(eye);
      if (d > reach) continue;
      ball.radius = 3;
      if (!frustum.intersectsSphere(ball)) continue;
      /* a wall turned away shows nothing */
      const nx = data[i * EACH + 4]!,
        nz = data[i * EACH + 5]!;
      if (nx * (eye.x - ball.center.x) + nz * (eye.z - ball.center.z) < -0.4) continue;
      far[i] = d;
      inView.push(i);
      const b = cells.building[i]!;
      near.set(b, Math.min(d, near.get(b) ?? Infinity));
    }
    const close = phone
      ? new Set(
          [...near]
            .sort((a, b) => a[1] - b[1])
            .slice(0, NEAREST)
            .map(([b]) => b),
        )
      : null;
    drawn.forEach(d => (d.list.length = 0));
    for (const i of inView) drawn[far[i]! < whole && (!close || close.has(cells.building[i]!)) ? 0 : 1]!.list.push(i);
    for (const d of drawn) {
      let sum = 0;
      for (const i of d.list) sum = (Math.imul(sum, 31) + i) | 0;
      const key = `${d.list.length}:${sum}`;
      d.mesh.visible = d.list.length > 0;
      if (key === d.shown) continue;
      d.shown = key;
      const to = d.store.array as Float32Array;
      d.list.forEach((i, n) => to.set(data.subarray(i * EACH, (i + 1) * EACH), n * EACH));
      d.shape.instanceCount = d.list.length;
      d.store.clearUpdateRanges();
      d.store.addUpdateRange(0, d.list.length * EACH);
      d.store.needsUpdate = true;
    }
  };
}
