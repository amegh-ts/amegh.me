/* physical paint in place of the cel paint. One small set of node graphs is shared by every material, so there are
   few programs to compile: what differs rides on ordinary material properties. No ink outlines */
import * as THREE from 'three/webgpu';
import {
  positionViewDirection,
  normalView,
  abs,
  diffuseColor,
  dot,
  float,
  floor,
  fract,
  instanceIndex,
  materialColor,
  materialRoughness,
  max,
  mix,
  positionGeometry,
  positionLocal,
  positionWorld,
  sin,
  smoothstep,
  step,
  texture,
  uniform,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import {reduced} from '@/app/store';
import {air} from '@/engine/sky/wind';
import {PLAIN} from '@/engine/core/grade';
import {live, NOISE} from '@/engine/core/shared';

export const PAL = {
  ink: 0x0d0b1a,
  red: 0xe8690f,
  redD: 0x8f3a06,
  blue: 0x4a2a66,
  blueD: 0x2c1840,
  yellow: 0xffd23f,
  paper: 0xfff5e1,
  web: 0xf7f9ff,
  sense: 0x38d8ff,
};
/* a uniform has a `value`, so the modules that write here need no change */
export const NIGHT_RIM = uniform(0);
export const DIM = {value: new THREE.Color(1, 1, 1)};

/** what a thing is made of, for those who know better than its colour does */
export type Surface = 'metal' | 'wood' | 'fabric' | 'glass' | 'stone' | 'paint' | 'skin';
export interface ToonLook extends THREE.MeshStandardMaterialParameters {
  /** kept for the old callers: physical light needs no drawn edge */ rim?: number;
  rimColor?: THREE.ColorRepresentation;
  gradientMap?: THREE.Texture | null;
  surface?: Surface;
}
const SURFACES: Record<Surface, [roughness: number, metalness: number]> = {
  metal: [0.38, 0.85],
  wood: [0.72, 0],
  fabric: [0.88, 0],
  glass: [0.08, 0],
  stone: [0.86, 0],
  paint: [0.5, 0],
  skin: [0.55, 0],
};

function guess(color: THREE.Color): Surface {
  const {h, s, l} = color.getHSL({h: 0, s: 0, l: 0}, THREE.SRGBColorSpace);
  if (s < 0.18 && l < 0.4) return 'metal';
  if (h > 0.03 && h < 0.12 && l < 0.45) return 'wood';
  if (s > 0.55) return 'paint';
  return 'stone';
}

/* every existing check asks for the old type's name */
class Paint extends THREE.MeshStandardNodeMaterial {
  static get type() {
    return 'MeshToonMaterial';
  }
}

/* fine grain, the same graph for all: unevenness in colour and shine. From the shape itself, so nothing swims */
const grainAt = vec2(positionGeometry.x.add(positionGeometry.z.mul(0.61)), positionGeometry.y.add(positionGeometry.z));
const grain = texture(NOISE, grainAt.mul(0.37));
const shade = grain.r.sub(0.5).mul(0.16).add(grain.g.sub(0.5).mul(0.1)).add(1);
const paint = vec4(materialColor as unknown as THREE.Node<'vec4'>);
/* no real paint is quite as pure as a number */
const toned = mix(vec3(dot(paint.rgb, vec3(0.21, 0.72, 0.07))), paint.rgb, 0.88);
const COLOR = vec4(toned.mul(shade), paint.a);
/* what stands still and is made of stone or concrete has stains, damp patches and grit from where it is in the city */
const broad = texture(NOISE, positionWorld.xz.add(positionWorld.y.mul(0.37)).mul(0.11)),
  grit = texture(NOISE, positionWorld.xz.add(positionWorld.y.mul(0.83)).mul(0.9)),
  worn = broad.a.sub(0.5).mul(0.55).add(broad.r.sub(0.5).mul(0.25)).add(grit.g.sub(0.5).mul(0.35)).add(1),
  STONE = vec4(toned.mul(worn), paint.a);
const ROUGH = materialRoughness.add(grain.a.sub(0.5).mul(0.22)).add(broad.g.sub(0.5).mul(0.2)).clamp(0.05, 1);
/* paint, metal and wood are rubbed through in small places, mostly where grain and weather agree */
const rubbed = smoothstep(0.7, 0.86, grit.r.add(grain.g.sub(0.5).mul(0.4))),
  WORN = vec4(mix(toned.mul(shade), toned.mul(0.55).add(0.05), rubbed.mul(0.45)), paint.a);
/* cloth catches the light along its turning edges */
const grazing = abs(normalView.dot(positionViewDirection)).oneMinus().pow(3),
  SHEEN = vec4(toned.mul(shade).mul(grazing.mul(0.8).add(1)), paint.a);

export function toon(color: THREE.ColorRepresentation, o: ToonLook = {}) {
  const {rim: _rim, rimColor: _rimColor, gradientMap: _map, surface, ...rest} = o;
  const m = new Paint();
  m.setValues({color, ...rest});
  const made = surface ?? (o.map ? 'paint' : guess(m.color));
  const [roughness, metalness] = SURFACES[made];
  if (o.roughness === undefined) m.roughness = roughness;
  if (o.metalness === undefined) m.metalness = metalness;
  /* none at all would count as another kind of material, with a program of its own */
  m.metalness ||= 1e-4;
  m.envMapIntensity = surface === 'glass' ? 1.4 : 1;
  if (PLAIN) return m as never;
  m.colorNode =
    made === 'stone'
      ? STONE
      : made === 'fabric'
        ? SHEEN
        : made === 'metal' || made === 'wood' || made === 'paint'
          ? o.map
            ? COLOR
            : WORN
          : COLOR;
  m.roughnessNode = ROUGH;
  return m as unknown as THREE.MeshToonMaterial;
}

/* trees give to the wind: feet planted, the top moves most */
const GIVE = {uAir: uniform(new THREE.Vector4()), uGive: uniform(1)};
live.before.add(() => void GIVE.uAir.value.set(air.x, air.y, air.z, air.w));
const bent = (() => {
  const s = GIVE.uAir.z,
    t = GIVE.uAir.w,
    own = instanceIndex.toFloat().mul(2.39),
    lean = s.mul(s.mul(0.3).add(0.1)).add(s.mul(0.11).mul(sin(t.mul(1.3).add(own)))),
    swing = s.mul(0.05).mul(sin(t.mul(1.9).add(own.mul(1.7)))),
    shiver = sin(
      vec2(t.mul(6.3), t.mul(5.4))
        .add(own)
        .add(dot(positionGeometry, vec3(3.1, 2.3, 4.7))),
    )
      .mul(s)
      .mul(s)
      .mul(0.045),
    d = GIVE.uAir.xy.mul(lean).add(vec2(GIVE.uAir.y.negate(), GIVE.uAir.x).mul(swing)).add(shiver),
    up = smoothstep(1, 4.4, positionGeometry.y).mul(GIVE.uGive);
  return positionLocal.add(vec3(d.x, 0, d.y).mul(up));
})();

/** a painted tree that sways, with no other change to its look. Its foot is at y 0 */
export function swaying<M extends THREE.Material>(m: M) {
  GIVE.uGive.value = reduced ? 0 : 1;
  (m as unknown as THREE.MeshStandardNodeMaterial).positionNode = bent;
  return m;
}

/* what the season does to leaves, set by engine/sky/season */
export const LEAF = {uLeaf: uniform(new THREE.Color(0x3f8f52)), uLeafMix: uniform(0), uBloom: uniform(0)};
const LUM = vec3(0.3, 0.56, 0.14);
/** green turns with the season; wood and stone stay. `kind` under .7 may flower */
function season(street: boolean) {
  const leaf = LEAF.uLeaf as unknown as THREE.Node<'vec3'>,
    c = diffuseColor.rgb,
    green = step(c.r.mul(1.08), c.g),
    k = dot(c, LUM)
      .div(max(dot(leaf, LUM), 0.01))
      .clamp(0.55, 1.6);
  let out = mix(c, leaf.mul(k), LEAF.uLeafMix);
  if (street) {
    const kind = fract(sin(instanceIndex.toFloat().mul(78.23).add(12.99)).mul(43758.5)),
      clump = step(0.35, fract(sin(dot(floor(positionGeometry.mul(2.6)), vec3(12.9, 78.2, 37.7))).mul(43758.5))),
      flower = mix(vec3(0.64, 0.01, 0.003), vec3(1, 0.5, 0.003), step(0.4, kind));
    out = mix(out, flower.mul(k.mul(0.4).add(0.8)), step(kind, 0.7).mul(LEAF.uBloom).mul(clump.mul(0.65).add(0.35)));
  }
  return vec4(mix(c, out, green), diffuseColor.a);
}

export function foliage<M extends THREE.Material>(m: M) {
  const node = m as unknown as THREE.MeshStandardNodeMaterial,
    street = m.type === 'MeshToonMaterial';
  if (!node.isNodeMaterial) return m;
  const own = node.setupDiffuseColor.bind(node);
  node.setupDiffuseColor = (builder: THREE.NodeBuilder) => {
    own(builder);
    /* a crown is leaves, not a lump: ragged holes through anything green, and no two patches alike */
    const at = positionGeometry.xy.add(positionGeometry.z.mul(0.73)),
      leaves = texture(NOISE, at.mul(0.9)).g,
      clumps = texture(NOISE, at.mul(0.23)).a;
    const green = diffuseColor.r.mul(1.08).lessThan(diffuseColor.g);
    green.and(leaves.add(clumps.sub(0.5).mul(0.5)).lessThan(0.42)).discard();
    const out = season(street);
    diffuseColor.assign(
      vec4(out.rgb.mul(mix(float(1), leaves.mul(1.3).add(0.3), step(diffuseColor.r, diffuseColor.g))), out.a),
    );
  };
  node.side = THREE.DoubleSide;
  node.customProgramCacheKey = () => (street ? 'foliage-street' : 'foliage');
  node.userData.leaf = 1;
  if (street) swaying(m);
  return m;
}
export const flat = (color: number, o = {}) => new THREE.MeshBasicMaterial({color, ...o});

export const inkK = {value: 0.0025};
export const INK_HAZE = {uHaze: {value: new THREE.Color()}, uHazeD: {value: 0}};
const inks = new Map<string, THREE.MeshBasicMaterial>();
/** outlines are gone: an invisible material is never put on the list of things to draw */
export function inkMat(width = 1, color = PAL.ink) {
  const key = width + '_' + color;
  let m = inks.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({visible: false});
    m.userData.ink = {width, color};
    inks.set(key, m);
  }
  return m;
}
