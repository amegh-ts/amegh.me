/* the original lighthouse, with its beam as a soft volume of lit air: bright at the lamp, fading along its length and
   at its sides, where the original's two cones read as solid */
import * as THREE from 'three/webgpu';
import {abs, normalView, positionLocal, positionViewDirection, uniform, vec3} from 'three/tsl';
import type {Engine} from '@/engine/core/engine';
import {makeLighthouse as original} from '@/features/kozhikode/lighthouse.base';

export function makeLighthouse(engine: Engine): ReturnType<typeof original> {
  const made = original(engine),
    strength = uniform(0),
    beams: THREE.Mesh[] = [];
  engine.scene.traverse(o => {
    const geo = (o as THREE.Mesh).geometry as THREE.ConeGeometry | undefined;
    if (geo?.parameters?.height === 26 && geo.parameters.radius === 2.4) beams.push(o as unknown as THREE.Mesh);
  });
  const first = beams[0];
  if (!first) return made;
  const solid = first.material as THREE.MeshBasicMaterial;
  const soft = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const along = abs(positionLocal.x).div(26).clamp(0, 1),
    across = abs(normalView.dot(positionViewDirection));
  soft.colorNode = vec3(1, 0.9, 0.66);
  soft.opacityNode = along.oneMinus().pow(1.6).mul(across.pow(2.2)).mul(strength);
  beams.forEach(b => (b.material = soft));
  return {
    ...made,
    update(...args: Parameters<NonNullable<typeof made.update>>) {
      made.update?.(...args);
      /* the original still says how strong it burns, on its own paint */
      strength.value = solid.opacity * 1.5;
    },
  };
}
