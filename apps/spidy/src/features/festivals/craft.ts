/* the two parts of the dressings' craft that were hand-written shaders: the sway of strung things and the glow cards.
   Everything else is the original's */
import * as THREE from 'three/webgpu';
import {
  abs,
  cos,
  exp,
  float,
  instancedBufferAttribute,
  length,
  positionLocal,
  attribute,
  sin,
  smoothstep,
  step,
  uniform,
  uv,
  vec3,
  vec4,
  max,
} from 'three/tsl';
import {chordRate, makeSky, shadowMat, swayOf, type Glow, type Sky} from '@/features/festivals/craft.base';

export {chordRate, makeSky, shadowMat, swayOf, type Glow, type Sky};

/** makes a material move the points that carry an `aSway` attribute (see `swayOf`) */
export function swayed<M extends THREE.Material>(material: M, sky: Sky) {
  const time = uniform(0).onRenderUpdate(() => sky.sway.uSwayT.value),
    wind = uniform(sky.sway.uSwayW.value),
    a = attribute<'vec4'>('aSway', 'vec4'),
    drop = length(a.xy),
    way = a.xy.div(max(drop, 0.0001)),
    blow = length(wind),
    turn = wind
      .dot(way)
      .mul(0.45)
      .add(
        blow.mul(
          sin(a.z.mul(time).add(a.w))
            .mul(0.3)
            .add(sin(a.z.mul(time).mul(1.13).add(a.w.mul(3))).mul(0.015)),
        ),
      );
  /* a plain material hands its extra properties on to the node material made of it */
  (material as unknown as {positionNode: THREE.Node}).positionNode = positionLocal.add(
    vec3(a.x, 0, a.y)
      .mul(sin(turn))
      .add(vec3(0, drop.mul(float(1).sub(cos(turn))), 0)),
  );
  return material;
}

/** soft lights that face the camera: a white core, a warm body, a wide faint halo */
export function makeGlows(list: Glow[], sky: Sky, calm: boolean) {
  const at = new Float32Array(list.length * 3),
    tint = new Float32Array(list.length * 3),
    own = new Float32Array(list.length * 4),
    c = new THREE.Color();
  list.forEach((g, i) => {
    g.at.toArray(at, i * 3);
    c.set(g.color).toArray(tint, i * 3);
    /* no white core: told by the sign */
    own.set(
      [
        g.beat === undefined ? g.power : -g.power,
        g.open ? 1 : 0,
        g.beat ?? g.at.x * 1.7 + g.at.y * 2.3 + g.at.z * 1.3,
        g.size,
      ],
      i * 4,
    );
  });
  const lit = uniform(0),
    wet = uniform(0),
    time = uniform(0);
  const buffer = (a: Float32Array, size: number) => new THREE.InstancedBufferAttribute(a, size);
  const o = instancedBufferAttribute<'vec4'>(buffer(own, 4), 'vec4');
  const m = new THREE.SpriteNodeMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending});
  m.positionNode = instancedBufferAttribute<'vec3'>(buffer(at, 3), 'vec3');
  m.scaleNode = o.w.mul(2);
  const r = length(uv().sub(0.5).mul(2)),
    flicker = float(1).add(
      sin(time.mul(2.3).add(o.z))
        .mul(0.06)
        .add(sin(time.mul(3.7).add(o.z.mul(1.9))).mul(0.04))
        .mul(calm ? 0 : 1),
    ),
    strength = abs(o.x)
      .mul(lit)
      .mul(float(1).sub(wet.mul(o.y)))
      .mul(flicker),
    body = exp(r.mul(r).mul(-11)).mul(0.7).add(float(1).sub(r).max(0).pow(3).mul(0.3)),
    core = smoothstep(0, 0.17, r).oneMinus().mul(step(0, o.x));
  m.colorNode = vec4(
    vec3(1, 0.85, 0.55)
      .mul(core)
      .add(instancedBufferAttribute<'vec3'>(buffer(tint, 3), 'vec3').mul(body))
      .mul(strength),
    1,
  );
  const sprite = new THREE.Sprite(m);
  sprite.count = list.length;
  sprite.frustumCulled = false;
  sprite.userData.noRainMap = true;
  return {
    mesh: sprite as unknown as THREE.InstancedMesh,
    update(now: number) {
      time.value = now;
      lit.value = sky.lit;
      wet.value = sky.wet;
      sprite.visible = sky.lit > 0.02;
    },
  };
}
