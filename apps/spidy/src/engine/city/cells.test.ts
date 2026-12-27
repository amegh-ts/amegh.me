import * as THREE from 'three/webgpu';
import {describe, expect, it} from 'vitest';
import {cellCull} from './cells';

describe('bay culling', () => {
  it('marks a change for upload, and nothing while the view holds', () => {
    const full = new THREE.InstancedBufferGeometry(),
      plain = new THREE.InstancedBufferGeometry(),
      /* one bay, facing +z, at the origin */
      cull = cellCull(
        {data: [0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0], building: [0]},
        full,
        plain,
        new THREE.MeshBasicMaterial(),
        new THREE.Group(),
        false,
      ),
      camera = new THREE.PerspectiveCamera(40, 1, 0.3, 1500);
    camera.position.set(0, 2, 10);
    cull(camera);
    const store = (full.getAttribute('iAt') as THREE.InterleavedBufferAttribute).data;
    expect(store.usage).toBe(THREE.StaticDrawUsage);
    expect([full.instanceCount, store.version]).toEqual([1, 1]);
    expect(store.updateRanges).toEqual([{start: 0, count: 12}]);
    cull(camera);
    camera.position.x = 0.1;
    cull(camera);
    expect(store.version).toBe(1);
  });
});
