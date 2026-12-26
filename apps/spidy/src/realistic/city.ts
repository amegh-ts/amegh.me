/* the same city the site builds, seen from the experience stop: exact boxes from plan and build, new skins */
import * as SITE from 'three';
import * as THREE from 'three/webgpu';
import {
  attribute,
  color,
  float,
  floor,
  fract,
  fwidth,
  hash,
  mix,
  modelPosition,
  normalWorld,
  positionWorld,
  uniform,
  uv,
  vec3,
} from 'three/tsl';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {createSkyscraperMaterial, SkyscraperGenerator} from 'three/examples/jsm/generators/city/SkyscraperGenerator.js';
import {build} from '@/engine/city/build';
import {AVE, BLOCK, GY, INLET, plan, SHORE_X, Z0} from '@/engine/city/layout';
import {arrival, makeLeg} from '@/engine/flight/leg';
import {makeRandom} from '@/engine/lib/random';
import {stops} from '@/stops/scenes';
import {LIVE, METRE, type World} from './world';
import {grain, speck, stone, streaks} from './noise';
import {wetten} from './rain/wet';

/** plan() and build() in the order the city calls them, so the seeded row gives the same buildings. Once per load */
function exact(mobile: boolean) {
  const places = stops.map(s => s.place),
    legs = places.slice(0, -1).map((p, i) => {
      const next = places[i + 1];
      return makeLeg(p.position, next.position, i, p.wallRun, p.stance === 'cling', [arrival(p), arrival(next)]);
    });
  const spare = new SITE.Scene(),
    lots = plan(places, legs, mobile),
    {boxes} = build(spare, lots, places, mobile);
  return {lots, boxes, roofs: lots.filter(l => l.h && !l.steps).map(l => ({x: l.x, z: l.z, w: l.w, d: l.d, h: l.h!}))};
}
let made: ReturnType<typeof exact> | null = null;

const WALLS = [0x9a6a55, 0x8b7a68, 0xb3a48a, 0xa9a59b, 0x76706c, 0x7f5a4b, 0xbab2a2, 0x6f7a80];

/** windows worked out on a plain box: rooms of two or three bays, lit warm and unevenly */
function farMaterial() {
  const m = new THREE.MeshStandardNodeMaterial(),
    seed = attribute<'float'>('aSeed', 'float'),
    side = normalWorld.x.abs().greaterThan(0.5),
    along = side.select(positionWorld.z, positionWorld.x).div(2.5).add(seed.mul(13)),
    up = positionWorld.y.div(5.6),
    storey = floor(up),
    bay = floor(along),
    soft = fwidth(along).smoothstep(0.25, 0.8),
    softUp = fwidth(up).smoothstep(0.25, 0.8),
    frame = (v: THREE.Node<'float'>, a: number, b: number) =>
      v.smoothstep(a - 0.03, a + 0.03).sub(v.smoothstep(b - 0.03, b + 0.03)),
    wide = mix(frame(fract(along), 0.2, 0.8), float(0.6), soft),
    tall = mix(frame(fract(up), 0.22, 0.82), float(0.6), softUp),
    upright = normalWorld.y.abs().lessThan(0.5).select(1, 0),
    glass = wide.mul(tall).mul(upright),
    run = hash(storey.add(seed.mul(977))).mul(2.9),
    room = floor(bay.add(run).div(hash(seed.mul(31)).mul(2).add(1.6))),
    key = room
      .add(storey.mul(131))
      .add(floor(seed.mul(9973)))
      .add(side.select(57, 0)),
    on = hash(key.add(4096)),
    lit = on.smoothstep(0.55, 0.56),
    power = hash(key.add(8192)).pow(2).mul(1.3).add(0.12),
    /* a curtain or blind pulled part way, and the head of the frame shading the pane */
    blind = mix(
      fract(up)
        .smoothstep(hash(key.add(77)).mul(0.5).add(0.35), 0.86)
        .mul(0.75)
        .oneMinus(),
      float(0.75),
      soft.max(softUp),
    ),
    inset = fract(up).smoothstep(0.68, 0.82).mul(0.55).oneMinus(),
    ledge = frame(fract(up.add(0.04)), 0.0, 0.1)
      .mul(upright)
      .mul(softUp.oneMinus()),
    shade = frame(fract(up.add(0.12)), 0.0, 0.08)
      .mul(upright)
      .mul(softUp.oneMinus()),
    tint = mix(vec3(1, 0.62, 0.3), vec3(0.72, 0.82, 1), hash(key.add(12288)).smoothstep(0.78, 0.8)),
    wall = mix(color(0x8b7263), color(0x8e8f8c), hash(seed.mul(71))).mul(hash(seed.mul(17)).mul(0.5).add(0.65));
  const roofed = mix(
    wall.mul(grain(0.6).mul(0.2).add(1)).mul(streaks(0.7).mul(0.25).add(1)),
    color(0x4a4845),
    float(1).sub(upright),
  );
  m.colorNode = mix(
    roofed.mul(ledge.mul(0.55).add(1)).mul(shade.mul(0.4).oneMinus()),
    color(0x121a22).mul(inset),
    glass,
  );
  m.roughnessNode = mix(float(0.9), float(0.16), glass);
  const far = soft.max(softUp);
  m.emissiveNode = tint
    .mul(mix(lit.mul(power), float(0.24), far.mul(0.7)))
    .mul(glass)
    .mul(blind)
    .mul(1.8)
    /* the street throws its light up the lower floors */
    .add(vec3(1, 0.55, 0.25).mul(positionWorld.y.mul(-0.11).exp()).mul(0.09).mul(upright))
    .mul(LIVE.dark);
  return m;
}

/** the generator's mesh without what stands above `top`, its pinnacles, and on phones its smallest parts */
function cut(g: THREE.BufferGeometry, top: number, lean: boolean) {
  const p = g.attributes.position,
    part = g.attributes.partId,
    keep: number[] = [];
  let height = 0;
  for (let i = 0; i < p.count; i += 3) {
    const low = Math.min(p.getY(i), p.getY(i + 1), p.getY(i + 2)),
      id = part.getX(i);
    /* 3 is ornament, 5 the window units */
    if (low > top || (id === 3 && (lean || low > top - 4)) || (id === 5 && lean)) continue;
    keep.push(i, i + 1, i + 2);
    height = Math.max(height, p.getY(i), p.getY(i + 1), p.getY(i + 2));
  }
  const geometry = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) {
    const from = a as THREE.BufferAttribute,
      array = new Float32Array(keep.length * from.itemSize);
    keep.forEach((v, i) => {
      for (let j = 0; j < from.itemSize; j++) array[i * from.itemSize + j] = from.array[v * from.itemSize + j];
    });
    geometry.setAttribute(name, new THREE.BufferAttribute(array, from.itemSize));
  }
  geometry.computeBoundingSphere();
  return {geometry, height};
}

/** what stands on the roofs below him: plant with fans, stair heads, tanks on legs. Three drawings for all */
function clutter(world: World, lots: {x: number; z: number; w: number; d: number; h?: number}[], far: number[][]) {
  const random = makeRandom(3301),
    plant: THREE.Matrix4[] = [],
    heads: THREE.Matrix4[] = [],
    tanks: THREE.Matrix4[] = [],
    Q = new THREE.Quaternion(),
    put = (list: THREE.Matrix4[], x: number, y: number, z: number, s = 1) =>
      list.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), Q, new THREE.Vector3(s, s, s)));
  const roofs = [
    ...lots.map(l => [l.x, l.z, l.w, l.d, l.h! - 0.3]),
    ...far
      .filter(b => Math.abs(b[1] - world.focus.z) < (world.light ? 80 : 190))
      .map(b => [b[0], b[1], b[2], b[3], b[5]]),
  ];
  for (const [x, z, w, d, y] of roofs) {
    for (let i = 0; i < 2; i++)
      put(plant, x + random(-w * 0.28, w * 0.28), y, z + random(-d * 0.3, d * 0.3), random(0.7, 1.15));
    if (random() < 0.7) put(heads, x + random(-w * 0.2, w * 0.2), y, z + random(-d * 0.2, d * 0.2), random(0.8, 1.2));
    if (random() < 0.3) put(tanks, x + random(-w * 0.25, w * 0.25), y, z + random(-d * 0.25, d * 0.25));
  }
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) =>
      new THREE.BoxGeometry(w, h, d).translate(x, y, z),
    round = (a: number, b: number, h: number, x: number, y: number, z: number, n = 12) =>
      new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z),
    unit = mergeGeometries([
      box(2.2, 1, 1.4, 0, 0.62, 0),
      box(2.4, 0.12, 1.6, 0, 0.06, 0),
      round(0.45, 0.45, 0.14, -0.5, 1.18, 0),
      round(0.45, 0.45, 0.14, 0.55, 1.18, 0),
      box(0.5, 0.4, 0.5, 1.5, 0.2, 0),
      box(2.2, 0.16, 0.16, 2.2, 0.3, 0.4),
    ]),
    head = mergeGeometries([
      box(2.6, 2.2, 2.2, 0, 1.1, 0),
      box(2.9, 0.18, 2.5, 0, 2.28, 0),
      box(0.9, 1.6, 0.08, -0.4, 0.8, 1.13),
      box(0.14, 1.2, 0.14, 0.9, 2.9, -0.7),
    ]),
    tank = mergeGeometries([
      ...[-0.8, 0.8].flatMap(x => [-0.8, 0.8].map(z => box(0.14, 1.6, 0.14, x, 0.8, z))),
      round(1.2, 1.2, 2.2, 0, 2.7, 0, 16),
      round(1.24, 1.24, 0.1, 0, 2.1, 0, 16),
      round(1.24, 1.24, 0.1, 0, 3.3, 0, 16),
      round(0.1, 1.3, 0.55, 0, 4.07, 0, 16),
    ]);
  const drawn: THREE.InstancedMesh[] = [];
  for (const [geometry, list, base] of [
    [unit, plant, 0x6a7074],
    [head, heads, 0x6b5148],
    [tank, tanks, 0x4f3c2e],
  ] as const) {
    const mesh = new THREE.InstancedMesh(
      geometry,
      wetten(stone({base, rough: 0.65, metal: 0.25}), {porosity: 0.3}),
      list.length,
    );
    list.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.computeBoundingSphere();
    mesh.receiveShadow = true;
    world.scene.add(mesh);
    drawn.push(mesh);
  }
  return drawn;
}

/** a few lit signs with no names on them: bars and rings of light on the fronts that face the avenue */
function signs(world: World, boxes: number[][]) {
  const {scene, focus} = world,
    random = makeRandom(5099),
    fronts = boxes.filter(
      b => b[4] < 2 && Math.abs(b[0]) < 24 && b[1] < focus.z - 16 && b[1] > focus.z - 300 && b[5] > 14,
    );
  const hues = [0xff6a3d, 0x38d8c8, 0xffc24a, 0xff4d7a],
    geo = mergeGeometries([
      ...[0, 1, 2, 3].map(i => new THREE.BoxGeometry(0.2, 0.55, 0.75).translate(0, i * 0.95, 0)),
      new THREE.BoxGeometry(0.16, 4.1, 0.08).translate(0, 1.42, 0.6),
      new THREE.BoxGeometry(0.16, 4.1, 0.08).translate(0, 1.42, -0.6),
    ]),
    m = new THREE.MeshStandardNodeMaterial({color: 0x15171a, roughness: 0.4});
  m.emissiveNode = attribute<'vec3'>('aHue', 'vec3').mul(LIVE.dark.mul(3.2).add(0.04));
  const list = fronts.filter(() => random() < 0.45).slice(0, 14),
    hue = new Float32Array(list.length * 3),
    mesh = new THREE.InstancedMesh(geo, m, list.length),
    M = new THREE.Matrix4();
  list.forEach((b, i) => {
    new THREE.Color(hues[i % hues.length]).toArray(hue, i * 3);
    const side = Math.sign(b[0]);
    mesh.setMatrixAt(
      i,
      M.makeTranslation(b[0] - side * (b[2] / 2 + 0.3), random(5, Math.min(18, b[5] - 5)), b[1] + random(-4, 4)),
    );
  });
  geo.setAttribute('aHue', new THREE.InstancedBufferAttribute(hue, 3));
  mesh.computeBoundingSphere();
  scene.add(mesh);
}

/** lets the page answer between two heavy pieces of work */
export const pause = () => new Promise<void>(done => setTimeout(done));

export async function makeCity(world: World) {
  const {scene, camera, light, focus} = world;
  made ??= exact(light);
  await pause();
  const bare = world.bare;
  const {lots, boxes, roofs} = made;
  /* what the camera can see, with room to spare for a resize */
  const seeing = camera.clone();
  seeing.clearViewOffset();
  seeing.fov = 62;
  seeing.aspect = Math.max(camera.aspect, 1.9);
  seeing.far = 900;
  seeing.updateProjectionMatrix();
  seeing.updateMatrixWorld();
  const frustum = new THREE.Frustum().setFromProjectionMatrix(
      new THREE.Matrix4().multiplyMatrices(seeing.projectionMatrix, seeing.matrixWorldInverse),
    ),
    bounds = new THREE.Box3();
  const seen = (b: number[]) => {
    bounds.min.set(b[0] - b[2] / 2, b[4], b[1] - b[3] / 2);
    bounds.max.set(b[0] + b[2] / 2, b[5], b[1] + b[3] / 2);
    return frustum.intersectsBox(bounds);
  };
  const near = (b: number[]) => Math.hypot(b[0] - focus.x, b[1] - focus.z) < (light ? 26 : 62);

  /* his own building is built by the roof; the rest split by distance */
  const own = lots.find(l => l.own >= 0 && Math.abs(l.z - focus.z) < 8 && Math.abs(l.x - focus.x) < 10)!;
  const mine = (b: number[]) => b[0] === own.x && b[1] === own.z;
  const nearLots = lots.filter(l => l !== own && l.h && near([l.x, l.z]) && seen([l.x, l.z, l.w, l.d, GY, l.h]));
  const isNear = new Set(nearLots.map(l => `${l.x},${l.z}`));
  const far = boxes.filter(b => !mine(b) && !isNear.has(`${b[0]},${b[1]}`) && seen(b));

  /* near: the generator's towers, a limited set of shapes used again and again */
  const shapes = new Map<string, {geometry: THREE.BufferGeometry; height: number}>(),
    skins = (bare ? [] : WALLS).map(hex => {
      const m = createSkyscraperMaterial(uniform(new THREE.Color(hex)), {
        interiors: 'average',
        relief: false,
      }) as THREE.MeshStandardNodeMaterial;
      const glow = m.emissiveNode as THREE.Node<'vec3'>;
      const room = floor(attribute<'vec3'>('roomCenter', 'vec3').mul(2)).add(floor(modelPosition)),
        key = room.x.add(room.y.mul(57)).add(room.z.mul(131)).add(8192),
        pane = attribute<'float'>('partId', 'float').sub(4).abs().lessThan(0.5).select(1, 0),
        more = hash(key).smoothstep(0.66, 0.67),
        curtain = uv()
          .y.smoothstep(hash(key.add(9)).mul(0.6).add(0.3), 1)
          .mul(0.7)
          .oneMinus(),
        warm = mix(vec3(1, 0.6, 0.28), vec3(0.65, 0.78, 1), hash(key.add(5)).smoothstep(0.8, 0.82)),
        extra = warm
          .mul(more)
          .mul(curtain)
          .mul(pane)
          .mul(hash(key.add(3)).mul(0.5).add(0.15));
      m.emissiveNode = glow
        .mul(LIVE.dark.mul(1.5).add(0.015))
        .add(extra.mul(LIVE.dark))
        .add(vec3(1, 0.55, 0.25).mul(positionWorld.y.mul(-0.11).exp()).mul(0.06).mul(LIVE.dark));
      return wetten(m, {porosity: 0.7, runs: true});
    });
  const pick = makeRandom(2027),
    towerList: THREE.Mesh[] = [];
  for (const l of bare ? [] : nearLots) {
    await pause();
    const metres = (l.h! - GY) / METRE,
      bucket = Math.max(4, Math.round(metres / 5)),
      key = `${l.w},${bucket},${Math.floor(pick(2))}`;
    let shape = shapes.get(key);
    if (!shape) {
      const g = new SkyscraperGenerator({
        seed: 11 + shapes.size * 37,
        totalHeight: bucket * 5,
        footprint: {width: (l.w - 0.9) / METRE, depth: (l.d - 0.9) / METRE},
        floorHeight: 3.6,
        bayWidth: light ? 2.8 : 2.2,
        chamferWidth: 0.8,
        setbackDepth: 0.5,
      } as ConstructorParameters<typeof SkyscraperGenerator>[0]);
      const mesh = g.build() as unknown as THREE.Mesh;
      /* its pinnacles read as a row of white cones from above: everything over the parapet goes */
      shape = cut(mesh.geometry, Math.max(3, Math.round((bucket * 5) / 3.6)) * 3.6 + 1.1, light);
      shapes.set(key, shape);
    }
    const mesh = new THREE.Mesh(shape.geometry, skins[Math.floor(pick(skins.length))]);
    mesh.position.set(l.x, GY, l.z);
    mesh.scale.set(METRE, (l.h! - GY) / shape.height, METRE);
    mesh.receiveShadow = true;
    scene.add(mesh);
    towerList.push(mesh);
  }

  await pause();
  const extras = clutter(world, nearLots, far);

  /* far: instanced boxes */
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
    seeds = new Float32Array(far.map(b => b[6]));
  box.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
  const towers = new THREE.InstancedMesh(box, wetten(farMaterial(), {porosity: 0.6, runs: true}), far.length);
  const M = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    P = new THREE.Vector3(),
    S = new THREE.Vector3();
  /* the near buildings again as plain boxes, for the low level: the same program as the far ones, so no new shader */
  const twinBox = box.clone();
  twinBox.setAttribute(
    'aSeed',
    new THREE.InstancedBufferAttribute(new Float32Array(nearLots.map((_, i) => (i * 0.37) % 1)), 1),
  );
  const twins = new THREE.InstancedMesh(twinBox, towers.material, Math.max(1, nearLots.length));
  nearLots.forEach((l, i) =>
    twins.setMatrixAt(i, M.compose(P.set(l.x, GY, l.z), Q, S.set(l.w - 0.9, l.h! - GY, l.d - 0.9))),
  );
  twins.count = nearLots.length;
  twins.computeBoundingSphere();
  twins.visible = bare;
  scene.add(twins);
  far.forEach(([x, z, w, d, a, b], i) => towers.setMatrixAt(i, M.compose(P.set(x, a, z), Q, S.set(w, b - a, d))));
  towers.computeBoundingSphere();
  scene.add(towers);
  /* parapets, so their roofs do not end in a knife edge */
  const rims = new THREE.InstancedMesh(
    mergeGeometries([
      new THREE.BoxGeometry(1.03, 1, 0.04).translate(0, 0.5, 0.5),
      new THREE.BoxGeometry(1.03, 1, 0.04).translate(0, 0.5, -0.5),
      new THREE.BoxGeometry(0.035, 1, 1).translate(0.5, 0.5, 0),
      new THREE.BoxGeometry(0.035, 1, 1).translate(-0.5, 0.5, 0),
    ]),
    wetten(stone({base: 0x8f877b, scale: 0.5}), {porosity: 0.8}),
    far.length,
  );
  far.forEach(([x, z, w, d, , b], i) => rims.setMatrixAt(i, M.compose(P.set(x, b, z), Q, S.set(w, 0.7, d))));
  rims.computeBoundingSphere();
  scene.add(rims);

  signs(world, boxes);
  const traffic = makeStreet(world);
  return {
    roofs,
    own,
    traffic,
    twins,
    /** fewer things to draw, none of them needing a new shader */
    less(on: boolean) {
      const plain = on || bare;
      for (const m of towerList) m.visible = !plain;
      twins.visible = plain;
      for (const m of extras) m.visible = !on;
      rims.visible = !on;
      traffic(0, on ? 10 : 999);
    },
    counts: {near: nearLots.length, far: far.length},
  };
}

function makeStreet(world: World) {
  const {scene, lamps, focus, light} = world;
  const road = new THREE.MeshStandardNodeMaterial();
  {
    const x = positionWorld.x,
      z = positionWorld.z,
      line = (at: number, half: number) =>
        x
          .sub(at)
          .abs()
          .smoothstep(half, half + 0.08)
          .oneMinus(),
      dash = fract(z.div(7)).smoothstep(0.45, 0.5),
      lanes = line(-4.9, 0.09).add(line(4.9, 0.09)).mul(dash).add(line(-0.22, 0.08)).add(line(0.22, 0.08)),
      avenue = x.abs().lessThan(9.4).select(1, 0),
      crossing = fract(float(Z0).sub(z).div(BLOCK)).smoothstep(0.85, 0.855),
      zebra = fract(x.div(1.6))
        .smoothstep(0.45, 0.5)
        .mul(fract(float(Z0).sub(z).div(BLOCK)).smoothstep(0.835, 0.84).sub(crossing)),
      asphalt = color(0x23262b).mul(grain(0.35).mul(0.35).add(speck(6).mul(0.25)).add(1)),
      pave = color(0x5d5a55)
        .mul(speck(3).mul(0.1).add(1))
        .mul(fract(x.div(2)).smoothstep(0.02, 0.05).mul(0.25).add(0.75)),
      paint = lanes.add(zebra).mul(avenue).mul(speck(2.5).mul(0.3).add(0.7)).clamp(0, 1),
      walk = x.abs().greaterThan(10).and(x.abs().lessThan(14)).select(1, 0);
    road.colorNode = mix(mix(asphalt, color(0xb9b6a8), paint), pave, walk);
    road.roughnessNode = grain(0.8).mul(0.15).add(0.82);
    /* pools of lamp light on the ground after dark */
    const nz = fract(z.sub(2).div(27.4)).sub(0.5).mul(27.4),
      spill = x.abs().sub(8.4).pow2().add(nz.pow2()).mul(-0.045).exp();
    road.emissiveNode = color(0xffb15a).mul(spill.mul(0.55).add(0.012)).mul(LIVE.dark);
  }
  wetten(road, {porosity: 0.5, pools: true});
  const slab = (x0: number, x1: number, z0: number, z1: number, y: number, m: THREE.Material) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), m);
    mesh.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  };
  slab(-AVE, 320, -1200, 140, GY, road);
  slab(SHORE_X, -AVE, INLET[1], 140, GY, road);
  slab(SHORE_X, -AVE, -1200, INLET[0], GY, road);
  const water = new THREE.MeshStandardNodeMaterial({color: 0x0b1720, roughness: 0.12, metalness: 0.1});
  slab(-1400, SHORE_X, -1400, 600, -0.6, water);
  /* kerbs, broken at the cross streets */
  const kerb = wetten(stone({base: 0x8d8880}), {porosity: 0.8});
  const stones: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 8; k++)
    for (const side of [-1, 1])
      stones.push(new THREE.BoxGeometry(0.4, 0.3, 69).translate(side * 9.8, GY + 0.15, Z0 - (k + 6) * BLOCK - 34.5));
  scene.add(new THREE.Mesh(mergeGeometries(stones), kerb));

  /* streetlights: where the city has its lamps */
  const spots: [number, number][] = [];
  for (let z = 84; z > -960; z -= 13.7)
    for (const s of [-1, 1]) {
      if ((((Z0 - z) % BLOCK) + BLOCK) % BLOCK > 69) continue;
      if (s < 0 && z < INLET[1] && z > INLET[0]) continue;
      if (((z * 7) | 0) % 2) spots.push([s, z]);
    }
  const pole = mergeGeometries([
      new THREE.CylinderGeometry(0.1, 0.17, 6.6, 8).translate(0, 3.3, 0),
      new THREE.CylinderGeometry(0.06, 0.06, 2.3, 6).rotateZ(Math.PI / 2 + 0.12).translate(1.1, 6.66, 0),
      new THREE.BoxGeometry(0.9, 0.22, 0.42).translate(2.2, 6.75, 0),
    ]),
    lens = new THREE.BoxGeometry(0.6, 0.05, 0.3),
    bulb = new THREE.MeshStandardNodeMaterial({color: 0x222222});
  bulb.emissiveNode = color(0xffbe72).mul(LIVE.dark).mul(9).add(color(0x000000));
  const poles = new THREE.InstancedMesh(
      pole,
      new THREE.MeshStandardNodeMaterial({color: 0x2a3034, roughness: 0.45, metalness: 0.7}),
      spots.length,
    ),
    bulbs = new THREE.InstancedMesh(lens, bulb, spots.length);
  const M = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    P = new THREE.Vector3(),
    S = new THREE.Vector3(1, 1, 1),
    up = new THREE.Vector3(0, 1, 0);
  spots.forEach(([s, z], i) => {
    Q.setFromAxisAngle(up, s > 0 ? Math.PI : 0);
    poles.setMatrixAt(i, M.compose(P.set(s * 10.4, GY, z), Q, S));
    bulbs.setMatrixAt(i, M.compose(P.set(s * 10.4 - s * 2.2, GY + 6.62, z), Q, S));
    if (Math.abs(z - focus.z) < 90 && z < focus.z + 20)
      lamps.push({at: new THREE.Vector3(s * 8.2, GY + 6.6, z), color: new THREE.Color(0xffbe72)});
  });
  poles.computeBoundingSphere();
  bulbs.computeBoundingSphere();
  scene.add(poles, bulbs);

  /* cars with rounded bodies, head and tail lights */
  const rounded = (w: number, h: number, d: number, y: number, z: number) =>
      new RoundedBoxGeometry(w, h, d, 1, Math.min(0.28, h / 2.1)).translate(0, y, z),
    wheels = [-1, 1].flatMap(x =>
      [-1.35, 1.35].map(z =>
        new THREE.CylinderGeometry(0.38, 0.38, 0.28, 8).rotateZ(Math.PI / 2).translate(x * 0.86, 0.38, z),
      ),
    ),
    body = rounded(1.9, 0.7, 4.3, 0.72, 0),
    cab = rounded(1.66, 0.66, 2.2, 1.28, -0.2),
    lampGeo = (z: number) =>
      mergeGeometries([-0.6, 0.6].map(x => new THREE.BoxGeometry(0.36, 0.16, 0.06).translate(x, 0.8, z)));
  const count = light ? 18 : 60,
    paints = [0xd19a14, 0x7d8694, 0x8c2a22, 0x20242c, 0xc9c9c4],
    random = makeRandom(907),
    cars = Array.from({length: count}, () => {
      const lane = Math.floor(random(4));
      return {
        lane,
        z: focus.z + random(-520, 90),
        v: 6 + lane * 0.7 + random(1),
        paint: paints[Math.floor(random(paints.length))],
      };
    });
  const fleet = [
    new THREE.InstancedMesh(
      body,
      new THREE.MeshPhysicalNodeMaterial({roughness: 0.3, metalness: 0.45, clearcoat: 1, clearcoatRoughness: 0.08}),
      count,
    ),
    new THREE.InstancedMesh(
      cab,
      new THREE.MeshPhysicalNodeMaterial({color: 0x0c1016, roughness: 0.06, metalness: 0.5}),
      count,
    ),
    new THREE.InstancedMesh(
      mergeGeometries(wheels),
      new THREE.MeshStandardNodeMaterial({color: 0x0e0e10, roughness: 0.8}),
      count,
    ),
  ];
  const glow = (hex: number, k: number) => {
    const m = new THREE.MeshStandardNodeMaterial({color: 0x111111});
    m.emissiveNode = uniform(new THREE.Color(hex)).mul(LIVE.dark.mul(uniform(k)).add(0.02));
    return m;
  };
  fleet.push(
    new THREE.InstancedMesh(lampGeo(2.16), glow(0xfff0cc, 7), count),
    new THREE.InstancedMesh(lampGeo(-2.16), glow(0xff1a10, 4), count),
  );
  const tint = new THREE.Color();
  cars.forEach((c, i) => fleet[0].setColorAt(i, tint.set(c.paint)));
  for (const m of fleet) {
    m.frustumCulled = false;
    scene.add(m);
  }
  const lanes = [-7, -2.8, 2.8, 7];
  let shown = count;
  return (dt: number, most?: number) => {
    if (most !== undefined || dt < 0) shown = Math.min(count, most ?? count);
    for (const m of fleet) m.count = shown;
    cars.forEach((c, i) => {
      const way = c.lane < 2 ? 1 : -1;
      c.z += way * c.v * dt;
      if (c.z > focus.z + 90) c.z -= 610;
      if (c.z < focus.z - 520) c.z += 610;
      Q.setFromAxisAngle(up, way > 0 ? 0 : Math.PI);
      M.compose(P.set(lanes[c.lane], GY, c.z), Q, S);
      for (const m of fleet) m.setMatrixAt(i, M);
    });
    for (const m of fleet) m.instanceMatrix.needsUpdate = true;
  };
}
