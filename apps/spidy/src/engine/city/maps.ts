/* the scanned surfaces as two texture arrays, so that another material costs no other binding. Until they are in,
   everything shows their average colour, smooth; they are waited for before the first picture (see core/warm), and
   should they come later they ease in. Not a swap itself */
import * as THREE from 'three/webgpu';
import {
  abs,
  cameraPosition,
  cameraViewMatrix,
  cameraWorldMatrix,
  dFdx,
  dFdy,
  float,
  floor,
  fract,
  length,
  mix,
  normalViewGeometry,
  normalize,
  positionWorld,
  sin,
  smoothstep,
  step,
  texture,
  uniform,
  uniformArray,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import {live} from '@/engine/core/shared';
import {LAYERS, MEAN, mapSize, wallData} from '@/engine/lib/wallFiles';

type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;
type V3 = THREE.Node<'vec3'>;

/** the layers, in the order pack.py writes them */
export const LAYER = {red: 0, tan: 1, stone: 2, concrete: 3, plaster: 4, asphalt: 5, pavers: 6, felt: 7} as const;
/** what one tile covers, in units of the city (about 1.7 to a metre) */
export const TILE = [1.4, 1.7, 4.6, 7.7, 6.8, 5.1, 3.4, 12];
/* courses of brick in a tile, and where in a course the mortar lies */
const COURSES = {count: [14, 16], joint: [0.15, 0.11]};

/** 0 before the pictures are in, 1 once they are */
export const shown = uniform(0);

/** how long the first picture waits for them */
const PATIENCE = 6000;

function array(size: number) {
  const t = new THREE.DataArrayTexture(new Uint8Array(size * size * 4 * LAYERS), size, size, LAYERS);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
let made: {colour: THREE.DataArrayTexture; surface: THREE.DataArrayTexture} | null = null;
function arrays() {
  if (made) return made;
  const size = mapSize();
  made = {colour: array(size), surface: array(size)};
  made.colour.colorSpace = THREE.SRGBColorSpace;
  return made;
}

let coming: Promise<void> | undefined,
  late = false;
/** resolves when the pictures are on the card, or when they have been waited for long enough */
export function mapsIn(): Promise<void> {
  coming ??= wallData().then(
    data => {
      const t = arrays();
      /* handed over, not copied: they are the size the arrays were made at */
      t.colour.image.data = data.colour;
      t.surface.image.data = data.surface;
      for (const one of [t.colour, t.surface]) {
        one.needsUpdate = true;
        live.renderer?.initTexture(one);
      }
      if (!late) return void (shown.value = 1);
      let before = performance.now();
      const ease = () => {
        const now = performance.now();
        shown.value = Math.min(1, shown.value + (now - before) / 1500);
        before = now;
        if (shown.value === 1) live.before.delete(ease);
      };
      live.before.add(ease);
    },
    (e: unknown) => console.warn('wall textures', e),
  );
  let timer: ReturnType<typeof setTimeout>;
  return Promise.race([
    coming,
    new Promise<void>(
      done =>
        (timer = setTimeout(() => {
          late = true;
          done();
        }, PATIENCE)),
    ),
  ]).then(() => clearTimeout(timer));
}

let means: ReturnType<typeof uniformArray<'vec3'>> | null = null;
/** the average colour of a layer, linear */
export function meanOf(layer: F): V3 {
  means ??= uniformArray<'vec3'>(
    MEAN.map(m => new THREE.Vector3(...m)),
    'vec3',
  );
  return means.element(layer.add(0.5).toInt()) as unknown as V3;
}

export interface Sample {
  /** the colour over the layer's average: 1 is average */ ratio: V3;
  /** the normal's lean along u and up the picture, faded with distance */ lean: V2;
  rough: F;
  /** 1 open, less in a joint */ ao: F;
  /** 0.8 the face, less in a joint */ height: F;
}

/** every course of brick slides along by its own amount, cut in the mortar: so small a tile would otherwise be seen
    over and over */
function slid(layer: F, uv: V2): V2 {
  const tan = step(0.5, layer),
    courses = mix(float(COURSES.count[0]!), float(COURSES.count[1]!), tan),
    row = floor(uv.y.mul(courses).sub(mix(float(COURSES.joint[0]!), float(COURSES.joint[1]!), tan))),
    brick = step(layer, 1.5);
  return uv.add(vec2(fract(sin(row.mul(12.9898)).mul(43758.5453)).mul(brick), 0));
}

/** one look into a layer. `gradients` for a surface whose layer changes from one pixel to the next */
export function sample(layer: F, uv: V2, gradients?: [V2, V2]): Sample {
  const t = arrays(),
    /* taken before the courses slide: a jump in the address must not be read as a far-off look */
    [across, down] = gradients ?? [dFdx(uv), dFdy(uv)],
    where = slid(layer, uv),
    at = (map: THREE.Texture) =>
      texture(map, where).depth(layer.add(0.5).toInt()).grad(across, down) as unknown as THREE.Node<'vec4'>,
    colour = at(t.colour),
    surface = at(t.surface),
    /* far off the relief is finer than a pixel and only sparkles */
    fade = mix(float(1), float(0.3), smoothstep(35, 160, length(positionWorld.sub(cameraPosition)))).mul(shown);
  return {
    ratio: mix(vec3(1), colour.rgb.div(meanOf(layer)).min(2.2), shown),
    lean: surface.rg.mul(2).sub(1).mul(fade),
    rough: mix(float(0.88), surface.b, shown),
    ao: mix(float(1), surface.a, shown),
    height: mix(float(0.8), colour.a, shown),
  };
}

/** for boxes that may be turned: the layer laid on whichever way each face looks, in the world. `normal` is in view
    space, ready for a material */
export function onFaces(layer: number, tile = TILE[layer]!) {
  const n = normalize(cameraWorldMatrix.mul(vec4(normalViewGeometry, 0)).xyz),
    level = step(0.6, abs(n.y)),
    along = vec3(n.z, 0, n.x.negate()).add(vec3(level.mul(0.001), 0, 0)),
    right = normalize(mix(along, vec3(1, 0, 0), level)),
    up = mix(vec3(0, 1, 0), vec3(0, 0, -1), level),
    uv = vec2(positionWorld.dot(right), positionWorld.dot(up).negate()).div(tile),
    one = sample(float(layer), uv),
    tilt = right.mul(one.lean.x).add(up.mul(one.lean.y));
  return {
    ...one,
    /** to be added to a view space normal */
    tilt: cameraViewMatrix.mul(vec4(tilt, 0)).xyz,
  };
}
