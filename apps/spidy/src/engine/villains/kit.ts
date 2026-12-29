import {NARROW} from '@/engine/lib/props';
/* what the things at the three stops are made of. Not a swap: nothing in the site has this path.
   One node graph for every worn surface, so there are very few programs: what differs is carried in uniforms */
import * as THREE from 'three/webgpu';
import type {Node} from 'three/webgpu';
import {
  abs,
  dot,
  faceDirection,
  float,
  materialColor,
  materialMetalness,
  materialReference,
  materialRoughness,
  mix,
  normalGeometry,
  normalLocal,
  positionGeometry,
  positionWorld,
  sin,
  smoothstep,
  texture,
  transformNormalToView,
  uniform,
  vec3,
  vec4,
} from 'three/tsl';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {U} from '@/engine/sky/uniforms';
import {WATER} from '@/engine/sky/water';
import {live} from '@/engine/core/shared';

/* ---- tiling detail: r,g the slope of a small relief, b its grain, a broad patches ---- */
function detail() {
  const size = 256,
    data = new Uint8Array(size * size * 4);
  let seed = 4321;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const lattice = (cells: number) => {
    const v = Array.from({length: cells * cells}, rnd);
    return (i: number, j: number) => {
      const x = (i / size) * cells,
        y = (j / size) * cells,
        xi = Math.floor(x),
        yi = Math.floor(y),
        fx = (x - xi) * (x - xi) * (3 - 2 * (x - xi)),
        fy = (y - yi) * (y - yi) * (3 - 2 * (y - yi)),
        at = (a: number, b: number) => v[(((b % cells) + cells) % cells) * cells + (((a % cells) + cells) % cells)]!,
        top = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * fx,
        low = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * fx;
      return top + (low - top) * fy;
    };
  };
  const a = lattice(32),
    b = lattice(64),
    c = lattice(128),
    d = lattice(5),
    e = lattice(13),
    height = new Float32Array(size * size);
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) height[j * size + i] = a(i, j) * 0.5 + b(i, j) * 0.32 + c(i, j) * 0.18;
  const h = (i: number, j: number) => height[((j + size) % size) * size + ((i + size) % size)]!;
  const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const k = (j * size + i) * 4;
      data[k] = byte(0.5 + (h(i + 1, j) - h(i - 1, j)) * 3.2);
      data[k + 1] = byte(0.5 + (h(i, j + 1) - h(i, j - 1)) * 3.2);
      data[k + 2] = byte((h(i, j) - 0.5) * 1.5 + 0.5);
      data[k + 3] = byte((d(i, j) * 0.62 + e(i, j) * 0.38 - 0.5) * 1.6 + 0.5);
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
export const DETAIL = detail();

/* what the weather and the water do, one set for all */
export const SKY = {
  wet: uniform(0),
  night: uniform(0),
  /** sunlight that can throw caustics */ sun: uniform(0),
  time: uniform(0),
};
live.before.add(() => {
  SKY.wet.value = Math.min(1, U.uRain.value * 2.2);
  SKY.night.value = U.uNight.value * U.uDarkness.value;
  SKY.sun.value = (1 - SKY.night.value) * (1 - Math.min(1, U.uCover.value)) * (1 - Math.min(1, U.uRain.value));
  SKY.time.value = WATER.uSeaTime.value;
});

export interface Worn extends THREE.MeshStandardMaterialParameters {
  /** repeats of the detail per unit, along x, y, z: unequal numbers draw grain or brushing */
  grain?: [number, number, number];
  /** depth of the small relief */ bump?: number;
  /** light and dark in the colour */ vary?: number;
  /** unevenness of the shine */ patchy?: number;
  /** share of the surface gone to the second colour */ wear?: number;
  wearColor?: number;
  /** roughness and metalness where worn */ wearRough?: number;
  wearMetal?: number;
  /** how much it darkens and shines when rained on */ porous?: number;
  /** water stands this high in the world: darkened and overgrown below, and light off the water plays above */
  tide?: number;
}

class Surface extends THREE.MeshStandardNodeMaterial {
  /* shadows, seasons and far copies ask for the old type's name */
  static get type() {
    return 'MeshToonMaterial';
  }
}

/* what a surface says of itself is read off the material (`userData.look`), not written into its nodes: every material
   then has the same nodes, and the engine builds the program once. With uniforms of its own each material was built
   anew, 5 to 10 ms of a computer's time and many times that of a weak phone's, mostly while he was swinging */
const looks = <T extends 'float' | 'vec3'>(name: string, type: T) =>
  materialReference(`userData.look.${name}`, type) as unknown as Node<T>;
export const asked = {
  number: (name: string) => looks(name, 'float'),
  three: (name: string) => looks(name, 'vec3'),
};
export const three = (x: number, y: number, z: number) => ({x, y, z});

function graph() {
  const scale = asked.three('grain'),
    p = positionGeometry.mul(scale),
    n0 = abs(normalGeometry),
    n4 = n0.mul(n0).mul(n0.mul(n0)),
    w = n4.div(n4.x.add(n4.y).add(n4.z).add(1e-4)),
    tx = texture(DETAIL, p.zy),
    ty = texture(DETAIL, p.xz),
    tz = texture(DETAIL, p.xy),
    val = tx.mul(w.x).add(ty.mul(w.y)).add(tz.mul(w.z));
  const slope = (t: typeof tx) => t.rg.sub(0.5);
  const grad = vec3(0, slope(tx).y, slope(tx).x)
    .mul(w.x)
    .add(vec3(slope(ty).x, 0, slope(ty).y).mul(w.y))
    .add(vec3(slope(tz).x, slope(tz).y, 0).mul(w.z));
  const depth = asked.number('bump'),
    wearing = asked.number('wear'),
    vary = asked.number('vary'),
    patchy = asked.number('patchy'),
    other = asked.three('wearColor'),
    soak = asked.number('porous'),
    level = asked.number('tide');
  /* patches of wear, ragged at the edge by the grain */
  const gone = smoothstep(
    float(1).sub(wearing),
    float(1.18).sub(wearing),
    val.a.mul(0.75).add(val.b.mul(0.35)).sub(0.03),
  ).mul(smoothstep(0, 0.02, wearing));
  const above = positionWorld.y.sub(level),
    under = smoothstep(0, 0.45, above.add(val.a.sub(0.5).mul(0.5))).oneMinus(),
    wet = SKY.wet.mul(soak);
  let col: Node<'vec3'> = vec3(materialColor as unknown as Node<'vec3'>).mul(val.b.sub(0.5).mul(vary.mul(2)).add(1));
  col = mix(col, other.mul(val.b.mul(0.8).add(0.6)), gone);
  col = col.mul(wet.mul(-0.38).add(1));
  /* weed and soak at the waterline */
  col = mix(col, vec3(0.018, 0.028, 0.012), under.mul(0.82));
  const rough = materialRoughness.add(val.b.sub(0.5).mul(patchy.mul(2))).add(val.a.sub(0.5).mul(patchy));
  /* a net of light thrown up off the moving water */
  const at = positionWorld.xz.add(positionWorld.y),
    t = SKY.time,
    a = texture(DETAIL, at.mul(0.19).add(t.mul(0.021))).a,
    b = texture(DETAIL, at.mul(0.23).sub(t.mul(0.017))).a,
    net = smoothstep(0, 0.12, abs(a.sub(b))).oneMinus(),
    reach = smoothstep(0.1, 1.7, above)
      .oneMinus()
      .mul(under.oneMinus())
      .mul(sin(above.mul(3).add(1)).mul(0.2).add(0.8));
  return {
    color: vec4(col, 1),
    rough: mix(mix(rough, asked.number('wearRough'), gone), float(0.14), wet.max(under).mul(0.7)).clamp(0.05, 1),
    metal: mix(materialMetalness, asked.number('wearMetal'), gone),
    normal: transformNormalToView(normalLocal.sub(grad.mul(depth.add(gone.mul(0.3)))))
      .normalize()
      .mul(faceDirection),
    glints: vec3(0.5, 0.75, 0.7).mul(net.mul(reach).mul(SKY.sun).mul(0.32)),
  };
}
let shared: ReturnType<typeof graph> | undefined;

/** physical paint with relief, wear and weather */
export function worn(color: number, o: Worn = {}) {
  const {
    grain = [1.4, 1.4, 1.4],
    bump = 0.35,
    vary = 0.22,
    patchy = 0.22,
    wear = 0,
    wearColor = 0x5a3320,
    wearRough = 0.9,
    wearMetal = 0.1,
    porous = 0.5,
    tide,
    ...rest
  } = o;
  const m = new Surface(),
    of = (shared ??= graph()),
    rust = new THREE.Color(wearColor);
  m.setValues({color, roughness: 0.6, metalness: 0, ...rest});
  /* none at all would count as another kind of material, with a program of its own */
  m.metalness ||= 1e-4;
  /* welding keeps parts of this paint together instead of pouring them into the plain one */
  m.userData.worn = true;
  m.userData.look = {
    grain: three(...grain),
    bump,
    vary,
    patchy,
    wear,
    wearColor: three(rust.r, rust.g, rust.b),
    wearRough,
    wearMetal,
    porous,
    tide: tide ?? -1e4,
  };
  m.colorNode = of.color;
  m.roughnessNode = of.rough;
  m.metalnessNode = of.metal;
  m.normalNode = of.normal;
  if (tide !== undefined) m.emissiveNode = of.glints;
  return m as unknown as THREE.MeshToonMaterial & THREE.MeshStandardNodeMaterial;
}

/* ---- light thrown by a live wire on whatever is near: set each frame, and dies away when it is not ---- */
export const SPARK = {at: uniform(new THREE.Vector3()), power: uniform(0)};
live.before.add(() => void (SPARK.power.value *= 0.85));
export const sparkLight = () => {
  const d = positionWorld.sub(SPARK.at);
  return vec3(1, 0.62, 0.16).mul(SPARK.power.div(dot(d, d).mul(0.9).add(1)));
};

/* ---- shapes ---- */

/** a box with its edges taken off, so that they catch the light */
export const rounded = (w: number, h: number, d: number, r = 0.02, seg = 2) =>
  new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3));

/** one colour on every point */
export function tinted(geo: THREE.BufferGeometry, color: number | THREE.Color) {
  const c = color instanceof THREE.Color ? color : new THREE.Color(color),
    n = geo.attributes.position!.count,
    a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}

/** many shapes as one: position, normal, uv and colour */
export function fused(list: THREE.BufferGeometry[]) {
  const flat = list.map(g => {
    const out = g.index ? g.toNonIndexed() : g;
    for (const name of Object.keys(out.attributes))
      if (!['position', 'normal', 'uv', 'color'].includes(name)) out.deleteAttribute(name);
    if (!out.attributes.color) tinted(out, 0xffffff);
    if (!out.attributes.uv)
      out.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(out.attributes.position!.count * 2), 2));
    return out;
  });
  const whole = mergeGeometries(flat)!;
  flat.forEach(g => g.dispose());
  return whole;
}

/** a laid rope: three strands wound about a path */
export function rope(path: THREE.Curve<THREE.Vector3>, radius: number, turns = 7, seg = 0) {
  const long = path.getLength(),
    steps = seg || Math.max(12, Math.ceil(long * turns * (NARROW ? 2.6 : 3.4))),
    frames = path.computeFrenetFrames(steps, false),
    strands = [0, 1, 2].map(k => {
      const pts = Array.from({length: steps + 1}, (_, i) => {
        const a = (i / steps) * long * turns + (k * Math.PI * 2) / 3;
        return path
          .getPointAt(i / steps)
          .addScaledVector(frames.normals[i]!, Math.cos(a) * radius * 0.5)
          .addScaledVector(frames.binormals[i]!, Math.sin(a) * radius * 0.5);
      });
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), steps, radius * 0.62, 4);
    });
  return fused(strands);
}

/** puts a mesh in a place, throwing and catching shadows */
export function put(geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
