/* what drifts around the camera: dust in a low sun, blown leaves and petals. Small turned squares here, as points are a
   pixel on the new engine */
import * as THREE from 'three/webgpu';
import {float, instancedBufferAttribute, length, mod, sin, smoothstep, uniform, uv, vec3, vec4} from 'three/tsl';
import {makeDelta} from '@/engine/core/show';
import {makeRandom} from '@/engine/lib/random';
import {airMix, airShare, type AirMix, type AirNow} from '@/engine/sky/air';
import {darkness} from '@/engine/sky/day';
import {SEASON} from '@/engine/sky/season';
import {U} from '@/engine/sky/uniforms';
import {FULL} from '@/engine/sky/wind';

export {airMix, airShare, type AirMix, type AirNow};

function cloud(scene: THREE.Scene, count: number, seed: number, color: THREE.Color, size: number) {
  const own = makeRandom(seed),
    seeds = new Float32Array(count * 3);
  for (let i = 0; i < seeds.length; i++) seeds[i] = own();
  const s = instancedBufferAttribute<'vec3'>(new THREE.InstancedBufferAttribute(seeds, 3), 'vec3'),
    time = uniform(0),
    drift = uniform(new THREE.Vector3()),
    middle = uniform(new THREE.Vector3()),
    amount = uniform(0),
    tint = uniform(color.clone()),
    box = vec3(18, 8, 18);
  const m = new THREE.SpriteNodeMaterial({transparent: true, depthWrite: false});
  const sway = vec3(
      sin(time.mul(0.7).add(s.x.mul(40))),
      sin(time.mul(0.53).add(s.y.mul(40))),
      sin(time.mul(0.61).add(s.z.mul(23))),
    ).mul(0.4),
    free = s
      .mul(box)
      .add(drift)
      .add(sway)
      .sub(vec3(0, time.mul(size > 0.1 ? 0.6 : 0.05), 0));
  m.positionNode = mod(free.sub(middle), box).sub(box.mul(0.5)).add(middle);
  m.scaleNode = float(size).mul(s.y.add(0.6));
  m.colorNode = vec4(
    tint,
    smoothstep(0.2, 0.5, length(uv().sub(0.5)))
      .oneMinus()
      .mul(amount),
  );
  const sprite = new THREE.Sprite(m);
  sprite.count = count;
  sprite.frustumCulled = false;
  sprite.renderOrder = 4;
  sprite.userData.noRainMap = true;
  scene.add(sprite);
  return {sprite, time, drift, middle, amount, tint};
}

export function makeAir(scene: THREE.Scene, mobile: boolean) {
  const n = mobile ? 50 : 100,
    motes = cloud(scene, n, 523, new THREE.Color(1, 0.7, 0.3), 0.04),
    leaves = cloud(scene, n >> 1, 524, new THREE.Color(0.1, 0.2, 0.04), 0.16),
    petals = cloud(scene, n >> 1, 525, new THREE.Color(1, 0.4, 0.06), 0.11);
  const delta = makeDelta(),
    ahead = new THREE.Vector3();
  return (time: number, camera: THREE.Camera, gale: THREE.Vector3, level: number, still = false) => {
    const dt = delta(time),
      share = airShare(level),
      look = SEASON.look;
    const to = airMix({
      rain: U.uRain.value,
      storm: U.uStorm.value,
      cloud: U.uCover.value,
      wind: gale.length() / FULL,
      darkness: darkness(),
      golden: Math.min(1, Math.abs(U.uRake.value)),
      monsoon: look?.moss ?? 0,
      bloom: look?.bloom ?? 0,
    });
    const k = 1 - Math.exp(-dt * 0.8);
    camera.getWorldDirection(ahead);
    for (const [c, want] of [
      [motes, to.motes * 0.6],
      [leaves, to.leaves],
      [petals, to.petals],
    ] as const) {
      c.amount.value += (want - c.amount.value) * k;
      c.sprite.visible = share > 0 && c.amount.value > 0.02;
      c.sprite.count = Math.max(1, Math.round((c === motes ? n : n >> 1) * share));
      if (still) continue;
      const d = c.drift.value;
      d.set((d.x + gale.x * dt) % 360, 0, (d.z + gale.z * dt) % 360);
      c.time.value = time;
      c.middle.value.copy(camera.position).addScaledVector(ahead, 8);
    }
    if (look) leaves.tint.value.setRGB(...look.leaf).convertSRGBToLinear();
  };
}

/** warm sparks rising from a point in the world, for a flame. Not used yet */
export function makeEmbers(scene: THREE.Scene, at: THREE.Vector3, mobile: boolean) {
  const c = cloud(scene, mobile ? 20 : 40, 541, new THREE.Color(1, 0.4, 0.08), 0.08);
  c.middle.value.copy(at);
  return (time: number, amount = 1, still = false) => {
    c.sprite.visible = amount > 0.01;
    c.amount.value = amount;
    c.time.value = still ? 0 : time;
  };
}
