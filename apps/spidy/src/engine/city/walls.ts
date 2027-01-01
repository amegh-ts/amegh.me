/* what walls and windows look like, the same for the plain boxes far off and the built pieces near by: a window is told
   by its cell (bay number, floor number) and the building's seed, so both show the same lit rooms. Not a swap itself */
import * as THREE from 'three/webgpu';
import {
  abs,
  atan,
  cameraPosition,
  float,
  floor,
  fract,
  max,
  mix,
  normalize,
  positionWorld,
  reflect,
  sin,
  smoothstep,
  step,
  texture,
  uniform,
  uniformArray,
  vec2,
  vec3,
} from 'three/tsl';
import {LAYER, meanOf, sample, TILE} from './maps';
import {lampSlots} from '@/engine/sky/lamps';
import {U} from '@/engine/sky/uniforms';
import {live, NOISE} from '@/engine/core/shared';

export type F = THREE.Node<'float'>;
export type V2 = THREE.Node<'vec2'>;
export type V3 = THREE.Node<'vec3'>;

export const FLOOR = 3.1;

/** linear colour from one written as seen */
export const rgb = (hex: number) => uniform(new THREE.Color(hex)) as unknown as V3;
export const h = (p: V2): F => fract(sin(p.dot(vec2(12.9898, 78.233))).mul(43758.5453));

let made: ReturnType<typeof build> | null = null;
function build() {
  const night = uniform(0),
    wet = uniform(0),
    moss = uniform(0),
    reach = uniform(17);
  const lamps = uniformArray<'vec4'>(U.uLamp.value, 'vec4');
  live.before.add(() => {
    night.value = U.uDarkness.value;
    wet.value = U.uSoak.value;
    moss.value = U.uMoss.value;
    reach.value = U.uLampR.value;
  });
  /** what the street lamps close by throw on a point, as light it gives off */
  const pool = (normal: V3): V3 => {
    let sum: F = float(0);
    for (let i = 0; i < lampSlots(); i++) {
      const lamp = lamps.element(i),
        to = lamp.xyz.sub(positionWorld),
        d = to.length().max(0.01),
        facing = normal.dot(to.div(d)).max(0).mul(0.8).add(0.2);
      sum = sum.add(lamp.w.mul(facing).mul(smoothstep(reach.mul(0.3), reach, d).oneMinus()));
    }
    return vec3(1, 0.45, 0.12).mul(sum);
  };
  /** the long smeared reflections of the lamps in a wet, level floor */
  const streaks = (): V3 => {
    const eye = normalize(positionWorld.sub(cameraPosition)),
      back = vec3(eye.x, eye.y.negate(), eye.z);
    let sum: F = float(0);
    for (let i = 0; i < lampSlots(); i++) {
      const lamp = lamps.element(i),
        to = normalize(lamp.xyz.sub(positionWorld)),
        turn = to.xz.normalize().dot(back.xz.normalize()).max(0).pow(900),
        lift = smoothstep(0.05, 0.6, abs(to.y.sub(back.y))).oneMinus();
      sum = sum.add(lamp.w.mul(turn).mul(lift));
    }
    return vec3(1, 0.55, 0.2).mul(sum);
  };
  return {night, wet, moss, pool, streaks};
}
export const air = () => (made ??= build());

/** 2.6 wide, narrower on a glass tower, each building its own */
export const bayOf = (seed: number, type: number) => (type === 2 ? 1.7 : 2.6) + Math.floor(seed * 7) * 0.1;

/** six wall colours for each style: brick and painted brick, stone and render, glass spandrels, long-window fronts */
export const WALLS = [
  [0x93553f, 0x74503f, 0xb39470, 0x84413a, 0xc4b79c, 0x827a72],
  [0xbdb19a, 0xae9270, 0x94928d, 0xcbc5b6, 0x939b86, 0xb89058],
  [0x2b3640, 0x35423f, 0x2c4052, 0x3d3c45, 0x244448, 0x4a4438],
  [0x8c8a84, 0xa79d8c, 0x73848f, 0xab8069, 0xc3b7a0, 0x80776d],
];
export const wallPick = (seed: F) => floor(h(vec2(floor(seed.mul(61)), 3)).mul(6));

/* a pane's place in its cell, left, right, foot and head: plain, tall and narrow, wide, squat */
const PANES = [
  new THREE.Vector4(0.24, 0.76, 0.24, 0.82),
  new THREE.Vector4(0.31, 0.69, 0.17, 0.86),
  new THREE.Vector4(0.13, 0.87, 0.3, 0.81),
  new THREE.Vector4(0.25, 0.75, 0.3, 0.76),
  /* a glass tower */
  new THREE.Vector4(0.03, 0.97, 0.16, 0.97),
];
let panes: ReturnType<typeof uniformArray<'vec4'>> | null = null;
/** which window kind a building has, and where its pane lies: the same for the boxes and the built fronts */
export function windowOf(seed: F, type: F) {
  panes ??= uniformArray<'vec4'>(PANES, 'vec4');
  const curtain = step(1.5, type).mul(step(type, 2.5)),
    kind = mix(floor(h(vec2(floor(seed.mul(197)), 7)).mul(4)), float(4), curtain);
  return {kind, at: panes.element(kind.add(0.5).toInt())};
}

let walls: ReturnType<typeof uniformArray<'color'>> | null = null;

/* what each of the 24 wall colours is made of, and how far the scan is pulled towards that colour */
const MADE_OF: number[] = [
  /* brick: red, tan, and painted brick */
  [LAYER.red, LAYER.red, LAYER.tan, LAYER.red, LAYER.tan, LAYER.red],
  /* stone and render */
  [LAYER.stone, LAYER.stone, LAYER.concrete, LAYER.plaster, LAYER.plaster, LAYER.stone],
  /* between the panes of a glass tower */
  [LAYER.concrete, LAYER.concrete, LAYER.concrete, LAYER.concrete, LAYER.concrete, LAYER.concrete],
  /* long-window fronts */
  [LAYER.concrete, LAYER.plaster, LAYER.concrete, LAYER.tan, LAYER.plaster, LAYER.concrete],
].flat();
const TINTED: number[] = [
  [0.45, 0.6, 0.55, 0.55, 0.8, 0.85],
  [0.6, 0.65, 0.8, 0.75, 0.85, 0.65],
  [1, 1, 1, 1, 1, 1],
  [0.85, 0.85, 0.85, 0.7, 0.85, 0.85],
].flat();
let madeOf: ReturnType<typeof uniformArray<'float'>> | null = null,
  tinted: ReturnType<typeof uniformArray<'float'>> | null = null,
  tiles: ReturnType<typeof uniformArray<'float'>> | null = null;

/** the masonry of one point of a wall. `uvw`: along the wall and up, in metres. `u`: the same place counted from left
    to right as seen, for the scan to lie the right way round. `flat`: where the face is a flat roof instead */
export function masonry(uvw: V2, seed: F, type: F, u: F = uvw.x, flat?: {is: F; at: V2}) {
  walls ??= uniformArray<'color'>(
    WALLS.flat().map(c => new THREE.Color(c)),
    'color',
  );
  madeOf ??= uniformArray<'float'>(MADE_OF, 'float');
  tinted ??= uniformArray<'float'>(TINTED, 'float');
  tiles ??= uniformArray<'float'>(TILE, 'float');
  const which = type.add(0.5).toInt().mul(6).add(wallPick(seed).toInt()),
    base = walls.element(which) as unknown as V3,
    trim = mix(rgb(0xcfc4ad), rgb(0x9aa3aa), step(1.5, type).mul(step(type, 2.5))),
    tower = step(1.5, type).mul(step(type, 2.5));
  let layer = madeOf.element(which) as unknown as F;
  /* each building starts the tile somewhere else, and half of them lay it the other way round */
  const mirror = step(0.5, h(vec2(floor(seed.mul(211)), 9)))
      .mul(2)
      .sub(1),
    offset = vec2(h(vec2(floor(seed.mul(89)), 11)), h(vec2(floor(seed.mul(149)), 13)));
  let uv: V2 = vec2(u.mul(mirror), uvw.y.negate())
    .div(tiles.element(layer.add(0.5).toInt()) as unknown as F)
    .add(offset);
  if (flat) {
    layer = mix(layer, float(LAYER.felt), flat.is);
    uv = mix(uv, flat.at.div(TILE[LAYER.felt]!), flat.is);
  }
  const scan = sample(layer, uv),
    own = mix(meanOf(madeOf.element(which) as unknown as F), base, tinted.element(which) as unknown as F),
    /* painted over, a wall keeps its joints and grain but loses the many colours of its bricks */
    grey = scan.ratio.dot(vec3(0.21, 0.72, 0.07)),
    ratio = mix(scan.ratio, vec3(grey), tinted.element(which) as unknown as F),
    /* a glass tower keeps its smooth spandrels */
    strong = tower.mul(-0.7).add(1);
  const grain = texture(NOISE, uvw.mul(0.37)),
    blotch = texture(NOISE, uvw.mul(0.031)),
    streak = texture(NOISE, uvw.mul(vec2(0.21, 0.012)));
  const soot = smoothstep(0.55, 0.85, streak.a.add(blotch.r.sub(0.5))).mul(0.2);
  const colour = own
    .mul(mix(vec3(1), ratio, strong.mul(0.88)))
    .mul(mix(float(1), scan.ao, strong.mul(0.7)))
    .mul(blotch.a.sub(0.5).mul(0.3).add(1))
    .mul(soot.oneMinus());
  return {
    colour,
    trim: trim.mul(grain.g.sub(0.5).mul(0.25).add(1)).mul(soot.mul(0.7).oneMinus()),
    rough: mix(scan.rough.clamp(0.55, 1), float(0.55), tower),
    /* how the face leans, along `u` and up */
    lean: vec2(scan.lean.x.mul(mirror), scan.lean.y).mul(strong).mul(1.15),
    scan,
  };
}

/** dirt that follows the building: streaks washed down from each sill, a clean line in the shelter just under it, and
    soot under the floor above. `inPane`: the place in the window, 0 to 1; `cellY`: in the storey. Multiplies */
export function grime(uvw: V2, inPane: V2, cellY: F): F {
  const run = texture(NOISE, uvw.mul(vec2(0.55, 0.035))).a,
    under = smoothstep(-0.75, -0.04, inPane.y)
      .mul(step(inPane.y, -0.04))
      .mul(smoothstep(-0.15, 0.1, inPane.x))
      .mul(smoothstep(0.9, 1.15, inPane.x).oneMinus()),
    sheltered = step(-0.12, inPane.y).mul(step(inPane.y, 0)),
    ledge = smoothstep(0.86, 1, cellY);
  return under
    .mul(smoothstep(0.38, 0.62, run))
    .mul(0.34)
    .add(ledge.mul(run).mul(0.16))
    .oneMinus()
    .add(sheltered.mul(0.05));
}

/** what is behind one pane. `id`: bay and floor. `f`: place in the pane, 0 to 1. `shop`: a lit ground floor */
export function pane(id: V2, f: V2, seed: F, type: F, right: V3, normal: V3, shop: F) {
  const a = air(),
    curtain = step(1.5, type).mul(step(type, 2.5)),
    who = id.add(seed.mul(113)),
    r = h(who),
    s = h(who.add(17.3)),
    /* some buildings are busy and some dark; an office floor is lit all along */
    share = mix(float(0.14), float(0.5), h(vec2(seed.mul(97), 5))),
    office = step(float(0.83), h(vec2(id.y, seed.mul(41)))).mul(step(1.5, type)),
    lit = max(step(r, share), max(office, shop)).mul(smoothstep(0.3, 0.85, a.night)),
    tone = h(who.add(3.1)),
    warm = mix(mix(rgb(0xff9d4a), rgb(0xffd39a), s), rgb(0xcfe0ff), step(0.84, tone)),
    power = mix(float(0.25), float(1.5), h(who.add(9.9)).pow(2)).add(shop.mul(0.8));

  /* the room: the eye's ray is followed to a back wall a little way in */
  const eye = normalize(positionWorld.sub(cameraPosition)),
    into = max(eye.dot(normal).negate(), 0.18),
    slide = vec2(eye.dot(right), eye.y).div(into).mul(0.4),
    deep = f.add(slide),
    back = smoothstep(0, 0.12, deep.x)
      .mul(smoothstep(0.88, 1, deep.x).oneMinus())
      .mul(smoothstep(0, 0.12, deep.y))
      .mul(smoothstep(0.88, 1, deep.y).oneMinus()),
    furniture = step(deep.y, h(vec2(floor(deep.x.mul(3).add(r.mul(9))), r)).mul(0.45)).mul(0.55),
    ceiling = smoothstep(0.75, 1.05, deep.y),
    room = back.mul(0.45).add(0.35).mul(ceiling.mul(0.6).add(1)).mul(furniture.oneMinus()),
    /* curtains at the sides, or a blind pulled part way */
    drawn = h(who.add(5.5)),
    sides = step(0.62, drawn).mul(step(float(0.5).sub(s.mul(0.3)), abs(f.x.sub(0.5)))),
    blind = step(drawn, 0.3)
      .mul(step(float(1).sub(drawn.mul(2.4)), f.y))
      .mul(shop.oneMinus()),
    cover = max(sides, blind),
    folds = sin(f.x.mul(38).add(r.mul(20)))
      .mul(0.14)
      .add(0.8),
    light = mix(room, folds.mul(0.62), cover);

  /* what the glass shows of the city opposite: sky above a broken line of roofs, dark below */
  const out = reflect(eye, normal),
    roofs = texture(NOISE, vec2(atan(out.z, out.x).mul(1.1), 0.37))
      .g.mul(0.55)
      .sub(0.12),
    sky = smoothstep(roofs, roofs.add(0.04), out.y.add(sin(f.y.mul(3.1)).mul(0.01))),
    city = texture(NOISE, vec2(atan(out.z, out.x).mul(5), out.y.mul(3))).a.mul(0.16),
    mirror = mix(city, float(0.85), sky);

  const dark = mix(rgb(0x1a232c), rgb(0x2b2622), cover),
    glass = mix(rgb(0x6f8494), rgb(0x7e8f8a), h(vec2(seed.mul(13), 1))),
    colour = mix(dark.mul(sky.mul(1.3).add(0.6)), glass.mul(mirror), curtain);
  return {
    colour: mix(colour, rgb(0x9a8e7e).mul(folds), cover.mul(curtain.oneMinus()).mul(0.45).mul(lit.oneMinus())),
    rough: float(0.05).add(h(who.add(2)).mul(0.04)),
    metal: mix(float(0.35), float(0.92), curtain),
    emissive: warm.mul(light).mul(lit).mul(power).mul(curtain.mul(-0.35).add(1)),
  };
}
