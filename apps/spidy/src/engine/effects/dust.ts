/* the dust a landing kicks up: a thin, soft ring that the light of the hour falls on, gone as it spreads. On wet ground
   it is a small spray of water instead. Same moment and same length as the original */
import * as THREE from 'three/webgpu';
import {float, instancedBufferAttribute, length, smoothstep, texture, uniform, uv, vec2, vec4} from 'three/tsl';
import {rnd} from '@/engine/lib/random';
import {U} from '@/engine/sky/uniforms';
import {LIVE} from '@/realistic/world';
import {look, NOISE} from '@/engine/core/shared';

const PUFFS = 14,
  DROPS = 3,
  LASTS = 0.6;

export function makeDust(scene: THREE.Scene) {
  /* the city's one row of numbers is taken from exactly as before */
  const ring = Array.from({length: PUFFS}, (_, i) => ({a: (i / PUFFS) * 6.283 + rnd(0.3), r: rnd(0.8, 1.3)}));
  const most = PUFFS * DROPS,
    /* x, y, z and size of each */
    at = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4);
  at.setUsage(THREE.DynamicDrawUsage);
  const own = instancedBufferAttribute<'vec4'>(at, 'vec4'),
    tint = uniform(new THREE.Color()),
    amount = uniform(0),
    hard = uniform(0);
  const material = new THREE.SpriteNodeMaterial({transparent: true, depthWrite: false});
  material.positionNode = own.xyz;
  material.scaleNode = vec2(own.w, own.w.mul(float(0.7).add(hard.mul(0.6))));
  /* a ragged soft cloud; a drop has a firmer edge */
  const soft = smoothstep(0.08, 0.5, length(uv().sub(0.5))).oneMinus(),
    ragged = texture(NOISE, uv().mul(0.35).add(own.xz.mul(0.13)))
      .a.mul(1.2)
      .add(0.4);
  material.colorNode = vec4(tint, soft.mul(ragged.mul(float(1).sub(hard)).add(hard)).mul(amount));
  const sprite = new THREE.Sprite(material);
  sprite.count = PUFFS;
  sprite.frustumCulled = false;
  sprite.visible = false;
  sprite.renderOrder = 3;
  sprite.userData.noRainMap = true;
  scene.add(sprite);
  const paint = new THREE.Color(),
    earth = new THREE.Color(1.25, 1.12, 0.98);
  return {
    update(s: number, c: THREE.Vector3, hip: number) {
      const f = s / LASTS;
      sprite.visible = f < 1;
      if (f >= 1) return;
      const wet = LIVE.film.value > 0.35,
        e = 1 - (1 - f) ** 3,
        ground = c.y - hip,
        each = wet ? DROPS : 1;
      sprite.count = PUFFS * each;
      ring.forEach(({a, r}, i) => {
        for (let k = 0; k < each; k++) {
          const turn = a + k * 0.15,
            far = wet ? 0.5 + e * r * (0.7 + k * 0.45) : 0.6 + 1.3 * e * r,
            /* water is thrown up and falls back; dust only drifts up */
            up = wet ? Math.max(0, (1.7 + k * 0.6) * r * f - 2.4 * f * f) : 0.3 * e * r,
            size = wet ? (0.085 - k * 0.015) * r * (1 - f * 0.5) : 0.36 * r * (0.5 + e);
          /* stood on the ground, not sunk halfway into it */
          const y = ground + size * 0.42 + up;
          at.setXYZW(i * each + k, c.x + Math.cos(turn) * far, y, c.z + Math.sin(turn) * far, size);
        }
      });
      at.needsUpdate = true;
      /* lit by the hour: the open sky, and a share of the sun */
      const sun = look.sunPower * 0.06,
        sky = look.fill * 0.55 + 0.05 + U.uFlash.value,
        lit = look.sun;
      paint.setRGB(
        look.fillUp.r * sky + lit.r * sun,
        look.fillUp.g * sky + lit.g * sun,
        look.fillUp.b * sky + lit.b * sun,
      );
      if (wet) tint.value.copy(paint).multiplyScalar(1.5).addScalar(0.06);
      else tint.value.copy(paint).multiply(earth);
      hard.value = wet ? 1 : 0;
      amount.value = (wet ? 0.7 : 0.85) * (1 - f) ** 1.5 * Math.min(1, 0.3 + f * 6);
    },
  };
}
