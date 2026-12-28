/* the light under each street lamp, seen when the night air is wet: one open cone a lamp, all in one drawing call */
import * as THREE from 'three/webgpu';
import {
  abs,
  cameraPosition,
  float,
  floor,
  fract,
  mix,
  normalView,
  positionLocal,
  positionViewDirection,
  positionWorld,
  sin,
  smoothstep,
  step,
  uniform,
  uv,
  vec3,
} from 'three/tsl';
import {coneStrength, conePosts} from '@/engine/sky/cones.base';
import {FINE} from '@/engine/lib/merge';
import {U} from '@/engine/sky/uniforms';

export {conePosts, coneStrength};

const TALL = 6.08,
  TOP = 0.22,
  BASE = 2.2;

export function makeCones(
  scene: THREE.Scene,
  posts: readonly {x: number; y: number; z: number}[],
  mobile: boolean,
  still: boolean,
) {
  const at = conePosts(posts, mobile),
    geometry = new THREE.CylinderGeometry(TOP, BASE, TALL, mobile ? 12 : 16, 1, true).translate(0, -TALL / 2, 0);
  const strength = uniform(0),
    rain = uniform(0),
    time = uniform(0);
  const down = positionLocal.y.negate().div(TALL).clamp(0, 1),
    side = smoothstep(0.05, 0.75, abs(normalView.dot(positionViewDirection))),
    col = floor(uv().x.mul(28)),
    s = fract(sin(col.mul(127.1)).mul(43758.5)),
    k = fract(
      down
        .mul(1.8)
        .sub(time.mul(still ? 0 : 1).mul(s.mul(0.4).add(0.8)))
        .add(s.mul(7)),
    ),
    streak = step(0.55, s)
      .mul(smoothstep(0, 0.2, k))
      .mul(float(1).sub(smoothstep(0.25, 0.6, k)));
  /* a cone close to the eye is looked through, not at: it thins away */
  const near = smoothstep(5, 45, positionWorld.sub(cameraPosition).length()).mul(0.7).add(0.3);
  const material = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  material.colorNode = vec3(1, 0.43, 0.09);
  material.opacityNode = strength
    .mul(side.mul(side))
    .mul(
      float(1)
        .sub(smoothstep(0, 0.95, down))
        .pow(1.5),
    )
    .mul(near)
    .mul(mix(float(1), streak.mul(1.4).add(0.85), rain))
    .mul(0.17);
  const cones = new THREE.InstancedMesh(geometry, material, at.length),
    matrix = new THREE.Matrix4();
  at.forEach((p, i) => cones.setMatrixAt(i, matrix.makeTranslation(p.x, p.y, p.z)));
  cones.name = 'lamp-cones';
  cones.frustumCulled = false;
  cones.renderOrder = 2;
  cones.userData.noRainMap = true;
  cones.layers.set(FINE);
  scene.add(cones);
  return (night: number) => {
    strength.value = coneStrength(night, U.uRain.value, U.uSoak.value, U.uMist.value);
    rain.value = Math.min(1, U.uRain.value * 2);
    time.value = U.uTime.value;
    cones.visible = strength.value > 0.01;
  };
}
