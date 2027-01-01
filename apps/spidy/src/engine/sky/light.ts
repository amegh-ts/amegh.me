import * as THREE from 'three';
import type {Sun} from '@/engine/look/sample';
import {U} from '@/engine/sky/uniforms';

/* Every stop has its own colour mood of daytime; between two stops it changes with the flight. The time of day, the
   sun and the moon are not a stop's to say: they come from the clock (`day.ts`, `night.ts`) */

type C = [number, number, number];
export interface Light {
  /** sky from the horizon up */ hor: C;
  mid: C;
  top: C;
  /** cloud, its shaded inside, its bright edge */ cloud: C;
  inner: C;
  edge: C;
  fog: C;
  haze: number;
  /** the warm of the light in the sky and on the water */ glow: C;
  /** walls away from the light and toward it, and the street */ dark: C;
  lit: C;
  street: C;
  /** water: deep, wave, glint */ sea: [C, C, C];
  /** what falls on the hero and the things around him */ above: C;
  below: C;
  soft: number;
  key: C;
  hard: number;
  /** 0 to 1: it rains here without a weather reading */ rain: number;
  /** where the sun stands for this stop, if not where it stands for most */ sun?: Sun;
}
/** plain daylight; a stop changes what it needs */
export const DAY: Light = {
  hor: [0.75, 0.87, 1],
  mid: [0.34, 0.58, 0.96],
  top: [0.12, 0.32, 0.76],
  cloud: [1, 0.99, 0.96],
  inner: [0.74, 0.84, 0.98],
  edge: [0.48, 0.72, 0.96],
  fog: [0.52, 0.7, 0.93],
  haze: 0.0046,
  glow: [1, 0.8, 0.48],
  dark: [1, 1, 1],
  lit: [1, 1, 1],
  street: [1, 1, 1],
  sea: [
    [0.09, 0.32, 0.62],
    [0.16, 0.5, 0.78],
    [0.6, 0.95, 1],
  ],
  above: [0.85, 0.91, 1],
  below: [0.21, 0.26, 0.46],
  soft: 1.8,
  key: [1, 0.96, 0.87],
  hard: 2.1,
  rain: 0,
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const blend = (out: {setRGB(r: number, g: number, b: number): unknown}, a: C, b: C, t: number) =>
  out.setRGB(mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t));

/** `at` runs from the first stop to the last with the hero */
export function setLight(
  lights: Light[],
  at: number,
  hemi: THREE.HemisphereLight,
  key: THREE.DirectionalLight,
  fog: THREE.FogExp2,
) {
  const i = Math.max(0, Math.min(lights.length - 2, Math.floor(at))),
    a = lights[i],
    b = lights[i + 1],
    q = Math.max(0, Math.min(1, (at - i - 0.12) / 0.76)),
    t = q * q * (3 - 2 * q);
  blend(U.uHor.value, a.hor, b.hor, t);
  blend(U.uMid.value, a.mid, b.mid, t);
  blend(U.uTop.value, a.top, b.top, t);
  blend(U.uCloud.value, a.cloud, b.cloud, t);
  blend(U.uInner.value, a.inner, b.inner, t);
  blend(U.uEdge.value, a.edge, b.edge, t);
  blend(U.uFog.value, a.fog, b.fog, t);
  blend(U.uGlow.value, a.glow, b.glow, t);
  blend(U.uDark.value, a.dark, b.dark, t);
  blend(U.uLit.value, a.lit, b.lit, t);
  blend(U.uStreet.value, a.street, b.street, t);
  U.uSea.value.forEach((c, k) => blend(c, a.sea[k], b.sea[k], t));
  /* cleared here, set by the season and the clock */
  U.uShine.value = U.uNight.value = U.uRimUp.value = U.uMoon.value = 0;
  U.uRain.value = mix(a.rain, b.rain, t);
  U.uFogD.value = fog.density = mix(a.haze, b.haze, t);
  fog.color.copy(U.uFog.value);
  blend(hemi.color, a.above, b.above, t);
  blend(hemi.groundColor, a.below, b.below, t);
  hemi.intensity = mix(a.soft, b.soft, t);
  blend(key.color, a.key, b.key, t);
  key.intensity = mix(a.hard, b.hard, t);
}
