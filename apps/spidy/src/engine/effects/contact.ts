/* soft contact shade under trees, lamps and cars, all patches in one drawing call */
import * as THREE from 'three/webgpu';
import {float, length, positionGeometry, smoothstep, uniform, vec3} from 'three/tsl';
import {GY} from '@/engine/city/layout';
import type {Patch} from '@/engine/effects/contact.base';
import {U} from '@/engine/sky/uniforms';
import {live} from '@/engine/core/shared';

export {BUILT, footing, GROUNDING, strips, type Patch} from '@/engine/effects/contact.base';

export function makeContact(scene: THREE.Scene, fixed: Patch[], moving: Patch[]) {
  const strength = uniform(1);
  live.before.add(() => {
    strength.value = 1 - 0.5 * Math.max(U.uDarkness.value, U.uCover.value * 0.7);
  });
  const material = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  material.colorNode = vec3(0.005, 0.004, 0.012);
  material.opacityNode = smoothstep(0.3, 1, length(positionGeometry.xz.mul(2)))
    .oneMinus()
    .mul(float(0.55))
    .mul(strength);
  const mesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    material,
    fixed.length + moving.length,
  );
  const M = new THREE.Matrix4();
  const put = (i: number, [x, z, wide, long]: Patch) =>
    mesh.setMatrixAt(i, M.makeScale(wide, 1, long).setPosition(x, GY + 0.02, z));
  [...fixed, ...moving].forEach((p, i) => put(i, p));
  mesh.name = 'contact';
  mesh.frustumCulled = false;
  mesh.userData.noRainMap = true;
  scene.add(mesh);
  return {
    mesh,
    move: (i: number, patch: Patch) => put(fixed.length + i, patch),
    moved() {
      const range = mesh.instanceMatrix;
      range.clearUpdateRanges();
      range.addUpdateRange(fixed.length * 16, moving.length * 16);
      range.needsUpdate = true;
    },
  };
}
