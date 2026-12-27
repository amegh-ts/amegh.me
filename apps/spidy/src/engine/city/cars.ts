/* the traffic's one plain paint is replaced by car materials, worked out from the colour and place of each part: paint
   with a clear coat's shine, dark glass, rubber, and lamps that burn after dark. Not a swap itself */
import * as THREE from 'three/webgpu';
import {attribute, float, mix, positionGeometry, step, vec3} from 'three/tsl';
import {wetten} from '@/realistic/rain';
import {air} from './walls';

function carPaint() {
  const s = air();
  const m = new THREE.MeshStandardNodeMaterial();
  const own = attribute<'vec3'>('color', 'vec3'),
    p = positionGeometry,
    /* told apart by where they are: the glass house, the wheels low at the sides, the lamp strips at the ends */
    glass = step(0.93, p.y).mul(step(p.y, 1.42)),
    wheel = step(p.y, 0.72).mul(step(0.71, p.x.abs())).mul(step(0.92, p.z.abs())).mul(step(p.z.abs(), 1.68)),
    end = step(2.02, p.z.abs()).mul(step(0.6, p.y)).mul(step(p.y, 0.76)),
    front = end.mul(step(0, p.z)),
    rear = end.mul(step(p.z, 0));
  const body = mix(own.mul(0.82), vec3(0.015, 0.02, 0.03), glass);
  m.colorNode = mix(mix(body, vec3(0.012), wheel), own, end);
  m.roughnessNode = mix(mix(float(0.28), float(0.06), glass), float(0.92), wheel);
  m.metalnessNode = mix(mix(float(0.45), float(0.7), glass), float(0), wheel.add(end).clamp(0, 1));
  m.emissiveNode = vec3(1, 0.86, 0.6)
    .mul(front.mul(7))
    .add(vec3(1, 0.04, 0.02).mul(rear.mul(4)))
    .mul(s.night.mul(0.95).add(0.05));
  return wetten(m, {porosity: 0.15});
}

export function paintCars(scene: THREE.Scene) {
  let paint: THREE.Material | null = null;
  scene.traverse(o => {
    if (o.name === 'traffic') (o as THREE.InstancedMesh).material = paint ??= carPaint();
  });
}
