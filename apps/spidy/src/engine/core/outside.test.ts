import * as THREE from 'three';
import {expect, it, beforeEach} from 'vitest';
import {outside, turnView} from './outside';
import {live} from './shared';

const paint = new THREE.MeshBasicMaterial(),
  camera = new THREE.PerspectiveCamera(40, 0.5, 0.3, 1500);
/** copies along z; the camera looks down -z from the origin */
function copies(...z: number[]) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), paint, z.length);
  z.forEach((at, i) => mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(0, 0, at)));
  mesh.frustumCulled = false;
  return mesh;
}
/** as on the frames: the first look only notes it */
const looked = (mesh: THREE.InstancedMesh, material: THREE.Material = paint) => {
  outside(mesh, material);
  return outside(mesh, material);
};
beforeEach(() => {
  live.camera = camera;
  camera.rotation.set(0, 0, 0);
  turnView();
});

it('leaves out only what has no copy in view', () => {
  expect(looked(copies(20, 40))).toBe(true);
  expect(looked(copies(20, -40))).toBe(false);
  expect(looked(copies())).toBe(true);
});

it('sees it again when the camera turns or its group moves', () => {
  const mesh = copies(20);
  expect(looked(mesh)).toBe(true);
  mesh.matrixWorld.makeTranslation(0, 0, -60);
  expect(outside(mesh, paint)).toBe(false);
  mesh.matrixWorld.identity();
  camera.rotation.y = Math.PI;
  turnView();
  expect(outside(mesh, paint)).toBe(false);
});

it('draws what has just moved, or is put in place by its paint', () => {
  const mesh = copies(20);
  expect(looked(mesh)).toBe(true);
  mesh.instanceMatrix.needsUpdate = true;
  expect(outside(mesh, paint)).toBe(false);
  const swaying = Object.assign(new THREE.MeshBasicMaterial(), {positionNode: {}});
  expect(looked(copies(20), swaying)).toBe(false);
  swaying.userData.stirs = true;
  expect(looked(copies(20), swaying)).toBe(true);
});

it('ignores copies shrunk to nothing', () => {
  const mesh = copies(-20);
  mesh.setMatrixAt(0, new THREE.Matrix4().makeScale(0, 0, 0));
  expect(looked(mesh)).toBe(true);
});

it('finds a part of a joined drawing again once it is switched on or comes into view', () => {
  const far = new THREE.BatchedMesh(4, 100, 200, paint),
    box = far.addGeometry(new THREE.BoxGeometry(1, 1, 1)),
    part = far.addInstance(box);
  far.setMatrixAt(part, new THREE.Matrix4().makeTranslation(0, 0, -40));
  far.setVisibleAt(part, false);
  expect(outside(far, paint)).toBe(true);
  far.setVisibleAt(part, true);
  expect(outside(far, paint)).toBe(false);
  camera.rotation.y = Math.PI;
  turnView();
  expect(outside(far, paint)).toBe(true);
  camera.rotation.y = 0;
  turnView();
  expect(outside(far, paint)).toBe(false);
});
