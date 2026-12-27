/* the season's things as the original places them, with plastic that shines, cloth and leaf that do not, and water
   that mirrors the sky */
import * as THREE from 'three/webgpu';
import {materialColor} from 'three/tsl';
import {dress as original} from '@/features/seasons/dressing.base';
import {added, painter, type Rule} from '@/features/festivals/surface';

const THINGS: Rule[] = [
  /* tarpaulin, drums and buckets */
  [0x1463d6, [0.3, 0, 0]],
  [0x1157c0, [0.3, 0, 0]],
  [0x0f4aa8, [0.34, 0, 0]],
  [0x1560c8, [0.26, 0, 0]],
  [0xd8301e, [0.3, 0, 0]],
  [0x2f8f5b, [0.3, 0, 0]],
  [0x9fc4dc, [0.04, 0.55, 0]],
  /* tender coconuts and painted wood */
  [0x6fae2a, [0.42, 0, 0]],
  [0x9dbf35, [0.42, 0, 0]],
  [0x2f7f6f, [0.45, 0, 0]],
];

export function dress(...args: Parameters<typeof original>): ReturnType<typeof original> {
  const [out, meshes] = added(args[0].scene, () => original(...args)),
    paint = painter(THINGS, [0.74, 0, 0]);
  for (const mesh of meshes) {
    const m = mesh.material as THREE.MeshStandardNodeMaterial;
    if (m.type === 'MeshToonMaterial' && m.vertexColors) paint(mesh);
    /* the puddles: the original tints this colour from the sky each frame, so the new water shares it */
    else if (m.type === 'MeshBasicMaterial' && mesh.geometry.type === 'CircleGeometry') {
      const water = new THREE.MeshStandardNodeMaterial({
        roughness: 0.14,
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
      });
      water.color = m.color;
      /* dark as standing water on a roof is: the sheen is the sky, the body is not */
      water.colorNode = materialColor.mul(0.3);
      mesh.material = water;
    }
  }
  return out;
}
