/* the sky dome, the environment made from it for reflections and fill, and the glow of the street lamps. All colours
   are the site's own, from its clock, weather and stop, blended as before */
import * as THREE from 'three/webgpu';
import {
  float,
  floor,
  fract,
  instancedBufferAttribute,
  length,
  mix,
  normalize,
  positionLocal,
  sin,
  smoothstep,
  step,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import {onPhone} from '@/engine/sky/lamps';
import {MOON} from '@/engine/sky/day';
import {lampPosts, makeLampGlow} from '@/engine/sky/night';
import {U} from '@/engine/sky/uniforms';
import {live, look, NOISE} from '@/engine/core/shared';
import {sample} from '@/engine/look/sample';

export function makeSky(scene: THREE.Scene) {
  const c = {
    zenith: uniform(new THREE.Color()),
    horizon: uniform(new THREE.Color()),
    lit: uniform(new THREE.Color()),
    belly: uniform(new THREE.Color()),
    haze: uniform(new THREE.Color()),
    sun: uniform(new THREE.Color()),
  };
  const sunDir = uniform(look.sunDir.clone()),
    time = uniform(0),
    cover = uniform(0),
    disc_ = uniform(0),
    moon = uniform(0),
    night = uniform(0),
    flash = uniform(0),
    /* the lighting sample's brighter evening toward the sun */
    glow = uniform(0);
  live.before.add(() => {
    for (const key of ['zenith', 'horizon', 'lit', 'belly', 'haze', 'sun'] as const) c[key].value.copy(look[key]);
    sunDir.value.copy(look.sunDir);
    time.value = U.uTime.value;
    cover.value = Math.min(1, Math.max(0, U.uCover.value * 0.95 + 0.2 - U.uSkyClear.value * 0.3));
    /* the sun is only a shape to look at when it stands low */
    disc_.value = look.golden * (1 - U.uCover.value);
    night.value = U.uNight.value * U.uDarkness.value;
    /* rain clouds are over it long before the cover has caught up */
    moon.value =
      U.uMoon.value * Math.min(1, Math.max(0, (U.uDarkness.value - 0.6) * 2.5)) * Math.max(0, 1 - U.uRain.value * 3);
    flash.value = U.uFlash.value;
    glow.value = sample.dusk * (1 - U.uCover.value);
  });

  /* by direction: gradient, soft clouds, sun or moon, stars */
  const skyNode = (disc: boolean) => {
    const dir = normalize(positionLocal),
      y = dir.y,
      up = y.max(0);
    const base = mix(c.horizon, c.zenith, up.add(0.02).pow(0.45).clamp(0, 1));
    const p = dir.xz
        .div(up.add(0.16))
        .mul(0.16)
        .add(vec2(time.mul(0.0012), time.mul(0.0004))),
      sheet = (at: THREE.Node<'vec2'>) => texture(NOISE, at).level(float(0)),
      big = sheet(p).r.sub(0.5).mul(1.9),
      fine = sheet(p.mul(3.3).add(vec2(0.71, 0.23)))
        .a.sub(0.5)
        .mul(1.6),
      body = big.add(fine.mul(0.35)),
      from = float(0.62).sub(cover.mul(1.2)),
      amount = smoothstep(from, from.add(0.65), body),
      thick = smoothstep(from.add(0.15), from.add(1.05), body),
      toSun = dir.dot(sunDir).max(0),
      tone = mix(c.lit, c.belly, thick.mul(0.9)).add(c.sun.mul(toSun.pow(8)).mul(thick.oneMinus()).mul(0.12));
    let col = mix(base, tone.mul(fine.mul(0.16).add(1)), amount.mul(smoothstep(0, 0.14, y)));
    col = mix(c.haze, col, smoothstep(-0.02, cover.mul(0.12).add(0.1), y));
    col = col.add(vec3(0.75, 0.36, 0.1).mul(toSun.pow(4)).mul(glow));
    const face = vec3(...MOON).normalize(),
      m = dir.dot(face).max(0);
    if (disc) {
      col = col.add(
        c.sun
          .mul(smoothstep(0.99985, 0.99993, toSun))
          .mul(disc_)
          .mul(1.1)
          .mul(amount.oneMinus()),
      );
      /* a ball, not a coin: darker toward its rim and on the side away from the sun, with its seas on it. Cloud hides
         it, and an overcast sky hides it altogether */
      const q = dir.sub(face).mul(78).xy,
        round = float(1).sub(q.dot(q)).max(0).sqrt(),
        seas = texture(NOISE, q.mul(0.36).add(vec2(0.37, 0.61)))
          .level(float(0))
          .r.sub(0.5),
        grain = texture(NOISE, q.mul(0.33).add(vec2(0.13, 0.29)))
          .level(float(0))
          .g.sub(0.5),
        lit = smoothstep(-0.75, 0.25, q.x.add(q.y.mul(0.35)).add(round.mul(0.5))),
        skin = vec3(0.82, 0.8, 0.74).mul(
          round
            .mul(0.45)
            .add(0.55)
            .mul(float(1).sub(smoothstep(-0.12, 0.14, seas).mul(0.55)))
            .add(grain.mul(0.3)),
        ),
        clear = float(1)
          .sub(smoothstep(0.35, 0.8, cover))
          .mul(float(1).sub(amount).pow(2));
      col = mix(col, skin.mul(lit.mul(0.93).add(0.07)), smoothstep(0.99988, 0.99993, m).mul(moon).mul(clear));
      col = col.add(vec3(0.012, 0.016, 0.03).mul(m.pow(400)).mul(moon).mul(clear.mul(0.8).add(0.2)));
      const g = vec2(dir.x.atan(dir.z.negate()).mul(60), y.mul(70)),
        id = floor(g),
        r = fract(sin(id.dot(vec2(12.9898, 78.233))).mul(43758.5453)),
        off = vec2(fract(r.mul(17)), fract(r.mul(131)))
          .sub(0.5)
          .mul(0.7),
        star = smoothstep(0.02, 0.09, length(fract(g).sub(0.5).sub(off)))
          .oneMinus()
          .mul(step(float(0.97), r));
      col = col.add(
        vec3(0.35, 0.4, 0.5)
          .mul(star)
          .mul(smoothstep(0.7, 1, night))
          .mul(smoothstep(0.1, 0.35, y))
          .mul(cover.oneMinus().pow(2)),
      );
    }
    /* the city lights the air over itself */
    col = col.add(vec3(0.034, 0.022, 0.018).mul(up.mul(-7).exp()).mul(night.pow(3)));
    return col.add(vec3(0.55, 0.62, 0.85).mul(flash).mul(amount.mul(0.8).add(0.2)).mul(thick.add(0.3)));
  };

  const dome = (disc: boolean, radius: number) => {
    const m = new THREE.MeshBasicNodeMaterial({side: THREE.BackSide, depthWrite: false, fog: false});
    m.colorNode = skyNode(disc);
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 20), m);
    mesh.frustumCulled = false;
    return mesh;
  };
  const sky = dome(true, 900);
  sky.renderOrder = -2;
  sky.userData.noRainMap = true;
  /* the street lamps are lit with the sky */
  const lamps = makeLampGlow(scene, onPhone());
  live.before.add(() => {
    const camera = live.camera!;
    sky.position.copy(camera.position);
    sky.updateMatrixWorld();
    lamps(undefined, undefined, camera);
  });
  scene.add(sky);

  /* points are a pixel on the new engine, so the glow is drawn as turned squares */
  const posts = lampPosts(),
    at = new THREE.InstancedBufferAttribute(new Float32Array(posts.flatMap(p => p.toArray())), 3),
    strength = uniform(0),
    glowMat = new THREE.SpriteNodeMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending});
  glowMat.positionNode = instancedBufferAttribute<'vec3'>(at, 'vec3');
  glowMat.scaleNode = float(onPhone() ? 3 : 3.6);
  glowMat.colorNode = vec4(
    vec3(1, 0.55, 0.16),
    smoothstep(0, 0.5, length(uv().sub(0.5)))
      .oneMinus()
      .pow(2)
      .mul(strength),
  );
  const glows = new THREE.Sprite(glowMat);
  glows.count = posts.length;
  glows.frustumCulled = false;
  glows.userData.noRainMap = true;
  scene.add(glows);
  live.before.add(() => {
    strength.value = Math.min(1, Math.max(0, (U.uNight.value - 0.5) * 2.2));
    glows.visible = strength.value > 0.01;
  });

  /* the environment: a small picture of the sky, taken again only when the sky has changed enough */
  const bake = new THREE.Scene();
  bake.add(dome(false, 50));
  let target: THREE.RenderTarget | null = null,
    pmrem: THREE.PMREMGenerator | null = null,
    last: number[] = [],
    taken = 0;
  const seen = () => [look.zenith, look.horizon, look.haze, look.lit].flatMap(x => x.toArray()).concat(U.uCover.value);
  const take = () => {
    target = pmrem!.fromScene(bake, 0, 0.1, 100, {
      size: onPhone() ? 128 : 256,
      renderTarget: (target ?? undefined) as never,
    });
    scene.environment = target.texture;
    last = seen();
    taken = performance.now();
  };
  live.ready.add(() => {
    pmrem = new THREE.PMREMGenerator(live.renderer!);
    live.before.forEach(f => f());
    take();
  });
  live.before.add(() => {
    if (!pmrem || performance.now() - taken < 1500) return;
    const now = seen();
    if (now.reduce((sum, v, i) => sum + Math.abs(v - (last[i] ?? 0)), 0) > 0.12) take();
  });
  return sky;
}
