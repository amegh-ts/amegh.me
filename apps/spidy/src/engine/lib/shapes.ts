/* as the original, without ink meshes: an empty object stands where each would be, for code that reaches for it */
import * as THREE from 'three';
import {mesh} from '@/engine/lib/shapes.base';

export {loft, mesh, shaded, smooth, tube} from '@/engine/lib/shapes.base';

export function ink(m: THREE.Mesh, _width = 1) {
  const o = new THREE.Object3D();
  o.name = 'ink';
  m.add(o);
  return m;
}
export const im = (
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  parent: THREE.Object3D,
  _w = 1,
) => ink(mesh(geo, mat, x, y, z, parent));
