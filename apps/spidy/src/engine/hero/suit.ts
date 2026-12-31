/* the site's own hero dressed in physical materials. suit.base.ts builds the skinned parts, here they get their surfaces,
   and his dhoti becomes cloth that hangs by itself (drape.ts) */
import {NARROW} from '@/engine/lib/props';
import * as THREE from 'three/webgpu';
import {
  attribute,
  color,
  float,
  fwidth,
  mix,
  normalLocal,
  normalWorld,
  positionGeometry,
  positionViewDirection,
  sin,
  texture,
  transformNormalToView,
  uniform,
  uv,
  vec2,
  vec4,
} from 'three/tsl';
import {bumpNormal} from 'three/examples/jsm/generators/city/CityGeneratorUtils.js';
import {dress as cut, loadKit as load, type Kit} from '@/engine/hero/suit.base';
import {U} from '@/engine/sky/uniforms';
import {makeDrape, type Drape} from '@/engine/hero/drape';
import {LENS, lens} from '@/engine/hero/lens';
import {wetten} from '@/realistic/rain';
import {PLAIN} from '@/engine/core/grade';
import {live, NOISE} from '@/engine/core/shared';

export type {Kit};

export async function loadKit(small = false): Promise<Kit> {
  const kit = await load(small);
  for (const t of [kit.skin, kit.cloth, kit.mask]) t.colorSpace = THREE.SRGBColorSpace;
  for (const t of [kit.skinRelief, kit.clothRelief, kit.maskRelief, kit.hair]) if (t) t.colorSpace = THREE.NoColorSpace;
  return kit;
}

/** signed distance to that outline, worked out once into a small picture: sixteen edges walked for each pixel, twice,
    made the mask's program the largest in the site */
const WIDE = 0.12,
  LOW = LENS.low,
  HIGH = LENS.high,
  ACROSS = 256,
  DOWN = 320;
function eyeField() {
  const rim = lens(),
    data = new Uint16Array(ACROSS * DOWN);
  for (let j = 0; j < DOWN; j++) {
    const py = LOW + ((j + 0.5) / DOWN) * (HIGH - LOW);
    for (let i = 0; i < ACROSS; i++) {
      const px = ((i + 0.5) / ACROSS) * WIDE;
      let near = Infinity,
        inside = false;
      for (let k = 0, last = rim.length - 1; k < rim.length; last = k++) {
        const [x, y] = rim[k]!,
          [ox, oy] = rim[last]!,
          ex = ox - x,
          ey = oy - y,
          wx = px - x,
          wy = py - y,
          t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey)));
        near = Math.min(near, (wx - ex * t) ** 2 + (wy - ey * t) ** 2);
        if (y > py !== oy > py && px < (ex / ey) * wy + x) inside = !inside;
      }
      data[j * ACROSS + i] = THREE.DataUtils.toHalfFloat((inside ? -1 : 1) * Math.sqrt(near) - 0.0012);
    }
  }
  const t = new THREE.DataTexture(data, ACROSS, DOWN, THREE.RedFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
let field: THREE.DataTexture | null = null;
const eye = (p: THREE.Node<'vec2'>) =>
  texture((field ??= eyeField()), vec2(p.x.div(WIDE), p.y.sub(LOW).div(HIGH - LOW))).level(float(0)).r;

/* cloth takes less light where it folds under, and its dye is never flat */
const dye = (scale: number) =>
  texture(
    NOISE,
    vec2(positionGeometry.x.add(positionGeometry.z.mul(0.7)), positionGeometry.y.add(positionGeometry.z)).mul(scale),
  );
const worn = () =>
  normalWorld.y
    .smoothstep(-0.8, 0.5)
    .mul(0.3)
    .add(0.7)
    .mul(dye(0.6).r.mul(0.3).add(0.85))
    .mul(dye(3.4).g.mul(0.24).add(0.88));
/** a fine knit, fading out before it gets smaller than a pixel, on top of the relief of the picture: raised webs and
    embroidery */
const RELIEF = 0.0011;
function threads(relief?: THREE.Texture) {
  const p = positionGeometry.mul(2600),
    far = fwidth(positionGeometry.x.add(positionGeometry.y).add(positionGeometry.z))
      .mul(2600)
      .smoothstep(0.5, 1.6)
      .oneMinus(),
    knit = sin(p.x.add(p.z)).mul(sin(p.y)).mul(0.00012).mul(far);
  return bumpNormal(relief ? texture(relief).r.mul(RELIEF).add(knit) : knit);
}
/** after dark a film lights him a little, warm from the street */
const night = uniform(0);

interface Cloth {
  relief?: THREE.Texture;
  side?: THREE.Side;
  /** dull cloth or a taut, slightly shiny suit */ rough: number;
  sheen: number;
}
/** how much of a point is gold thread */
const golden = (relief?: THREE.Texture) => (relief ? texture(relief).g.smoothstep(0.35, 0.75) : float(0));
function fabric(map: THREE.Texture, {relief, side = THREE.FrontSide, rough, sheen}: Cloth) {
  const m = new THREE.MeshPhysicalNodeMaterial({side});
  if (PLAIN) {
    const p = new THREE.MeshStandardNodeMaterial({side, roughness: rough}),
      c = texture(map).rgb.pow(1.08);
    p.colorNode = c;
    p.emissiveNode = c.mul(night);
    return p as THREE.MeshPhysicalNodeMaterial;
  }
  const gold = golden(relief),
    base = texture(map).rgb.pow(1.08).mul(worn());
  m.colorNode = mix(base, base.mul(1.25), gold);
  m.roughnessNode = mix(float(rough), float(0.36), gold);
  /* zari is metal wound round silk: half of each */
  m.metalnessNode = gold.mul(0.72);
  m.sheen = sheen;
  m.sheenRoughness = 0.5;
  m.sheenColor = new THREE.Color(0x6d4a63);
  m.specularIntensity = 0.45;
  m.normalNode = threads(relief);
  m.emissiveNode = base.mul(night);
  return m;
}

/** his hair: strips with strands painted on them and nothing in between. uv.y runs from root to tip; past STRIPS lies
    the headband. Strands shine across, not along, so the light lies on them as a soft band */
const STRIPS = 0.93;
function locks(map?: THREE.Texture) {
  const m = new THREE.MeshPhysicalNodeMaterial({side: THREE.DoubleSide}),
    at = uv(),
    band = at.y.greaterThan(0.95).select(1, 0),
    strip = at.y.lessThan(STRIPS).select(float(1), float(0)),
    strand = map ? texture(map) : vec4(0.4, 1, 0.5, 1),
    root = at.y.smoothstep(0, 0.3).mul(0.55).add(0.45).mul(attribute('normal', 'vec3').length().min(1)),
    hair = mix(color(0x040306), color(0x5d4262), strand.r.pow(1.35)).mul(root),
    cloth = mix(color(0x174f86), color(0x2f7fba), at.y.smoothstep(0.958, 0.972)).mul(dye(5).r.mul(0.4).add(0.8));
  m.colorNode = vec4(mix(hair, cloth, band), mix(float(1), strand.g, strip));
  m.alphaTest = 0.42;
  if (PLAIN) {
    m.normalNode = transformNormalToView(normalLocal).normalize();
    m.roughness = 0.6;
    return m;
  }
  m.roughnessNode = mix(mix(float(0.58), float(0.34), strand.r), float(0.8), band);
  m.anisotropyNode = vec2(0.85, 0).mul(band.oneMinus());
  m.specularIntensityNode = mix(strand.r.mul(1.5).add(0.1).min(1).mul(root), float(0.45), band);
  m.specularColor = new THREE.Color(0xcdb4de);
  /* the strips are lit as the round of his head, whichever side of one is seen. Those at its edge that face away are
     turned to us a little, or they glare */
  const out = transformNormalToView(normalLocal).normalize();
  m.normalNode = out
    .add(positionViewDirection.mul(out.dot(positionViewDirection).oneMinus().sub(0.75).max(0)))
    .normalize();
  return m;
}

/** what his shadow is drawn from is on a layer of its own: the sun's camera looks at it, the picture's does not */
/* not 1, which the site has for its fine things */
const SHADOW_ONLY = 29;
/** points this close, carried by the same bone, are one in the shadow: under a texel of the shadow map */
const COARSE = 0.03;

/** his casting parts as one coarse skin: seventy thousand triangles were drawn a second time only for a shape a few
    hundred shadow texels tall */
function shadowSkin(parts: THREE.SkinnedMesh[]) {
  const position: number[] = [],
    index: number[] = [],
    weight: number[] = [],
    out: number[] = [],
    one = new Map<string, number>();
  for (const {geometry} of parts) {
    const at = geometry.attributes.position!,
      bones = geometry.attributes.skinIndex!,
      shares = geometry.attributes.skinWeight!,
      to: number[] = [];
    for (let i = 0; i < at.count; i++) {
      const key = `${Math.round(at.getX(i) / COARSE)},${Math.round(at.getY(i) / COARSE)},${Math.round(
        at.getZ(i) / COARSE,
      )},${bones.getX(i)}`;
      let n = one.get(key);
      if (n === undefined) {
        one.set(key, (n = position.length / 3));
        position.push(at.getX(i), at.getY(i), at.getZ(i));
        index.push(bones.getX(i), bones.getY(i), bones.getZ(i), bones.getW(i));
        weight.push(shares.getX(i), shares.getY(i), shares.getZ(i), shares.getW(i));
      }
      to.push(n);
    }
    const {index: faces} = geometry,
      count = faces ? faces.count : at.count;
    for (let t = 0; t < count; t += 3) {
      const [a, b, c] = [0, 1, 2].map(k => to[faces ? faces.getX(t + k) : t + k]!) as [number, number, number];
      if (a !== b && b !== c && c !== a) out.push(a, b, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(index, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weight, 4));
  g.setIndex(out);
  g.computeVertexNormals();
  return g;
}

/** swaps the casting of his parts for one coarse copy on the same bones */
function castCoarsely(parts: THREE.SkinnedMesh[], root: THREE.Object3D) {
  const casting = parts.filter(o => o.castShadow);
  if (!casting.length) return;
  const proxy = new THREE.SkinnedMesh(shadowSkin(casting), new THREE.MeshBasicNodeMaterial({side: THREE.DoubleSide}));
  proxy.bind(casting[0]!.skeleton, casting[0]!.bindMatrix);
  proxy.name = 'shadow-skin';
  proxy.layers.set(SHADOW_ONLY);
  proxy.castShadow = true;
  proxy.frustumCulled = casting[0]!.frustumCulled;
  proxy.userData.noRainMap = true;
  root.add(proxy);
  for (const o of casting) o.castShadow = false;
  /* the sun's camera looks at what the picture's does, and at this */
  let sun: THREE.DirectionalLight | undefined;
  live.before.add(() => {
    sun ??= live.scene?.children.find(o => (o as THREE.DirectionalLight).isDirectionalLight) as
      THREE.DirectionalLight | undefined;
    if (sun && live.camera) sun.shadow.camera.layers.mask = live.camera.layers.mask | (1 << SHADOW_ONLY);
  });
}

export function dress(kit: Kit, bones: Record<string, THREE.Object3D>, root: THREE.Object3D) {
  const before = new Set(root.children);
  const {flex} = cut(kit, bones, root);
  const added = root.children.filter(o => !before.has(o)) as THREE.SkinnedMesh[];

  const mood = uniform(0);
  const mask = fabric(kit.mask, {relief: kit.maskRelief, rough: 0.6, sheen: 0.35});
  {
    const face = attribute<'vec3'>('face', 'vec3'),
      q = vec2(face.x.abs(), face.y),
      c = vec2(...LENS.middle),
      a = vec2(...LENS.slant).normalize(),
      b = vec2(a.y.negate(), a.x),
      d = q.sub(c),
      k = mood.lessThan(0).select(mood.mul(0.5).add(1), mood.mul(0.2).add(1)),
      open = c.add(a.mul(d.dot(a))).add(b.mul(d.dot(b).div(k))),
      o = eye(q),
      e = eye(open),
      w = fwidth(o).max(0.0002),
      on = face.z.greaterThan(0.5).and(face.y.greaterThan(LENS.low)).and(face.y.lessThan(LENS.high)).select(1, 0),
      black = color(new THREE.Color(0.004, 0.006, 0.024)),
      white = color(0xdfe4ea),
      ring = o.sub(LENS.rim).smoothstep(w.negate(), w).oneMinus().mul(on),
      glass = e.smoothstep(w.negate(), w).oneMinus().mul(on),
      base = mask.colorNode as THREE.Node<'vec3'>,
      gold = golden(kit.maskRelief).mul(ring.oneMinus()).mul(glass.oneMinus());
    mask.colorNode = mix(mix(base, black, ring), white, glass);
    mask.roughnessNode = mix(mix(float(0.6), float(0.36), gold), float(0.16), glass);
    mask.metalnessNode = gold.mul(0.72);
    mask.emissiveNode = mix(base.mul(night), white.mul(night).mul(1.6), glass);
  }
  const mats: Record<string, THREE.Material> = {
    mask,
    body: fabric(kit.skin, {relief: kit.skinRelief, rough: 0.6, sheen: 0.35}),
    cloth: fabric(kit.cloth, {relief: kit.clothRelief, side: THREE.DoubleSide, rough: 0.78, sheen: 0.6}),
    gold: new THREE.MeshPhysicalNodeMaterial({color: 0xe0a640, metalness: 1, roughness: 0.28}),
    hair: locks(kit.hair),
  };
  if (!PLAIN) for (const k of ['mask', 'body', 'cloth']) wetten(mats[k] as THREE.MeshPhysicalNodeMaterial, {porosity: 0.6});
  /* the original adds each part followed by its ink outline, in the order of the parts */
  const names = Object.keys(kit.parts);
  added.forEach((o, i) => {
    if (i % 2) return root.remove(o);
    o.material = mats[names[i / 2]!]!;
    o.receiveShadow = true;
    /* on a phone the hair and the trinkets lie inside his own shadow's outline at that map size */
    o.castShadow = !(NARROW && (names[i / 2] === 'gold' || names[i / 2] === 'hair'));
    o.userData.part = names[i / 2];
    /* or the rain's map keeps a dry patch of his shape */
    o.userData.noRainMap = true;
    o.onBeforeRender = () => void (night.value = U.uDarkness.value * 0.09);
  });
  const kept = added.filter((_, i) => i % 2 === 0);
  /* the cloth leaves his skeleton: it is told each frame where it hangs */
  const cloth = kept.find(o => o.userData.part === 'cloth'),
    cut_ = kit.parts.cloth;
  let drape: Drape | undefined;
  if (cloth && cut_.far !== undefined && cut_.kind !== undefined) {
    const loose = new THREE.Mesh(cloth.geometry, cloth.material);
    Object.assign(loose, {
      castShadow: true,
      receiveShadow: true,
      frustumCulled: false,
      onBeforeRender: cloth.onBeforeRender,
    });
    Object.assign(loose.userData, cloth.userData);
    /* what is said of skinned meshes elsewhere holds for it too: the sea mirrors it, and nothing is laid on it */
    loose.userData.mirrored = true;
    loose.raycast = () => {};
    root.remove(cloth);
    root.add(loose);
    drape = makeDrape(
      cloth.geometry,
      {
        far: new Uint8Array(kit.data, kit.base + cut_.far, cut_.n),
        kind: new Uint8Array(kit.data, kit.base + cut_.kind, cut_.n),
      },
      kit.names,
      kit.rest,
      bones,
      root,
      NARROW,
    );
  }
  castCoarsely(
    kept.filter(o => !drape || o !== cloth),
    root,
  );
  return {
    drape,
    flex,
    mood(m: number) {
      mood.value = Math.max(-1, Math.min(1, m));
    },
  };
}
