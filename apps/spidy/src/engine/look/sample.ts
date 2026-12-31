/* the city's lighting: a sun of its own for each stop, fixed to the world, turning from one to the next in flight, with
   shadows that reach across the city, long beams, and at Experience one tower built in full. The developer panel can
   switch it off, to compare */
import * as THREE from 'three/webgpu';
import {DEEP} from '@/engine/core/grade';
import {live, look} from '@/engine/core/shared';
import {U} from '@/engine/sky/uniforms';

/** how one stop is lit. A direction is degrees right of the way the camera looks there, and degrees above the ground */
export interface Sun {
  noon: [number, number];
  dusk: [number, number];
  /** how strong the beams are */ beams: number;
  /** how strong the golden edge on him at dusk */ edge: number;
  /* each as [at noon, at dusk], and 0 where left out */
  /** how much the shade is lifted: 1 is as much light again */ lift?: [number, number];
  /** how much stronger the sun itself is */ gain?: [number, number];
  /** 0 to 1: how far the light is turned to gold */ gold?: [number, number];
}
export const SUN: Sun = {noon: [155, 46], dusk: [-35, 18], beams: 1, edge: 1};

/** what the city hands over, and what the heavy half (`kit.ts`) is made from */
export interface Ground {
  stops: {position: readonly number[]; azimuth: number; sun: Sun}[];
  /** the stop the built tower stands near */ tower: number;
  /** [x, z, width, depth, bottom, top, seed, style, on the street], as the city built them */
  boxes: number[][];
  /** what moves, and so is left out of everything that is kept still */
  movers: () => THREE.Object3D[];
  phone: boolean;
}

/* development only: a test can start with it off, to measure the city as it was */
const off = import.meta.env.DEV && !!(globalThis as {__lightingOff?: boolean}).__lightingOff;

export const sample = {
  on: !off,
  /** where he is along the stops: 2.5 is half way from the third to the fourth */ at: 0,
  /** 0 to 1: how much of it is seen */ weight: off ? 0 : 1,
  /** how much of the sun's direction is this one's: none by night, the moon stays */ sun: 0,
  /** what the light's colours are changed by: nothing below the high level, or under cloud */ noon: 0,
  dusk: 0,
  beams: 1,
  edge: 1,
  lift: 0,
  gain: 0,
  gold: 0,
  /** the two still shadow maps, once there are any */ far: null as null | (() => object | null),
  dir: new THREE.Vector3(),
};

let ground: Ground | null = null,
  before = performance.now();
const watching = new Set<() => void>();
export const watch = (f: () => void) => {
  watching.add(f);
  return () => void watching.delete(f);
};

export function join(next: Ground) {
  ground = next;
}

export function setSample(on: boolean) {
  sample.on = on;
  watching.forEach(f => f());
}

/** whether this level gets more than the sun's direction */
export const rich = () => DEEP && !!ground && (live.tier === 'full' || live.tier === 'medium');

const ramp = THREE.MathUtils.smoothstep,
  RAD = Math.PI / 180;
/** 0 at noon, 1 once the sun is low */
const low = () => Math.min(1, Math.max(look.golden / 0.85, ramp(U.uDarkness.value, 0, 0.55)));

const noon = new THREE.Vector3(),
  dusk = new THREE.Vector3(),
  aim = (out: THREE.Vector3, azimuth: number, [round, up]: [number, number]) => {
    /* the way the camera looks, turned `round` to the right */
    const way = (round - azimuth) * RAD,
      flat = Math.cos(up * RAD);
    return out.set(Math.sin(way) * flat, Math.sin(up * RAD), -Math.cos(way) * flat);
  };
/** toward the sun of one stop at this hour */
export function sunAt(i: number, out: THREE.Vector3) {
  const stop = ground!.stops[i]!;
  aim(noon, stop.azimuth, stop.sun.noon);
  aim(dusk, stop.azimuth, stop.sun.dusk);
  return out.copy(noon).lerp(dusk, low()).normalize();
}

/** the two stops he is between, and how far from the first to the second */
export function between() {
  const last = ground!.stops.length - 1,
    i = Math.max(0, Math.min(last, Math.floor(sample.at)));
  return {i, next: Math.min(last, i + 1), t: ramp(sample.at - i, 0.12, 0.88)};
}

const to = new THREE.Vector3();

/** a stop's [noon, dusk] pair, as much of each as the hour has */
const hourly = (pair: [number, number] = [0, 0]) => pair[0] * sample.noon + pair[1] * sample.dusk;

/** once a frame, after the light of the hour is worked out: turns the sun toward that of where he is */
export function turnSun() {
  const now = performance.now(),
    dt = Math.min(0.1, (now - before) / 1000);
  before = now;
  if (!ground) return;
  const want = sample.on ? 1 : 0;
  sample.weight += (want - sample.weight) * Math.min(1, dt * 4);
  if (Math.abs(sample.weight - want) < 0.005) sample.weight = want;
  if (sample.weight === 0) {
    sample.sun = sample.noon = sample.dusk = 0;
    return;
  }
  const {i, next, t} = between(),
    a = ground.stops[i]!.sun,
    b = ground.stops[next]!.sun,
    dark = U.uDarkness.value;
  sunAt(i, sample.dir).lerp(sunAt(next, to), t).normalize();
  sample.beams = THREE.MathUtils.lerp(a.beams, b.beams, t);
  sample.edge = THREE.MathUtils.lerp(a.edge, b.edge, t);
  sample.sun = sample.weight * (1 - ramp(dark, 0.62, 0.85));
  /* under cloud and in rain the colours stay the hour's own: nothing gets darker for the change */
  const colours = rich() ? sample.sun * (1 - ramp(U.uCover.value, 0.3, 0.75)) : 0;
  sample.noon = colours * (1 - low());
  sample.dusk = colours * low();
  for (const key of ['lift', 'gain', 'gold'] as const)
    sample[key] = THREE.MathUtils.lerp(hourly(a[key]), hourly(b[key]), t);
  /* the sky's sun, the glints on the sea and the shafts all read this one */
  look.sunDir.lerp(sample.dir, sample.sun).normalize();
}
