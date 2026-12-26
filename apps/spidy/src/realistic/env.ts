/* sky, clouds, fog, sun or moon, and the environment map made from them */
import * as THREE from 'three/webgpu';
import {
  cameraPosition,
  float,
  fog,
  mix,
  normalize,
  positionLocal,
  positionWorld,
  texture,
  uniform,
  vec2,
  vec3,
} from 'three/tsl';
import type {Hour, Sky} from './world';
import {NOISE} from './rain/noise';

interface Look {
  zenith: number;
  horizon: number;
  /** clouds, lit side and belly */ lit: number;
  belly: number;
  haze: number;
  sun: number;
  sunPower: number;
  sunAt: [number, number, number];
  fillUp: number;
  fillDown: number;
  fill: number;
  exposure: number;
  dark: number;
  env: number;
}

const HOURS: Record<Hour, Look> = {
  noon: {
    zenith: 0x1e56b0,
    horizon: 0x93bfe8,
    lit: 0xffffff,
    belly: 0x8496b0,
    haze: 0x8fb0d4,
    sun: 0xffe8c4,
    sunPower: 6,
    sunAt: [-0.5, 0.66, 0.5],
    fillUp: 0x9cc0f5,
    fillDown: 0x7a6450,
    fill: 0.28,
    exposure: 0.9,
    dark: 0,
    env: 0.55,
  },
  dusk: {
    zenith: 0x1f3766,
    horizon: 0xd8a184,
    lit: 0xf0ab83,
    belly: 0x4a4e6c,
    haze: 0x747c98,
    sun: 0xffa160,
    sunPower: 2.6,
    sunAt: [-0.82, 0.2, 0.42],
    fillUp: 0x8197c8,
    fillDown: 0x4a3a38,
    fill: 0.5,
    exposure: 1.1,
    dark: 0.62,
    env: 1,
  },
  night: {
    zenith: 0x02040a,
    horizon: 0x1e2440,
    lit: 0x272b42,
    belly: 0x0a0e19,
    haze: 0x181e34,
    sun: 0x93acea,
    sunPower: 0.55,
    sunAt: [-0.45, 0.55, -0.35],
    fillUp: 0x45609c,
    fillDown: 0x3a281a,
    fill: 1.4,
    exposure: 1.22,
    dark: 1,
    env: 1,
  },
};

interface Weather {
  cover: number;
  /** how far everything turns grey */ grey: number;
  sun: number;
  murk: number;
  rain: number;
  wind: number;
  gloom: number;
}
const SKIES: Record<Sky, Weather> = {
  clear: {cover: 0.36, grey: 0, sun: 1, murk: 1, rain: 0, wind: 0.6, gloom: 1},
  overcast: {cover: 0.82, grey: 0.6, sun: 0.22, murk: 1.5, rain: 0, wind: 1.4, gloom: 0.85},
  drizzle: {cover: 0.9, grey: 0.7, sun: 0.14, murk: 2.1, rain: 0.2, wind: 1.6, gloom: 0.8},
  rain: {cover: 0.95, grey: 0.75, sun: 0.1, murk: 2.6, rain: 0.55, wind: 2.6, gloom: 0.72},
  heavy: {cover: 1, grey: 0.82, sun: 0.06, murk: 3.5, rain: 0.82, wind: 3.6, gloom: 0.6},
  storm: {cover: 1, grey: 0.85, sun: 0.04, murk: 3.8, rain: 1, wind: 6.5, gloom: 0.46},
};

const COLOURS = ['zenith', 'horizon', 'lit', 'belly', 'haze', 'sun', 'fillUp', 'fillDown'] as const;

/** every number of an hour under a sky, in one flat list so any two can be blended */
function target(hour: Hour, sky: Sky) {
  const h = HOURS[hour],
    w = SKIES[sky],
    list: number[] = [];
  for (const key of COLOURS) {
    const c = new THREE.Color(h[key]);
    if (key !== 'sun') {
      const l = c.r * 0.21 + c.g * 0.72 + c.b * 0.07,
        k = key === 'fillDown' ? 0 : w.grey;
      c.r += (l * 0.9 - c.r) * k;
      c.g += (l - c.g) * k;
      c.b += (l * 1.18 - c.b) * k;
      c.multiplyScalar(w.gloom);
    }
    list.push(c.r, c.g, c.b);
  }
  list.push(
    h.sunPower * w.sun,
    ...h.sunAt,
    h.fill * (1 + w.grey * 0.9),
    /* a wet noon is grey, not dim: the eye opens up */
    h.exposure * (1 + w.grey * (0.75 - h.dark * 0.62)),
    h.dark,
    h.env,
    w.cover,
    w.murk,
    w.rain,
    w.wind,
  );
  return list;
}

export function makeEnv(renderer: THREE.WebGPURenderer, scene: THREE.Scene, light: boolean, focus: THREE.Vector3) {
  const u = {
    zenith: uniform(new THREE.Color()),
    horizon: uniform(new THREE.Color()),
    lit: uniform(new THREE.Color()),
    belly: uniform(new THREE.Color()),
    haze: uniform(new THREE.Color()),
    sun: uniform(new THREE.Color()),
    sunDir: uniform(new THREE.Vector3(0, 1, 0)),
    sunPower: uniform(1),
    cover: uniform(0),
    murk: uniform(1),
    drift: uniform(0),
    town: uniform(0),
    flash: uniform(0),
  };

  /* the sky by direction: gradient, two layers of soft cloud, and the sun or moon */
  const skyNode = (disc: boolean) => {
    const dir = normalize(positionLocal),
      up = dir.y.max(0),
      base = mix(u.horizon, u.zenith, up.add(0.02).pow(0.45).clamp(0, 1));
    const plane = dir.xz.div(up.add(0.16)),
      p = plane.mul(0.16).add(vec2(u.drift.mul(0.2), u.drift.mul(0.07))),
      sheet = (at: THREE.Node<'vec2'>) => texture(NOISE, at).level(float(0)),
      big = sheet(p).r.sub(0.5).mul(1.9),
      fine = sheet(p.mul(3.3).add(vec2(0.71, 0.23)))
        .a.sub(0.5)
        .mul(1.6),
      body = big.add(fine.mul(0.35)),
      edge = float(0.62).sub(u.cover.mul(1.2)),
      cloud = body.smoothstep(edge, edge.add(0.65)),
      thick = body.smoothstep(edge.add(0.15), edge.add(1.05)),
      toSun = dir.dot(u.sunDir).max(0),
      tone = mix(u.lit, u.belly, thick.mul(0.9)).add(u.sun.mul(toSun.pow(5)).mul(thick.oneMinus()).mul(0.3)),
      mottled = tone.mul(fine.mul(0.16).add(1));
    let c = mix(base, mottled, cloud.mul(up.smoothstep(0.0, 0.14)));
    /* the low band melts into the haze, and below the horizon is the city's own murk */
    c = mix(u.haze, c, dir.y.smoothstep(-0.02, u.murk.mul(0.05).add(0.06)));
    const glow = u.sun.mul(toSun.pow(24).mul(0.25)).mul(u.sunPower.mul(0.25));
    c = c.add(glow.mul(cloud.mul(0.7).oneMinus()));
    /* the city lights the air over itself */
    c = c.add(vec3(0.034, 0.022, 0.02).mul(up.mul(-7).exp()).mul(u.town));
    c = c.add(vec3(0.55, 0.62, 0.85).mul(u.flash).mul(cloud.mul(0.8).add(0.2)).mul(thick.add(0.3)));
    if (disc) c = c.add(u.sun.mul(toSun.smoothstep(0.99985, 0.99992)).mul(u.sunPower.mul(3)).mul(cloud.oneMinus()));
    return c;
  };

  const dome = (disc: boolean, radius: number) => {
    const m = new THREE.MeshBasicNodeMaterial({side: THREE.BackSide, depthWrite: false, fog: false});
    m.colorNode = skyNode(disc);
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 24), m);
    mesh.frustumCulled = false;
    mesh.renderOrder = -10;
    return mesh;
  };
  const sky = dome(true, 1100);
  sky.userData.noRainMap = true;
  scene.add(sky);
  const bake = new THREE.Scene();
  bake.add(dome(false, 50));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTarget = pmrem.fromScene(bake, 0, 0.1, 100, {size: light ? 128 : 256});
  scene.environment = envTarget.texture;

  /* height fog: thick in the street, thin at roof level */
  const thickness = uniform(0.0016);
  {
    const away = positionWorld.sub(cameraPosition).length(),
      low = positionWorld.y.max(0).mul(-0.028).exp().mul(1.9).add(0.45),
      amount = away.sub(8).max(0).mul(thickness).mul(low).negate().exp().oneMinus();
    scene.fogNode = fog(u.haze, amount.clamp(0, 0.97));
  }

  /* one shadow map, held on his roof: nothing further off needs to cast */
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(light ? 1024 : 2048);
  Object.assign(sun.shadow.camera, {left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 70});
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.035;
  sun.shadow.radius = 1.6;
  sun.target.position.copy(focus);
  scene.add(sun.target);
  const fill = new THREE.HemisphereLight(0xffffff, 0x444444, 0.3);
  scene.add(sun, fill);

  let hour: Hour = 'noon',
    weather: Sky = 'clear',
    from = target(hour, weather),
    to = from,
    now = from,
    blend = 1,
    baked = 0,
    since = 0,
    rest = 0.3;
  const state = {dark: 0, rain: 0, wind: 0, cover: 0};

  function apply() {
    let i = 0;
    const colours = [u.zenith, u.horizon, u.lit, u.belly, u.haze, u.sun];
    for (const c of colours) c.value.setRGB(now[i++], now[i++], now[i++]);
    fill.color.setRGB(now[i++], now[i++], now[i++]);
    fill.groundColor.setRGB(now[i++], now[i++], now[i++]);
    const power = now[i++];
    u.sunDir.value.set(now[i++], now[i++], now[i++]).normalize();
    u.sunPower.value = power;
    sun.position.copy(u.sunDir.value).multiplyScalar(32).add(focus);
    sun.color.copy(u.sun.value);
    sun.intensity = power;
    fill.intensity = rest = now[i++];
    renderer.toneMappingExposure = now[i++];
    state.dark = now[i++];
    u.town.value = state.dark ** 3;
    scene.environmentIntensity = now[i++];
    u.cover.value = state.cover = now[i++];
    u.murk.value = now[i++];
    /* a clear day has air in it, not fog */
    thickness.value = 0.00017 * u.murk.value ** 1.7 + 0.00012 * state.dark;
    state.rain = now[i++];
    state.wind = now[i++];
  }
  const rebake = () => {
    pmrem.fromScene(bake, 0, 0.1, 100, {size: light ? 128 : 256, renderTarget: envTarget});
    baked = 0;
  };
  apply();
  rebake();

  return {
    state,
    sun,
    strike(flash: number) {
      u.flash.value = flash;
      /* the sky light itself flares: no lamp of its own to be worked out in every shader */
      fill.intensity = rest + flash * 3.5;
    },
    set(h: Hour, s: Sky, at: number) {
      hour = h;
      weather = s;
      from = now;
      to = target(hour, weather);
      blend = at;
      if (at < 1) return;
      now = to;
      apply();
      rebake();
    },
    update(dt: number, calm: boolean) {
      if (!calm) since += dt;
      u.drift.value = since * (0.004 + state.wind * 0.0022);
      if (blend >= 1) return;
      blend = Math.min(1, blend + dt / 3);
      const k = blend * blend * (3 - 2 * blend);
      now = from.map((v, i) => v + (to[i] - v) * k);
      apply();
      baked += dt;
      if (baked > 0.5 || blend >= 1) rebake();
    },
    sky,
  };
}
export type Env = ReturnType<typeof makeEnv>;
