import * as THREE from 'three';
import {U} from '@/engine/sky/uniforms';

/* One day over the whole trip: red dawn, clear day, crimson sunset, a rainy night, golden sunrise.
   Every stop has its own light; between two stops the light changes with the flight */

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
  /** where the sun stands, its glow, and how strong it is */ sun: C;
  glow: C;
  shine: number;
  /** walls away from the light and toward it, and the street */ dark: C;
  lit: C;
  street: C;
  /** water: deep, wave, glint */ sea: [C, C, C];
  /** what falls on the hero and the things around him */ above: C;
  below: C;
  soft: number;
  key: C;
  hard: number;
  /** 0 to 1 */ night: number;
  rain: number;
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
  sun: [0.0, 0.17, -1],
  glow: [1, 0.8, 0.48],
  shine: 0,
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
  night: 0,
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
  U.uSun.value.set(mix(a.sun[0], b.sun[0], t), mix(a.sun[1], b.sun[1], t), mix(a.sun[2], b.sun[2], t)).normalize();
  U.uShine.value = mix(a.shine, b.shine, t);
  U.uNight.value = mix(a.night, b.night, t);
  U.uRain.value = mix(a.rain, b.rain, t);
  U.uFogD.value = fog.density = mix(a.haze, b.haze, t);
  fog.color.copy(U.uFog.value);
  blend(hemi.color, a.above, b.above, t);
  blend(hemi.groundColor, a.below, b.below, t);
  hemi.intensity = mix(a.soft, b.soft, t);
  U.uRimUp.value = mix(a.night, b.night, t);
  blend(key.color, a.key, b.key, t);
  key.intensity = mix(a.hard, b.hard, t);
}
