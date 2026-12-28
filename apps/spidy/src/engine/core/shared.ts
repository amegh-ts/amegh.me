/* what the swaps share. Not a swap itself: nothing in the site has this path */
import * as THREE from 'three/webgpu';
import {float, uniform} from 'three/tsl';

/** filled in by the stage and the finishing pass, read by sky, rain and warm-up */
export type Tier = 'full' | 'medium' | 'low' | 'still';

export const live = {
  /** the device level: see engine/core/quality */
  tier: 'full' as Tier,
  renderer: null as THREE.WebGPURenderer | null,
  scene: null as THREE.Scene | null,
  camera: null as THREE.PerspectiveCamera | null,
  /** what the scene is drawn into: programs must be compiled for its format */
  target: null as THREE.RenderTarget | null,
  /** where the site's own light is aimed, which is where he is */
  focus: new THREE.Vector3(),
  /** the picture of the cover is standing in: the opening web must not then cover what is already seen */
  stilled: false,
  /** calm visitors: nothing sways */
  calm: false,
  /** where the door lamps of the stair huts throw from: the roofs fill it, the stage lights the nearest */
  huts: [] as THREE.Vector3[],
  /** builds and waits for what a first picture needs beyond the scene itself: see engine/core/post */
  prepare: null as null | (() => Promise<void>),
  /** he stands or hangs at a stop and nothing is asked of him: the time for work that would hold up a flight */
  resting: false,
  /** work done once a frame, before the scene is drawn */
  before: new Set<() => void>(),
  /** work that needs a started renderer, before anything is compiled */
  ready: new Set<() => void>(),
};

/** the site authors its colours as they should look on screen: the new engine works in linear light */
export function linear(out: THREE.Color, shown: THREE.Color) {
  return out.copy(shown).convertSRGBToLinear();
}

/** a uniform that mirrors a colour of the site, converted each frame */
export function mirror(shown: {value: THREE.Color}) {
  const u = uniform(new THREE.Color());
  live.before.add(() => void linear(u.value, shown.value));
  return u;
}

/* one tiling noise picture: r broad, g fine grain, b thin lines, a middle patches */
function noise() {
  const size = 256,
    data = new Uint8Array(size * size * 4);
  let seed = 12345;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  [8, 64, 24, 32].forEach((cells, channel) => {
    const v = Array.from({length: cells * cells}, rnd),
      at = (x: number, y: number) => v[(y % cells) * cells + (x % cells)]!;
    for (let j = 0; j < size; j++)
      for (let i = 0; i < size; i++) {
        const x = (i / size) * cells,
          y = (j / size) * cells,
          xi = Math.floor(x),
          yi = Math.floor(y),
          fx = (x - xi) * (x - xi) * (3 - 2 * (x - xi)),
          fy = (y - yi) * (y - yi) * (3 - 2 * (y - yi)),
          top = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * fx,
          low = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * fx;
        data[(j * size + i) * 4 + channel] = Math.round((top + (low - top) * fy) * 255);
      }
  });
  const t = new THREE.DataTexture(data, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
export const NOISE = noise();
/** a typed zero, for chains that start from nothing */
export const none = float(0);

/* ---- the light of the hour, the same for sky, lamps, haze and environment ----
   Plausible daylight, dusk and night, after the one-stop sample. The site's own clock and weather say which, and its
   per-stop colours only tilt the result a little */

/** how far a stop's colour mood is let in */
const NUDGE = 0.05;

const hour = (
  zenith: number,
  horizon: number,
  lit: number,
  belly: number,
  haze: number,
  sun: number,
  sunPower: number,
  sunAt: [number, number, number],
  fillUp: number,
  fillDown: number,
  fill: number,
  exposure: number,
  env: number,
) => ({
  colors: [zenith, horizon, lit, belly, haze, sun, fillUp, fillDown].map(h => new THREE.Color(h)),
  numbers: [sunPower, ...sunAt, fill, exposure, env],
});
const NOON = hour(
    0x2a66bc,
    0xb4cce2,
    0xffffff,
    0xa8adb4,
    0xb8c0c6,
    0xffe4bc,
    5.6,
    [-0.55, 0.62, 0.55],
    /* open sky in the shade and bright neutral ground bounce: shade stays grey, never navy */
    0xdbe0e6,
    0xb7a794,
    0.9,
    1.02,
    0.8,
  ),
  DUSK = hour(
    0x3a5480,
    0xd6ac8a,
    0xecb796,
    0x5c5f6a,
    0x7c7e84,
    0xffa563,
    4.2,
    [-0.82, 0.24, 0.42],
    /* only what the sun strikes is warm: the shade is a cool grey, not violet */
    0xaab6c4,
    0x5c544c,
    0.85,
    1.16,
    0.75,
  ),
  NIGHT = hour(
    0x03050a,
    0x1b2030,
    0x252a3a,
    0x0b0e16,
    0x161a25,
    0x9fb2dc,
    0.5,
    [-0.45, 0.55, -0.35],
    0x4a5a80,
    0x3c2a1c,
    1.45,
    1.25,
    1,
  );

export const look = {
  zenith: new THREE.Color(),
  horizon: new THREE.Color(),
  lit: new THREE.Color(),
  belly: new THREE.Color(),
  haze: new THREE.Color(),
  sun: new THREE.Color(),
  fillUp: new THREE.Color(),
  fillDown: new THREE.Color(),
  sunDir: new THREE.Vector3(-0.5, 0.66, 0.5).normalize(),
  sunPower: 5,
  fill: 0.4,
  exposure: 0.9,
  env: 0.6,
  /** how thick the air is, for the haze */ thickness: 0.0002,
  /** 0 to 1: the sun stands low */ golden: 0,
};

export interface Conditions {
  darkness: number;
  golden: number;
  cover: number;
  rain: number;
  storm: number;
  mist: number;
  /** the stop's own haze and sky colours, as the site shows them */
  haze: number;
  top: THREE.Color;
  horizon: THREE.Color;
}

const COLOR_KEYS = ['zenith', 'horizon', 'lit', 'belly', 'haze', 'sun', 'fillUp', 'fillDown'] as const;
const scratch = new THREE.Color(),
  own = new THREE.Color();
const ramp = (a: number, b: number, x: number) => {
  const q = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return q * q * (3 - 2 * q);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** lets a site colour tilt `out`: its hue only, at the same brightness */
function tilt(out: THREE.Color, shown: THREE.Color, much = NUDGE) {
  linear(own, shown);
  const lum = (c: THREE.Color) => c.r * 0.21 + c.g * 0.72 + c.b * 0.07;
  own.multiplyScalar(lum(out) / Math.max(0.002, lum(own)));
  out.lerp(own, much);
}

export function setLook(at: Conditions) {
  const d = at.darkness,
    low = at.golden * (1 - ramp(0.5, 0.9, d)) * 0.85;
  const [a, b, t] = d < 0.6 ? [NOON, DUSK, ramp(0, 0.6, d)] : [DUSK, NIGHT, ramp(0.6, 1, d)];
  const value = (i: number) => lerp(lerp(a.numbers[i]!, b.numbers[i]!, t), DUSK.numbers[i]!, low);
  const grey = ramp(0.45, 1, at.cover) * 0.82,
    gloom = 1 - 0.28 * at.rain - 0.22 * at.storm;
  COLOR_KEYS.forEach((key, i) => {
    const c = look[key];
    c.copy(a.colors[i]!).lerp(b.colors[i]!, t).lerp(DUSK.colors[i]!, low);
    if (key === 'sun') return;
    if (key !== 'fillDown') {
      const l = c.r * 0.21 + c.g * 0.72 + c.b * 0.07;
      c.lerp(scratch.setRGB(l * 0.93, l, l * 1.12), grey);
    }
    c.multiplyScalar(gloom);
  });
  tilt(look.zenith, at.top);
  tilt(look.horizon, at.horizon);
  /* the air itself is hardly tinted: a pink or blue haze would colour everything behind it */
  tilt(look.haze, at.horizon, 0.03);
  look.sunDir.set(value(1), value(2), value(3)).normalize();
  look.sunPower = value(0) * (1 - 0.95 * ramp(0.35, 1, at.cover));
  /* a wet night needs the sky's help; a wet noon is already all sky, and more would wash it white */
  look.fill = value(4) * (1 + grey * (0.1 + d * 0.8));
  look.exposure = value(5) * (1 + grey * (0.05 + d * 0.1));
  look.env = value(6);
  look.golden = low;
  /* a clear day has air in it, not fog */
  /* rain is seen as drops and dull light more than as fog: thick air turns the whole picture to milk */
  const murk = 1 + grey * 0.45 + at.rain * 1.1 + at.mist * 1.5,
    stop = 1 + 0.15 * Math.max(-1, Math.min(1, at.haze / 0.0046 - 1));
  look.thickness = (0.0001 * murk ** 2.2 + 0.00012 * d) * stop;
}

const levelled = new Set<(tier: Tier) => void>();
/** follows the device level: called at once with the level of now, and again at each change. Returns how to stop */
export function onLevel(follow: (tier: Tier) => void) {
  levelled.add(follow);
  follow(live.tier);
  return () => void levelled.delete(follow);
}
export function setTier(tier: Tier) {
  if (tier === live.tier) return;
  live.tier = tier;
  levelled.forEach(f => f(tier));
}

/** roof edges near him that rain water falls from: filled by the city, read by the rain */
export const dripEdges: {from: THREE.Vector3; to: THREE.Vector3}[] = [];
