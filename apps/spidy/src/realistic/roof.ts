/* his roof, nearest the camera: the ledge his hands and feet rest on, parapet, deck and what stands on it */
import * as THREE from 'three/webgpu';
import {color, float, fract, mix, normalize, normalViewGeometry, positionWorld, smoothstep, vec3} from 'three/tsl';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {bumpNormal} from 'three/examples/jsm/generators/city/CityGeneratorUtils.js';
import type {Lot} from '@/engine/city/layout';
import {GY} from '@/engine/city/layout';
import {LAYER, meanOf, onFaces} from '@/engine/city/maps';
import {LIVE, type World} from './world';
import {grain, speck, stone, streaks} from './noise';
import {wetten} from './rain/wet';

/** a bevelled block with bites out of its edges. Its top face stays exactly where it was */
export function chipped(w: number, h: number, d: number, bevel: number, bite: number, segments = 3) {
  const g = new RoundedBoxGeometry(w, h, d, segments, bevel),
    p = g.attributes.position,
    v = new THREE.Vector3();
  const hash = (x: number, y: number, z: number) => {
    const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
    return s - Math.floor(s);
  };
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const ex = w / 2 - Math.abs(v.x),
      ey = h / 2 - Math.abs(v.y),
      ez = d / 2 - Math.abs(v.z),
      /* an edge is where two of the three faces are near */
      edge = [ex, ey, ez].sort((a, b) => a - b)[1];
    if (edge > bevel * 1.4) continue;
    const n = hash(Math.round(v.x * 9), Math.round(v.y * 9), Math.round(v.z * 9)),
      k = 1 - bite * Math.max(0, n - 0.62) * 2.6;
    if (ex < bevel * 1.4) v.x *= 1 - (1 - k) / (w / 2);
    if (ez < bevel * 1.4) v.z *= 1 - (1 - k) / (d / 2);
    if (ey < bevel * 1.4) v.y *= 1 - (1 - k) / (h / 2);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/** tar felt: lapped strips, stains, patches and grit */
function deck() {
  const m = new THREE.MeshStandardNodeMaterial(),
    x = positionWorld.x.add(grain(0.8).mul(0.05)),
    z = positionWorld.z.add(grain(0.9).mul(0.05)),
    lap = fract(z.div(2.3))
      .sub(0.5)
      .abs()
      .smoothstep(0.482, 0.5)
      .max(fract(x.div(4.6)).sub(0.5).abs().smoothstep(0.492, 0.5)),
    stain = grain(0.32).smoothstep(-0.05, 0.45),
    patch = grain(0.21).smoothstep(0.28, 0.34),
    grit = speck(22);
  let c = color(0x4a4744).mul(grit.mul(0.3).add(grain(1.6).mul(0.22)).add(1));
  c = mix(c, color(0x2a2724), stain.mul(0.65));
  c = mix(c, color(0x1c1b1b), patch.mul(0.8));
  const scan = onFaces(LAYER.felt);
  m.colorNode = mix(c, color(0x131212), lap.mul(0.8)).mul(scan.ratio);
  m.roughnessNode = float(0.9).sub(stain.mul(0.18)).sub(patch.mul(0.28)).sub(lap.mul(0.2)).add(grit.mul(0.06));
  m.normalNode = normalize(bumpNormal(grain(3).mul(0.008).add(lap.mul(0.018)).add(patch.mul(0.01))).add(scan.tilt));
  return {m, joint: lap.oneMinus()};
}

/** the red brick scan, for the stair hut and the walls under the roof */
function brick(base: number, windows: boolean) {
  const m = new THREE.MeshStandardNodeMaterial(),
    scan = onFaces(LAYER.red),
    across = positionWorld.x.add(positionWorld.z),
    joint = smoothstep(0.45, 0.72, scan.height).oneMinus();
  let c = mix(color(base), meanOf(float(LAYER.red)), 0.5)
    .mul(scan.ratio)
    .mul(scan.ao)
    .mul(streaks(1.1).mul(0.35).add(1));
  let rough: THREE.Node<'float'> = scan.rough;
  let glow: THREE.Node<'vec3'> = vec3(0, 0, 0);
  if (windows) {
    const u = across.div(2.6),
      v = positionWorld.y.sub(0.9).div(5.6),
      pane = fract(u)
        .sub(0.5)
        .abs()
        .lessThan(0.24)
        .and(fract(v).sub(0.5).abs().lessThan(0.27))
        .and(positionWorld.y.lessThan(23))
        .select(1, 0),
      key = u.floor().add(v.floor().mul(37)).mul(7.13).sin().mul(9341.7).fract(),
      lit = key.smoothstep(0.78, 0.79);
    c = mix(c, color(0x10161d), pane);
    rough = mix(rough, float(0.12), pane);
    glow = color(0xffa455).mul(pane).mul(lit).mul(key.sub(0.78).mul(4).add(0.2)).mul(LIVE.dark);
  }
  m.colorNode = c;
  m.roughnessNode = rough;
  m.emissiveNode = glow;
  m.normalNode = normalize(normalViewGeometry.add(scan.tilt.mul(1.15)));
  return {m, joint: joint.oneMinus()};
}

/** what never moves, drawn once for each material */
export function join(g: THREE.Group) {
  const by = new Map<THREE.Material, THREE.Mesh[]>();
  for (const o of g.children)
    if (o instanceof THREE.Mesh) {
      const m = o.material as THREE.Material;
      by.set(m, [...(by.get(m) ?? []), o]);
    }
  for (const [material, meshes] of by) {
    const parts = meshes.map(mesh => {
      mesh.updateMatrix();
      return (mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()).applyMatrix4(mesh.matrix);
    });
    const one = new THREE.Mesh(mergeGeometries(parts), material);
    one.castShadow = meshes.some(m => m.castShadow);
    one.receiveShadow = true;
    g.remove(...meshes);
    g.add(one);
  }
}

/** the roof's materials. `pools`: water also stands on the level faces of the stonework, as the whole site wants */
export function roofMaterials(pools = false) {
  /* the stonework: the concrete scan over its own paint */
  const dressed = (s: Parameters<typeof stone>[0]) => {
    const m = stone(s),
      scan = onFaces(LAYER.concrete);
    m.colorNode = (m.colorNode as THREE.Node<'vec3'>)
      .mul(mix(vec3(1), scan.ratio, 0.45))
      .mul(mix(float(1), scan.ao, 0.6));
    m.normalNode = normalize((m.normalNode as THREE.Node<'vec3'>).add(scan.tilt));
    return m;
  };
  const felt = deck(),
    hutBrick = brick(0x8a5844, false),
    /* hollows a stride across: the noise the rain fills puddles by is far broader than anything on a roof */
    hollow = grain(0.55).add(0.62).clamp(0, 1),
    mineral = (s: Parameters<typeof stone>[0], porosity: number, runs = false) =>
      wetten(dressed(s), {porosity, pools, runs: runs && !pools, height: pools ? hollow : undefined}),
    lens = new THREE.MeshStandardNodeMaterial({color: 0x777777, roughness: 0.3});
  lens.emissiveNode = color(0xffc27a).mul(LIVE.dark).mul(7);
  return {
    concrete: mineral({base: 0x9b958a, dirt: 0x4b453b, rough: 0.8, bump: pools ? 0.008 : 0.014, scale: 1.4}, 0.9),
    old: mineral({base: 0x7d776c, dirt: 0x39352e, rough: 0.86, scale: 1.1}, 1),
    coping: mineral({base: 0xa8a194, dirt: 0x555044, rough: 0.72}, 0.7, true),
    tar: wetten(felt.m, {porosity: 0.45, pools: true, height: pools ? felt.joint.min(hollow) : felt.joint}),
    hutWall: wetten(hutBrick.m, {porosity: 0.8, runs: true, height: hutBrick.joint}),
    zinc: new THREE.MeshStandardNodeMaterial({color: 0x8b9094, roughness: 0.42, metalness: 0.85}),
    paint: wetten(stone({base: 0xb9b8b0, dirt: 0x6b5c48, rough: 0.5, metal: 0.2, bump: 0.002}), {
      porosity: 0.05,
      runs: true,
    }),
    iron: new THREE.MeshStandardNodeMaterial({color: 0x23282b, roughness: 0.5, metalness: 0.7}),
    rubber: new THREE.MeshStandardNodeMaterial({color: 0x0c0c0d, roughness: 0.55}),
    door: wetten(stone({base: 0x2f5255, dirt: 0x2a2018, rough: 0.45, metal: 0.3, bump: 0.002}), {
      porosity: 0.1,
      runs: true,
    }),
    lens,
  };
}
export type RoofMaterials = ReturnType<typeof roofMaterials>;

type At = [number, number, number];

/** what puts parts into `g`. `round`: segments of a rounded edge */
export function roofBuilder(g: THREE.Group, M: RoofMaterials, round = 2) {
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, yy: number, z: number, shadow = true) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, yy, z);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    g.add(mesh);
    return mesh;
  };
  const box = (w: number, h: number, d: number, m: THREE.Material, x: number, yy: number, z: number, r = 0.03) =>
    add(new RoundedBoxGeometry(w, h, d, round, Math.min(r, w / 2.2, h / 2.2, d / 2.2)), m, x, yy, z);
  const tube = (points: At[], r: number, m: THREE.Material, along = 8, around = 6) =>
    add(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(
          points.map(p => new THREE.Vector3(...p)),
          false,
          'catmullrom',
          0.25,
        ),
        points.length * along,
        r,
        around,
      ),
      m,
      0,
      0,
      0,
    );
  return {g, M, add, box, tube};
}
export type RoofBuilder = ReturnType<typeof roofBuilder>;

/** a parapet with its coping stones, from one corner to the next. `y` is the deck */
export function parapet(
  {M, add, box}: RoofBuilder,
  y: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
  seg = 3,
) {
  const length = Math.hypot(bx - ax, bz - az),
    across = Math.abs(bx - ax) > Math.abs(bz - az),
    n = Math.max(1, Math.round(length / 1.9));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n,
      x = ax + (bx - ax) * t,
      z = az + (bz - az) * t,
      len = length / n;
    box(across ? len : 0.34, 0.34, across ? 0.34 : len, M.old, x, y + 0.17, z);
    add(
      chipped(across ? len - 0.035 : 0.56, 0.13, across ? 0.56 : len - 0.035, 0.035, 0.05, seg),
      M.coping,
      x,
      y + 0.405,
      z,
    );
  }
}

/** the ledge he rests on: its top is half a unit over the deck */
export function ledgeBlock({M, add}: RoofBuilder, fx: number, y: number, fz: number, seg = 8) {
  add(chipped(2.6, 0.5, 2.6, 0.07, 0.11, seg), M.concrete, fx, y + 0.25, fz);
  add(chipped(2.92, 0.3, 2.92, 0.05, 0.09, Math.min(seg, 5)), M.coping, fx, y - 0.15, fz);
}

/** the brick stair hut with its door and lamp, standing on the deck at y. Returns where the lamp throws from */
export function stairHut({M, add, box}: RoofBuilder, hx: number, y: number, hz: number) {
  box(3.6, 3.5, 3, M.hutWall, hx, y + 1.75, hz, 0.02);
  box(4, 0.22, 3.4, M.coping, hx, y + 3.6, hz);
  box(1.35, 2.5, 0.1, M.iron, hx - 0.7, y + 1.25, hz + 1.51);
  box(1.14, 2.36, 0.1, M.door, hx - 0.7, y + 1.2, hz + 1.55);
  box(0.09, 0.05, 0.09, M.zinc, hx - 0.27, y + 1.15, hz + 1.63);
  box(1.5, 0.16, 0.6, M.old, hx - 0.7, y + 0.08, hz + 1.8);
  box(0.42, 0.14, 0.3, M.iron, hx - 0.7, y + 2.84, hz + 1.64);
  add(new THREE.SphereGeometry(0.11, 10, 8), M.lens, hx - 0.7, y + 2.72, hz + 1.7, false);
  return new THREE.Vector3(hx - 0.7, y + 2.6, hz + 2.1);
}

/** an air conditioner with louvres and a fan guard */
export function airUnit({M, add, box}: RoofBuilder, ax: number, y: number, az: number) {
  for (const s of [-0.75, 0.75]) box(0.14, 0.16, 1, M.iron, ax + s, y + 0.08, az);
  box(2, 1.15, 0.85, M.paint, ax, y + 0.74, az, 0.07);
  for (let i = 0; i < 11; i++) {
    const slat = box(1.05, 0.035, 0.07, M.zinc, ax + 0.36, y + 0.3 + i * 0.085, az + 0.45, 0.012);
    slat.rotation.x = 0.55;
  }
  add(new THREE.CircleGeometry(0.4, 24), M.rubber, ax - 0.48, y + 0.76, az + 0.432);
  for (const r of [0.42, 0.3, 0.19, 0.08])
    add(new THREE.TorusGeometry(r, 0.012, 5, 24), M.iron, ax - 0.48, y + 0.76, az + 0.46);
  for (let i = 0; i < 4; i++)
    box(0.84, 0.022, 0.022, M.iron, ax - 0.48, y + 0.76, az + 0.465).rotation.z = (i * Math.PI) / 4;
}

/** a gooseneck vent */
export function gooseneck({M, add, box}: RoofBuilder, vx: number, y: number, vz: number, tall: number) {
  add(new THREE.CylinderGeometry(0.17, 0.17, tall, 16), M.zinc, vx, y + tall / 2, vz);
  add(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 16), M.iron, vx, y + 0.025, vz);
  add(new THREE.TorusGeometry(0.175, 0.025, 6, 16).rotateX(Math.PI / 2), M.zinc, vx, y + tall * 0.6, vz);
  add(new THREE.ConeGeometry(0.34, 0.2, 16), M.zinc, vx, y + tall + 0.22, vz);
  for (const s of [-0.1, 0.1]) box(0.03, 0.2, 0.03, M.iron, vx + s, y + tall + 0.06, vz);
}

/** a turbine vent. Returns the part that turns */
export function turbine({g, M, add}: RoofBuilder, x: number, y: number, z: number) {
  const spin = new THREE.Group();
  spin.position.set(x, y + 0.85, z);
  g.add(spin);
  add(new THREE.CylinderGeometry(0.22, 0.3, 0.6, 16), M.zinc, x, y + 0.3, z);
  const fins = mergeGeometries(
    Array.from({length: 18}, (_, i) =>
      new THREE.BoxGeometry(0.025, 0.42, 0.14)
        .rotateY(0.7)
        .translate(0, 0, 0.36)
        .rotateY((i / 18) * Math.PI * 2),
    ),
  );
  spin.add(
    new THREE.Mesh(fins, M.zinc),
    new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 6, 0, Math.PI * 2, 0, 0.75).translate(0, -0.08, 0), M.zinc),
  );
  return spin;
}

/** a drain with its grate */
export function drain({M, add, box}: RoofBuilder, x: number, y: number, z: number) {
  add(new THREE.CircleGeometry(0.3, 20).rotateX(-Math.PI / 2), M.rubber, x, y + 0.006, z, false);
  add(new THREE.TorusGeometry(0.3, 0.035, 6, 24).rotateX(Math.PI / 2), M.iron, x, y + 0.02, z);
  for (let i = -3; i <= 3; i++)
    box(0.035, 0.03, 2 * Math.sqrt(0.09 - (i * 0.08) ** 2), M.iron, x + i * 0.08, y + 0.022, z, 0.008);
}

/** an antenna mast */
export function mast({M, add, box}: RoofBuilder, x: number, y: number, z: number) {
  add(new THREE.CylinderGeometry(0.03, 0.05, 4.2, 8), M.iron, x, y + 2.1, z);
  for (const [dy, len] of [
    [3.9, 1.1],
    [3.5, 0.9],
    [3.1, 0.7],
  ])
    box(len!, 0.025, 0.025, M.zinc, x, y + dy!, z, 0.008);
}

/** what runs over the deck behind him, set out from where he is: the unit's pipe and a run of pipe on saddles, vents,
    cables to the hut, a junction box and loose offcuts. `west` is the deck's near edge */
export function services(
  B: RoofBuilder,
  fx: number,
  y: number,
  fz: number,
  west: number,
  along = 8,
  /** where the hut and the air unit stand, and how far back the pipe runs, all from him */
  {hut = [4.7, -6.6], unit = [3.6, -2.6], run = -5.6} = {},
) {
  const {M, add, box, tube} = B,
    hx = fx + hut[0]!,
    hz = fz + hut[1]!,
    ax = fx + unit[0]!,
    az = fz + unit[1]!;
  airUnit(B, ax, y, az);
  tube(
    [
      [ax + 1, y + 0.6, az],
      [ax + 1.35, y + 0.5, az],
      [ax + 1.4, y + 0.07, az - 0.4],
      [hx - 1.6, y + 0.07, hz + 1.7],
      [hx - 1.6, y + 0.5, hz + 1.52],
    ],
    0.045,
    M.rubber,
    along,
  );
  tube(
    [
      [west + 0.7, y + 0.22, fz + run],
      [fx + 2, y + 0.22, fz + run],
      [fx + 4, y + 0.22, fz + run],
      [fx + 4.2, y + 0.22, fz + run + 0.8],
      [fx + 4.2, y + 0.22, az - 0.6],
    ],
    0.11,
    M.zinc,
    along,
  );
  for (let x = west + 1.2; x < fx + 4; x += 1.7) box(0.14, 0.14, 0.42, M.old, x, y + 0.07, fz + run);
  gooseneck(B, fx + 0.6, y, fz - 4.3, 1.1);
  gooseneck(B, fx + 1.45, y, fz - 4.5, 0.8);
  tube(
    [
      [west + 0.4, y + 0.5, fz - 1.9],
      [west + 0.9, y + 0.03, fz - 2.2],
      [fx + 0.4, y + 0.03, fz - 1.9],
      [fx + 2.2, y + 0.03, fz - 2.5],
      [hx - 1.4, y + 0.04, hz + 1.8],
      [hx - 1.45, y + 2.6, hz + 1.56],
      [hx - 0.9, y + 2.85, hz + 1.56],
    ],
    0.028,
    M.rubber,
    along,
    5,
  );
  tube(
    [
      [west + 0.9, y + 0.03, fz - 2.45],
      [fx + 1, y + 0.03, fz - 2.15],
      [fx + 3, y + 0.03, fz - 1.6],
      [fx + 4.9, y + 0.05, fz - 1.4],
    ],
    0.02,
    M.rubber,
    along,
    5,
  );
  box(0.5, 0.34, 0.3, M.paint, fx + 1.9, y + 0.17, fz - 2.9);
  for (const [dx, dz, ry] of [
    [2.3, 0.3, 0.4],
    [2.55, 0.55, -0.3],
    [1.7, -0.9, 1.2],
  ])
    box(0.34, 0.09, 0.17, M.old, fx + dx!, y + 0.045, fz + dz!).rotation.y = ry!;
  add(new THREE.CylinderGeometry(0.02, 0.02, 0.2, 6), M.iron, ax + 1.2, y + 0.1, az);
}

export function makeRoof(world: World, lot: Lot) {
  const {scene, edges, lamps, focus} = world,
    [fx, fz] = [focus.x, focus.z],
    y = focus.y - 0.5,
    g = new THREE.Group();
  scene.add(g);
  const M = roofMaterials(),
    B = roofBuilder(g, M),
    {add} = B;
  const edge = (a: At, b: At) => edges.push({from: new THREE.Vector3(...a), to: new THREE.Vector3(...b)});

  /* the building under it */
  const below = brick(0x7a4a3a, true),
    walls = wetten(below.m, {porosity: 0.8, runs: true, height: below.joint}),
    h = y - 0.3 - GY;
  add(new THREE.BoxGeometry(lot.w - 0.3, h, lot.d - 0.3), walls, lot.x, GY + h / 2, lot.z);
  add(new THREE.BoxGeometry(lot.w + 0.4, 0.34, lot.d + 0.4), M.coping, lot.x, y - 0.47, lot.z);
  add(new THREE.BoxGeometry(lot.w, 0.3, lot.d), M.tar, lot.x, y - 0.15, lot.z);

  /* parapet and its coping stones */
  const x0 = lot.x - lot.w / 2,
    x1 = lot.x + lot.w / 2,
    z0 = lot.z - lot.d / 2,
    z1 = lot.z + lot.d / 2,
    run = (ax: number, az: number, bx: number, bz: number) => {
      parapet(B, y, ax, az, bx, bz);
      edge([ax, y + 0.33, az], [bx, y + 0.33, bz]);
    };
  run(x0, z1, x0, fz + 1.5);
  run(x0, fz - 1.5, x0, z0);
  run(x1, z0, x1, z1);
  run(x0, z0, x1, z0);
  run(x0, z1, x1, z1);

  /* the ledge: top at his feet */
  ledgeBlock(B, fx, y, fz);
  const top = focus.y;
  edge([fx - 1.3, top - 0.02, fz + 1.3], [fx + 1.3, top - 0.02, fz + 1.3]);
  edge([fx - 1.3, top - 0.02, fz - 1.3], [fx - 1.3, top - 0.02, fz + 1.3]);
  edge([fx - 1.45, y - 0.3, fz + 1.46], [fx + 1.45, y - 0.3, fz + 1.46]);

  /* stair hut with its door and lamp, behind him to the right */
  const hx = fx + 4.7,
    hz = fz - 6.6,
    lampAt = stairHut(B, hx, y, hz);
  edge([hx - 2, y + 3.5, hz + 1.7], [hx + 2, y + 3.5, hz + 1.7]);
  edge([hx - 2, y + 3.5, hz - 1.7], [hx - 2, y + 3.5, hz + 1.7]);
  const doorLamp = new THREE.PointLight(0xffb46a, 0, 14, 1.6);
  doorLamp.position.copy(lampAt);
  g.add(doorLamp);
  lamps.push({at: doorLamp.position.clone(), color: new THREE.Color(0xffb46a)});

  services(B, fx, y, fz, x0);
  const spin = turbine(B, fx + 4.9, y, fz - 1.2);
  drain(B, fx + 2, y, fz + 1.7);
  mast(B, x1 - 6.5, y, z0 + 0.8);

  join(g);
  const casters: THREE.Object3D[] = [];
  g.traverse(o => {
    if (o.castShadow) casters.push(o);
  });

  return {
    /** at the low level only he throws a shadow */
    less(on: boolean) {
      for (const o of casters) o.castShadow = !on;
    },
    update(t: number, wind: number) {
      spin.rotation.y = t * (0.6 + wind);
      doorLamp.intensity = LIVE.dark.value * 34;
    },
  };
}
