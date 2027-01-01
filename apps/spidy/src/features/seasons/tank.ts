/* the original's sheets on the tank; the standing water mirrors the sky instead of being painted flat */
import * as THREE from 'three/webgpu';
import {materialColor, texture, vec4} from 'three/tsl';
import {tank as original} from '@/features/seasons/tank.base';

export function tank(...args: Parameters<typeof original>): ReturnType<typeof original> {
  const out = original(...args);
  for (const o of out.group.children as THREE.Mesh[]) {
    const m = o.material as THREE.MeshBasicMaterial;
    if (m.type !== 'MeshBasicMaterial') continue;
    const water = new THREE.MeshStandardNodeMaterial({
      map: m.map,
      transparent: true,
      depthWrite: false,
      opacity: m.opacity,
      roughness: 0.08,
    });
    /* shared, so the original's update keeps tinting it */
    water.color = m.color;
    water.colorNode = materialColor.mul(texture(m.map!)).mul(vec4(0.4, 0.4, 0.4, 1));
    o.material = water;
  }
  return out;
}
