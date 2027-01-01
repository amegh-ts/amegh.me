/* the bay. Its own shading, not a lit surface: a moving surface that mirrors the sky and, on a capable machine, the
   things in the water; a bed seen through the shallows with light playing on it; foam, wake, rain rings, and after
   dark the lamps of the waterfront drawn out into long streaks. The swell is the site's own, so that whatever floats
   still rides it */
import * as THREE from 'three/webgpu';
import type {Node} from 'three/webgpu';
import {
  abs,
  cameraPosition,
  clamp,
  cos,
  dot,
  exp,
  float,
  floor,
  fract,
  length,
  max,
  min,
  mix,
  normalize,
  positionLocal,
  positionWorld,
  reflect,
  reflector,
  refract,
  sin,
  smoothstep,
  step,
  texture,
  uniform,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import {U} from '@/engine/sky/uniforms';
import {WATER} from '@/engine/sky/water';
import {swell} from '@/engine/sky/waves';
import {mirrors} from '@/engine/core/ahead';
import {CINE, DEEP} from '@/engine/core/grade';
import {linear, live, look, NOISE} from '@/engine/core/shared';

export const SHORE = -62;
const LEVEL = -0.55,
  /** what the mirror sees: only what stands in or over the water */ MIRRORED = 7;

/* a tiling sea surface: r,g its slope, b its height. Many short waves, none lined up with the edges */
function ripplePicture() {
  const size = 256,
    data = new Uint8Array(size * size * 4),
    slopes = new Float32Array(size * size * 3);
  let seed = 977;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const waves = Array.from({length: 56}, () => {
    const k = 3 + rnd() ** 1.6 * 30,
      a = rnd() * Math.PI * 2,
      kx = Math.round(Math.cos(a) * k),
      kz = Math.round(Math.sin(a) * k),
      n = Math.max(2, Math.hypot(kx, kz));
    const amp = n ** -1.45,
      at = rnd() * 6.28,
      /* a whole number of waves across the picture: it only ever takes `size` different values */
      up = new Float64Array(size),
      way = new Float64Array(size);
    for (let i = 0; i < size; i++) {
      const p = (i / size) * Math.PI * 2 + at,
        s = Math.sin(p);
      up[i] = amp * s;
      /* sharper crests, flatter troughs */
      way[i] = amp * Math.cos(p) * (1 + 0.5 * s);
    }
    return {kx, kz, up, way};
  });
  let steepest = 0,
    highest = 0;
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      let sx = 0,
        sz = 0,
        h = 0;
      for (const w of waves) {
        const p = (w.kx * i + w.kz * j) & (size - 1),
          c = w.way[p]!;
        sx += w.kx * c;
        sz += w.kz * c;
        h += w.up[p]!;
      }
      const o = (j * size + i) * 3;
      slopes[o] = sx;
      slopes[o + 1] = sz;
      slopes[o + 2] = h;
      steepest = Math.max(steepest, Math.abs(sx), Math.abs(sz));
      highest = Math.max(highest, Math.abs(h));
    }
  for (let k = 0; k < size * size; k++) {
    data[k * 4] = 128 + (slopes[k * 3]! / steepest) * 127;
    data[k * 4 + 1] = 128 + (slopes[k * 3 + 1]! / steepest) * 127;
    data[k * 4 + 2] = 128 + (slopes[k * 3 + 2]! / highest) * 127;
    data[k * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(data, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/** dense where the bay is looked at from, coarse out to the horizon */
function grid(nx: number, nz: number) {
  const g = new THREE.PlaneGeometry(2, 2, nx, nz);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position!;
  const spread = (u: number, mid: number, low: number, high: number) =>
    mid + (u < 0 ? (low - mid) * Math.abs(u) ** 2.1 : (high - mid) * u ** 2.1) + u * 30;
  for (let i = 0; i < p.count; i++)
    p.setXYZ(i, spread(p.getX(i), -60, -800, 800), 0, spread(p.getZ(i), -295, -1400, 500));
  g.computeBoundingSphere();
  return g;
}

function weakMachine(mobile: boolean) {
  const nav = navigator as Navigator & {gpu?: unknown; deviceMemory?: number};
  /* the sea mirrors the city, which is then drawn twice */
  return !DEEP || (mobile && !CINE) || !nav.gpu || (nav.deviceMemory ?? 8) <= 4 || (nav.hardwareConcurrency ?? 8) <= 4;
}

export function makeSea(scene: THREE.Scene, mobile: boolean) {
  const weak = weakMachine(mobile),
    waves = ripplePicture();

  const u = {
    time: uniform(0),
    high: uniform(1),
    chop: uniform(0),
    rain: uniform(0),
    night: uniform(0),
    cover: uniform(0),
    sunPower: uniform(5),
    sunDir: uniform(new THREE.Vector3(0, 1, 0)),
    sun: uniform(new THREE.Color()),
    zenith: uniform(new THREE.Color()),
    horizon: uniform(new THREE.Color()),
    haze: uniform(new THREE.Color()),
    cloud: uniform(new THREE.Color()),
    lit: uniform(new THREE.Color()),
    body: uniform(new THREE.Color()),
    shoal: uniform(new THREE.Vector4()),
    hull: uniform(new THREE.Vector4()),
    heading: uniform(new THREE.Vector4(1, 0, 0, 0)),
    wake: uniform(new THREE.Vector4()),
    mirror: uniform(0),
  };
  const posts = WATER.uPosts.value.map(v => uniform(v));
  const site = new THREE.Color();
  live.before.add(() => {
    u.time.value = WATER.uSeaTime.value;
    u.high.value = swell.high;
    u.chop.value = U.uChop.value + U.uStorm.value * 0.6;
    u.rain.value = U.uRain.value;
    u.night.value = U.uNight.value * U.uDarkness.value;
    u.cover.value = U.uCover.value;
    u.sunPower.value = look.sunPower;
    u.sunDir.value.copy(look.sunDir);
    u.sun.value.copy(look.sun);
    u.zenith.value.copy(look.zenith);
    u.horizon.value.copy(look.horizon);
    u.haze.value.copy(look.haze);
    u.cloud.value.copy(look.lit).lerp(look.belly, Math.min(1, U.uCover.value));
    /* what lights the water from above */
    u.lit.value
      .copy(look.sun)
      .multiplyScalar(look.sunPower * Math.max(0.12, look.sunDir.y) * 0.22)
      .add(site.copy(look.fillUp).multiplyScalar(look.fill * 0.75));
    /* the colour of the water itself: a silted green blue, tilted by the season's own sea */
    linear(u.body.value, U.uSea.value[0]!).lerp(site.setRGB(0.014, 0.062, 0.062), 0.62);
    u.shoal.value.copy(WATER.uShoal.value);
    u.hull.value.copy(WATER.uHull.value);
    u.heading.value.copy(WATER.uHullUp.value);
    u.wake.value.copy(WATER.uWake.value);
  });

  /* as plain vectors, so that they may be multiplied together */
  const lit = vec3(u.lit as unknown as Node<'vec3'>),
    body = vec3(u.body as unknown as Node<'vec3'>),
    sun = vec3(u.sun as unknown as Node<'vec3'>),
    horizon = vec3(u.horizon as unknown as Node<'vec3'>),
    zenith = vec3(u.zenith as unknown as Node<'vec3'>),
    haze = vec3(u.haze as unknown as Node<'vec3'>),
    cloudy = vec3(u.cloud as unknown as Node<'vec3'>);
  const t = u.time,
    x = positionWorld.x,
    z = positionWorld.z,
    p = positionWorld.xz,
    away = length(cameraPosition.sub(positionWorld));

  /* the swell, as engine/sky/waves.ts: height in the vertex shader, slope in the fragment */
  const a = positionLocal.x.mul(0.14).add(t.mul(1.2)),
    b = positionLocal.z.mul(0.11).add(positionLocal.x.mul(0.05)).add(t.mul(0.9));
  const lift = sin(a).mul(0.3).add(sin(b).mul(0.4)).mul(u.high).add(LEVEL);
  const af = x.mul(0.14).add(t.mul(1.2)),
    bf = z.mul(0.11).add(x.mul(0.05)).add(t.mul(0.9));
  const swellX = cos(af).mul(0.042).add(cos(bf).mul(0.02)).mul(u.high),
    swellZ = cos(bf).mul(0.044).mul(u.high);

  /* three sizes of ripple, each turned and drifting its own way, so that nothing repeats to the eye */
  const layer = (turn: number, size: number, vx: number, vz: number) => {
    const c = Math.cos(turn),
      s = Math.sin(turn),
      at = vec2(x.mul(c).sub(z.mul(s)), x.mul(s).add(z.mul(c)))
        .div(size)
        .add(vec2(t.mul(vx), t.mul(vz))),
      v = texture(waves, at).rg.sub(0.502);
    /* the slope turns back with the picture */
    return vec2(v.x.mul(c).add(v.y.mul(s)), v.y.mul(c).sub(v.x.mul(s)));
  };
  const patches = texture(NOISE, p.mul(0.0061).add(vec2(t.mul(0.0017), t.mul(0.0009)))).r,
    gust = smoothstep(0.3, 0.75, patches).mul(0.6).add(0.65),
    fine = smoothstep(25, 110, away).oneMinus(),
    strength = gust.mul(u.chop.mul(0.55).add(0.5));
  const ripple = layer(0.35, 31, 0.011, 0.007)
    .mul(0.34)
    .add(layer(2.4, 9.7, -0.019, 0.023).mul(0.3))
    .add(layer(4.3, 3.1, 0.047, 0.031).mul(fine.mul(0.2).add(0.02)))
    .mul(strength);

  /* rain: rings spreading in cells */
  const rings = (size: number, seed: number) => {
    const q = p.div(size).add(seed),
      cell = floor(q),
      k = texture(NOISE, cell.add(0.5).div(256)).level(float(0)),
      beat = t.mul(k.g.mul(0.6).add(1.3)).add(k.a.mul(9)),
      age = fract(beat),
      from = fract(q).sub(0.5).sub(vec2(k.g, k.b).sub(0.5).mul(0.45)),
      d = length(from),
      e = d.sub(age.mul(0.36)).mul(38),
      wave = sin(e)
        .mul(exp(e.mul(e).mul(-0.06)))
        .mul(float(1).sub(age).pow(2));
    return from.div(max(d, 0.001)).mul(wave);
  };
  const rained = rings(0.62, 0.13)
    .add(rings(0.91, 7.71))
    .mul(smoothstep(0.02, 0.35, u.rain))
    .mul(smoothstep(18, 60, away).oneMinus())
    .mul(0.42);

  const slope = vec2(swellX.negate(), swellZ.negate()).add(ripple).sub(rained),
    n = normalize(vec3(slope.x, 1, slope.y)),
    v = normalize(cameraPosition.sub(positionWorld)),
    facing = max(dot(n, v), 0.02),
    fresnel = float(0.022)
      .add(float(0.978).mul(float(1).sub(facing).pow(5)))
      .min(0.82),
    ray = reflect(v.negate(), n),
    r = normalize(vec3(ray.x, abs(ray.y).add(0.012), ray.z));

  /* ---- the sky it mirrors, in the colours of the dome ---- */
  const up = r.y.max(0),
    gradient = mix(horizon, zenith, up.add(0.02).pow(0.45).clamp(0, 1)),
    over = r.xz
      .div(up.add(0.16))
      .mul(0.16)
      .add(vec2(t.mul(0.0012), t.mul(0.0004))),
    cloud = smoothstep(
      float(0.62).sub(u.cover.mul(1.2)),
      float(1.27).sub(u.cover.mul(1.2)),
      texture(NOISE, over).r.sub(0.5).mul(1.9),
    ),
    clouded = mix(gradient, cloudy, cloud.mul(smoothstep(0, 0.14, up))),
    sky = mix(haze, clouded, smoothstep(-0.02, 0.12, up)).add(
      vec3(0.034, 0.022, 0.018).mul(up.mul(-7).exp()).mul(u.night.pow(3)),
    );

  /* ---- where the shore is: the city's edge, its inlet, and the sand round the jetty ---- */
  const west = max(float(SHORE).sub(x), 0),
    inlet = max(min(min(z.add(320), float(-238).sub(z)), float(-14).sub(x)), 0),
    inside = step(float(SHORE), x).mul(step(-320, z)).mul(step(z, -238)),
    coast = mix(west, inlet, inside),
    shoal = max(length(p.sub(u.shoal.xy)).sub(u.shoal.z), 0),
    offshore = mix(coast, min(coast, shoal.add(0.7)), step(0.001, u.shoal.z));

  /* ---- what is seen through it ---- */
  const under = refract(v.negate(), n, float(0.75)),
    depth = clamp(offshore.mul(0.17).add(0.35), 0.35, 11),
    path = depth.div(max(under.y.negate(), 0.22)),
    bed = p.add(under.xz.mul(path)),
    grain = texture(NOISE, bed.mul(0.23)),
    stones = texture(NOISE, bed.mul(0.071).add(0.37)),
    sand = mix(vec3(0.27, 0.2, 0.11), vec3(0.11, 0.1, 0.055), smoothstep(0.45, 0.68, stones.a)).mul(
      grain.g.mul(0.5).add(0.75),
    ),
    drift = texture(waves, bed.mul(0.09).add(vec2(t.mul(0.011), t.mul(-0.014)))).b,
    other = texture(waves, bed.mul(0.117).sub(vec2(t.mul(0.017), t.mul(0.009)))).b,
    net = smoothstep(0, 0.11, abs(drift.sub(other)))
      .oneMinus()
      .pow(2),
    sunny = u.sunPower.mul(0.2).clamp(0, 1).mul(u.cover.oneMinus()).mul(u.night.oneMinus()),
    caustic = net
      .mul(sunny)
      .mul(exp(depth.mul(-0.55)))
      .mul(smoothstep(12, 45, away).oneMinus().add(0.25));
  /* the posts go on down into it */
  let pile: Node<'float'> = float(0),
    ringed: Node<'float'> = float(0),
    dark: Node<'float'> = float(0);
  for (const post of posts) {
    const flat = under.xz,
      to = post.xy.sub(p),
      along = clamp(dot(to, flat).div(max(dot(flat, flat), 0.0001)), 0, path),
      miss = length(to.sub(flat.mul(along))),
      here = step(0.001, post.z),
      gap = length(to).sub(post.z),
      wobble = sin(t.mul(1.7).add(post.x)).mul(0.06);
    pile = max(pile, smoothstep(post.z.mul(0.8), post.z.mul(1.25), miss).oneMinus().mul(here));
    dark = max(dark, smoothstep(0.02, 0.5, gap).oneMinus().mul(here));
    ringed = max(
      ringed,
      smoothstep(0.02, 0.2, abs(gap.sub(0.13).sub(wobble)))
        .oneMinus()
        .mul(here),
    );
  }
  const floorLit = sand.mul(lit).mul(caustic.mul(2.2).add(1)),
    wood = vec3(0.022, 0.028, 0.012).mul(lit).mul(caustic.add(1)),
    seen = mix(floorLit, wood, pile),
    scatter = body.mul(lit).mul(patches.mul(0.5).add(0.75)),
    through = exp(vec3(0.5, 0.19, 0.2).mul(path).negate()),
    /* a little light comes up through the backs of the steeper waves toward a low sun */
    glow = vec3(0.02, 0.11, 0.09)
      .mul(sun)
      .mul(u.sunPower.mul(0.08))
      .mul(clamp(dot(slope, slope).mul(9), 0, 1))
      .mul(max(dot(v.negate(), u.sunDir), 0).add(0.15)),
    water = mix(scatter, seen, through).add(glow).mul(dark.mul(-0.45).add(1));

  /* ---- what stands in it, mirrored ---- */
  let mirrored: Node<'vec3'> = sky;
  let shade: Node<'float'> = float(0);
  if (!weak) {
    const glass = reflector({resolutionScale: 0.45, bounces: false});
    glass.target.rotateX(-Math.PI / 2);
    glass.target.position.y = LEVEL;
    scene.add(glass.target);
    glass.uvNode = (glass.uvNode as Node<'vec2'>).add(
      vec2(slope.x, slope.y.mul(1.6)).mul(0.55).div(away.mul(0.035).add(1)),
    );
    const image = glass as unknown as Node<'vec4'>;
    mirrored = mix(sky, image.rgb, image.a.mul(u.mirror).clamp(0, 1));
    shade = image.a.mul(u.mirror).clamp(0, 1);

    /* drawn only while the bay is looked at from near by, with nothing behind it */
    const base = glass.reflector,
      canvas = new THREE.Vector2(),
      draw = base.updateBefore.bind(base),
      clear = new THREE.Color(),
      bay = new THREE.Vector3(-35, 4, -290);
    base.updateBefore = frame => {
      if (u.mirror.value <= 0) return;
      /* by the pixels the scene is drawn with, not the canvas's, which the finishing pass brings it up to */
      if (live.target)
        base.resolutionScale = (0.45 * live.target.height) / frame.renderer!.getDrawingBufferSize(canvas).y;
      const renderer = frame.renderer!,
        alpha = renderer.getClearAlpha();
      renderer.getClearColor(clear as never);
      renderer.setClearColor(0x000000, 0);
      /* the shadows stay as the main picture made them: drawn again from here they would hold only what is mirrored */
      const was = casters.map(light => light.shadow!.autoUpdate);
      for (const light of casters) light.shadow!.autoUpdate = false;
      const done = draw(frame);
      casters.forEach((light, i) => (light.shadow!.autoUpdate = was[i]!));
      renderer.setClearColor(clear, alpha);
      return done;
    };
    const casters: THREE.DirectionalLight[] = [];
    let eye: THREE.Camera | null = null,
      tick = 0;
    /* who is allowed into the mirror */
    const allow = () => {
      casters.length = 0;
      scene.traverse(o => {
        if ((o as THREE.DirectionalLight).isDirectionalLight && o.castShadow) casters.push(o as THREE.DirectionalLight);
        if ((o as THREE.Light).isLight || (o as THREE.SkinnedMesh).isSkinnedMesh) o.layers.enable(MIRRORED);
        /* the bridge is the city's: it is known by where it stands */
        if (o.userData.mirrored || (o.parent === scene && o.position.z === -372 && o.position.x === 0))
          o.traverse(child => child.layers.enable(MIRRORED));
      });
    };
    /* what it draws is made ready before it is first looked into: see engine/core/ahead */
    mirrors.add({
      ready() {
        const renderer = live.renderer;
        if (!renderer || !eye) return null;
        allow();
        const camera = base.getVirtualCamera(eye),
          target = base.getRenderTarget(camera);
        (base as unknown as {_updateResolution(t: unknown, r: unknown): void})._updateResolution(target, renderer);
        renderer.initRenderTarget(target);
        return {camera, target};
      },
    });
    live.before.add(() => {
      const camera = live.camera;
      if (!camera) return;
      if (eye !== camera) {
        eye = camera;
        base.getVirtualCamera(camera).layers.set(MIRRORED);
      }
      const close = camera.position.distanceTo(bay) < 75;
      u.mirror.value = close ? 1 : 0;
      if (close && !(tick++ % 30)) allow();
    });
  }

  if (weak) {
    /* the ship alone, met by following the mirrored ray to the box she fills */
    const ax = vec2(u.heading.x, u.heading.y.negate()),
      bx = vec2(u.heading.y, u.heading.x),
      from = vec2(dot(p.sub(u.hull.xy), ax), dot(p.sub(u.hull.xy), bx)),
      dir = vec2(dot(r.xz, ax), dot(r.xz, bx)).add(0.00013),
      one = u.hull.zw.negate().sub(from).div(dir),
      two = u.hull.zw.sub(from).div(dir),
      low = min(one, two),
      high = max(one, two),
      enter = max(max(low.x, low.y), 0),
      leave = min(high.x, high.y),
      h = positionWorld.y.add(r.y.mul(enter).mul(0.6)),
      hit = step(enter, leave).mul(step(0.001, u.hull.z)).mul(step(h, u.heading.w)),
      side = mix(vec3(0.012, 0.026, 0.045), vec3(0.3, 0.29, 0.26), step(u.heading.z, h))
        .mul(lit.add(0.06))
        .add(
          vec3(0.5, 0.3, 0.1)
            .mul(step(u.heading.z, h))
            .mul(u.night)
            .mul(texture(NOISE, p.mul(0.11)).g.pow(3)),
        );
    mirrored = mix(sky, side, hit.mul(0.92));
    shade = hit;
  }

  /* ---- after dark, the lamps along the waterfront, drawn out by the ripples ---- */
  const streaks = (dist: Node<'float'>, along: Node<'float'>, heading: Node<'float'>) => {
    const h = positionWorld.y.add(r.y.mul(dist)),
      k = floor(along.div(11)),
      off = fract(along.div(11)).sub(0.5).mul(11),
      own = texture(NOISE, vec2(k.mul(0.137), 0.31)).level(float(0)).g;
    return exp(off.mul(off).mul(-1.6))
      .mul(smoothstep(0.5, 9, h).oneMinus())
      .mul(smoothstep(-0.2, 0.6, h))
      .mul(own.mul(1.6))
      .mul(smoothstep(0.02, 0.25, heading))
      .mul(exp(dist.mul(-0.012)));
  };
  const eastward = max(r.x, 0.001),
    east = float(SHORE).sub(x).div(eastward).max(0),
    lamps = streaks(east, z.add(r.z.mul(east)), r.x).mul(step(x, SHORE)),
    northward = max(abs(r.z), 0.001),
    bank = mix(z.add(320), float(-238).sub(z), step(0, r.z)).div(northward).max(0),
    banks = streaks(bank, x.add(r.x.mul(bank)), abs(r.z)).mul(inside),
    lamplight = vec3(1, 0.52, 0.17).mul(lamps.add(banks)).mul(u.night).mul(5);

  /* ---- the sun or moon, broken into glints ---- */
  const toSun = max(dot(r, u.sunDir), 0),
    glint = toSun
      .pow(mix(float(900), float(110), smoothstep(10, 260, away)))
      .mul(mix(float(22), float(3), smoothstep(10, 260, away)))
      .add(toSun.pow(40).mul(0.22)),
    sunlight = sun.mul(glint).mul(u.sunPower.mul(0.34)).mul(u.cover.oneMinus()).mul(shade.oneMinus());

  const surface = mix(water, mirrored.mul(0.94), fresnel)
    .add(sunlight)
    .add(lamplight.mul(fresnel.add(0.06)));

  /* ---- foam ---- */
  const lace = texture(
      NOISE,
      p
        .mul(0.19)
        .add(slope.mul(0.4))
        .add(vec2(t.mul(0.008), 0)),
    )
      .a.mul(0.55)
      .add(texture(NOISE, p.mul(0.71).sub(vec2(t.mul(0.021), t.mul(0.013)))).g.mul(0.45)),
    breath = sin(t.mul(0.8).add(patches.mul(21))).mul(0.45),
    /* a line at the water's edge and a fainter one that runs in */
    surfLine = smoothstep(0.2, 2.2, offshore.add(breath))
      .oneMinus()
      .add(
        smoothstep(0.1, 0.45, abs(offshore.sub(3.4).add(breath.mul(2.4))))
          .oneMinus()
          .mul(0.5),
      )
      .mul(smoothstep(0.4, 0.62, lace));
  /* round the ship */
  const axis = vec2(u.heading.x, u.heading.y.negate()),
    cross = vec2(u.heading.y, u.heading.x),
    rel = p.sub(u.hull.xy),
    box = abs(vec2(dot(rel, axis), dot(rel, cross))).sub(u.hull.zw.mul(vec2(0.93, 0.9))),
    rim = length(max(box, 0)).add(min(max(box.x, box.y), 0)),
    skirt = smoothstep(0.1, 2.4, rim.add(breath.mul(0.5)))
      .oneMinus()
      .mul(smoothstep(0.34, 0.6, lace))
      .mul(step(0.001, u.hull.z));
  /* astern of whatever is under way */
  const behind = p.sub(u.wake.xy),
    back = dot(behind, u.wake.zw).negate(),
    side = abs(dot(behind, vec2(u.wake.w.negate(), u.wake.z))),
    fade = smoothstep(0, 1.5, back).mul(smoothstep(6, 38, back).oneMinus()),
    arm = smoothstep(0.2, 1.1, abs(side.sub(1.3).sub(back.mul(0.27)))).oneMinus(),
    churn = smoothstep(0.4, 1.9, side).oneMinus(),
    wake = max(arm, churn)
      .mul(fade)
      .mul(smoothstep(0.36, 0.6, lace))
      .mul(step(0.5, dot(u.wake.zw, u.wake.zw)));
  const caps = smoothstep(
    0.62,
    0.8,
    texture(waves, p.div(17).add(vec2(t.mul(0.03), t.mul(0.011))))
      .b.mul(0.6)
      .add(lace.mul(0.4)),
  )
    .mul(smoothstep(0.35, 1.1, u.chop))
    .mul(smoothstep(0.45, 0.7, patches));
  const foam = clamp(
      surfLine
        .add(skirt)
        .add(wake)
        .add(caps)
        .add(ringed.mul(smoothstep(0.35, 0.6, lace)).mul(0.8)),
      0,
      0.92,
    ),
    white = vec3(0.62, 0.66, 0.66)
      .mul(lit.add(horizon.mul(0.2)))
      .mul(lace.mul(0.6).add(0.6));

  const m = new THREE.MeshBasicNodeMaterial();
  m.positionNode = vec3(positionLocal.x, lift, positionLocal.z);
  m.colorNode = vec4(mix(surface, white, foam), 1);
  const s = new THREE.Mesh(weak ? grid(110, 120) : grid(140, 160), m);
  s.frustumCulled = false;
  /* never in the mirror it draws */
  s.name = 'sea';
  scene.add(s);
  return s;
}
