/* smoke as it is: soft, torn clouds that grow thin as they spread, lit by the light of the hour and, while they are
   young, by the fire inside them. All the clouds of one source are one drawing */
import * as THREE from 'three/webgpu';
import {
  float,
  instancedBufferAttribute,
  length,
  mix,
  smoothstep,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import {look, NOISE} from '@/engine/core/shared';
import {U} from '@/engine/sky/uniforms';

export function makeSmoke(parent: THREE.Object3D, most: number, color: THREE.ColorRepresentation) {
  const at = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4),
    how = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4);
  for (const a of [at, how]) a.setUsage(THREE.DynamicDrawUsage);
  const /* x, y, z and size */ own = instancedBufferAttribute<'vec4'>(at, 'vec4'),
    /* how thick it still is, its own number, how far it has turned, how much fire is in it */
    state = instancedBufferAttribute<'vec4'>(how, 'vec4'),
    tint = uniform(new THREE.Color());
  const material = new THREE.SpriteNodeMaterial({transparent: true, depthWrite: false});
  material.positionNode = own.xyz;
  material.scaleNode = vec2(own.w);
  material.rotationNode = state.z;
  const mid = uv().sub(0.5),
    /* two sizes of curl, no two clouds the same piece of it */
    shift = vec2(state.y.mul(0.37), state.y.mul(0.71)),
    curl = texture(NOISE, uv().mul(0.32).add(shift))
      .a.mul(0.65)
      .add(texture(NOISE, uv().mul(0.8).add(shift)).g.mul(0.35)),
    body = smoothstep(0.1, 0.5, length(mid).add(curl.sub(0.5).mul(0.22))).oneMinus(),
    /* it does not fade as a whole: it is eaten away where it is thin */
    left = smoothstep(0, 0.55, body.add(curl.sub(0.5).mul(0.9)).sub(state.x.oneMinus()));
  /* the light comes from above */
  const shade = float(0.3).add(curl.mul(0.9)).add(uv().y.mul(0.42)),
    fire = vec3(2.4, 0.85, 0.2).mul(body.mul(curl).mul(1.6));
  material.colorNode = vec4(mix(tint.mul(shade), fire, state.w), left.mul(0.92));
  const sprite = new THREE.Sprite(material);
  sprite.count = 0;
  sprite.visible = false;
  sprite.frustumCulled = false;
  sprite.renderOrder = 3;
  sprite.userData.noRainMap = true;
  sprite.raycast = () => {};
  parent.add(sprite);
  const own_ = new THREE.Color(color),
    light = new THREE.Color();
  let n = 0;
  return {
    /** begins a picture of it: nothing yet */
    begin() {
      n = 0;
    },
    /** one cloud. `thick`: 1 at its densest, 0 gone. `heat`: 1 all fire */
    put(x: number, y: number, z: number, size: number, thick: number, seed: number, turn = 0, heat = 0) {
      if (thick <= 0.01 || n >= most) return;
      at.setXYZW(n, x, y, z, size);
      how.setXYZW(n, thick, seed, turn, heat);
      n++;
    },
    /** and shows what was put */
    end() {
      /* with none it stays one cloud of no size: a count of nothing would be drawn as one */
      sprite.visible = n > 0;
      sprite.count = Math.max(1, n);
      if (!n) return;
      at.needsUpdate = how.needsUpdate = true;
      const sun = look.sunPower * 0.09,
        sky = look.fill * 0.6 + 0.06 + U.uFlash.value;
      light.setRGB(
        look.fillUp.r * sky + look.sun.r * sun,
        look.fillUp.g * sky + look.sun.g * sun,
        look.fillUp.b * sky + look.sun.b * sun,
      );
      tint.value.copy(own_).multiply(light).multiplyScalar(1.9);
    },
  };
}
