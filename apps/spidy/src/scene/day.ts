/* One day over the whole trip: red dawn, clear day, crimson sunset, a rainy night, golden sunrise.
   Every stop has its own light; between two stops the light changes with the flight */
import * as THREE from 'three';
import {U} from './world';

type C = [number, number, number];
interface Light {
  /** sky from the horizon up */ hor: C; mid: C; top: C;
  /** cloud, its shaded inside, its bright edge */ cloud: C; inner: C; edge: C;
  fog: C; haze: number;
  /** where the sun stands, its glow, and how strong it is */ sun: C; glow: C; shine: number;
  /** walls away from the light and toward it, and the street */ dark: C; lit: C; street: C;
  /** water: deep, wave, glint */ sea: [C, C, C];
  /** what falls on the hero and the things around him */ above: C; below: C; soft: number; key: C; hard: number;
  /** 0 to 1 */ night: number; rain: number;
}
const day: Light = {
  hor: [.75, .87, 1], mid: [.34, .58, .96], top: [.12, .32, .76], cloud: [1, .99, .96], inner: [.74, .84, .98], edge: [.48, .72, .96],
  fog: [.52, .70, .93], haze: .0046, sun: [.0, .17, -1], glow: [1, .8, .48], shine: 0,
  dark: [1, 1, 1], lit: [1, 1, 1], street: [1, 1, 1], sea: [[.09, .32, .62], [.16, .5, .78], [.6, .95, 1]],
  above: [.85, .91, 1], below: [.21, .26, .46], soft: 1.8, key: [1, .96, .87], hard: 2.1, night: 0, rain: 0,
};
const LIGHTS: Light[] = [
  /* cover: red dawn, the sun low at the end of the avenue */
  {...day, hor: [1, .70, .44], mid: [.93, .27, .24], top: [.27, .05, .13], cloud: [1, .72, .55], inner: [.74, .17, .22], edge: [1, .86, .66],
    fog: [.97, .50, .36], haze: .0054, sun: [.05, .115, -1], glow: [1, .62, .34], shine: 1,
    dark: [.46, .24, .36], lit: [1.22, .70, .58], street: [.98, .60, .62], sea: [[.36, .08, .17], [.80, .27, .25], [1, .78, .52]],
    above: [1, .82, .74], below: [.32, .12, .24], soft: 1.65, key: [1, .88, .72], hard: 2.2, night: .28},
  /* morning and noon */
  {...day, fog: [.60, .73, .92], lit: [1.06, 1.02, .96]},
  day,
  /* the bay in late sun */
  {...day, hor: [.98, .90, .78], fog: [.74, .80, .90], lit: [1.12, 1, .88], key: [1, .92, .76], hard: 2.2},
  /* task board: the sun goes down */
  {...day, hor: [1, .54, .28], mid: [.80, .15, .20], top: [.17, .04, .12], cloud: [.98, .46, .34], inner: [.48, .08, .18], edge: [1, .72, .46],
    fog: [.74, .25, .25], haze: .0062, sun: [-.42, .09, -1], glow: [1, .52, .26], shine: .9,
    dark: [.32, .17, .30], lit: [.92, .46, .44], street: [.72, .42, .50], sea: [[.24, .05, .14], [.62, .17, .20], [1, .62, .38]],
    above: [1, .74, .70], below: [.24, .10, .22], soft: 1.6, key: [1, .82, .66], hard: 2.15, night: .7},
  /* night falls, first drops */
  {...day, hor: [.60, .09, .15], mid: [.17, .03, .09], top: [.03, .015, .05], cloud: [.30, .06, .12], inner: [.13, .025, .07], edge: [.62, .13, .19],
    fog: [.31, .055, .11], haze: .0076, sun: [.35, .42, -1], glow: [.9, .3, .3], shine: 0,
    dark: [.12, .075, .16], lit: [.33, .17, .25], street: [.32, .22, .34], sea: [[.05, .02, .07], [.24, .05, .11], [.9, .3, .3]],
    above: [.92, .80, .92], below: [.26, .08, .16], soft: 1.45, key: [1, .93, .92], hard: 2.1, night: 1, rain: .45},
  /* monsoon rain */
  {...day, hor: [.52, .07, .12], mid: [.14, .025, .075], top: [.025, .012, .04], cloud: [.27, .05, .10], inner: [.11, .02, .06], edge: [.55, .11, .16],
    fog: [.29, .05, .10], haze: .0086, sun: [.35, .42, -1], glow: [.9, .3, .3], shine: 0,
    dark: [.11, .07, .15], lit: [.31, .16, .24], street: [.30, .20, .32], sea: [[.05, .02, .07], [.24, .05, .11], [.9, .3, .3]],
    above: [.90, .78, .90], below: [.26, .08, .16], soft: 1.4, key: [1, .92, .90], hard: 2.1, night: 1, rain: 1},
  /* home at sunrise */
  {...day, hor: [.98, .56, .38], mid: [.88, .32, .36], top: [.32, .12, .30], cloud: [1, .80, .68], inner: [.86, .38, .40], edge: [1, .88, .72],
    fog: [.95, .58, .44], sun: [.02, .10, -1], glow: [1, .58, .36], shine: .8, dark: [.72, .50, .72], lit: [1.24, .88, .76], street: [1.08, .78, .74],
    sea: [[.34, .16, .34], [.84, .38, .40], [1, .80, .58]], above: [1, .84, .74], below: [.28, .18, .34], key: [1, .80, .62], night: .3},
];

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const blend = (out: {setRGB(r: number, g: number, b: number): unknown}, a: C, b: C, t: number) => out.setRGB(mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t));

/** `at` runs from 0 to 7 with the hero */
export function setLight(at: number, hemi: THREE.HemisphereLight, key: THREE.DirectionalLight, fog: THREE.FogExp2) {
  const i = Math.max(0, Math.min(LIGHTS.length - 2, Math.floor(at))), a = LIGHTS[i], b = LIGHTS[i + 1], q = Math.max(0, Math.min(1, (at - i - .12) / .76)), t = q * q * (3 - 2 * q);
  blend(U.uHor.value, a.hor, b.hor, t); blend(U.uMid.value, a.mid, b.mid, t); blend(U.uTop.value, a.top, b.top, t);
  blend(U.uCloud.value, a.cloud, b.cloud, t); blend(U.uInner.value, a.inner, b.inner, t); blend(U.uEdge.value, a.edge, b.edge, t);
  blend(U.uFog.value, a.fog, b.fog, t); blend(U.uGlow.value, a.glow, b.glow, t); blend(U.uDark.value, a.dark, b.dark, t); blend(U.uLit.value, a.lit, b.lit, t); blend(U.uStreet.value, a.street, b.street, t);
  U.uSea.value.forEach((c, k) => blend(c, a.sea[k], b.sea[k], t));
  U.uSun.value.set(mix(a.sun[0], b.sun[0], t), mix(a.sun[1], b.sun[1], t), mix(a.sun[2], b.sun[2], t)).normalize();
  U.uShine.value = mix(a.shine, b.shine, t); U.uNight.value = mix(a.night, b.night, t); U.uRain.value = mix(a.rain, b.rain, t);
  U.uFogD.value = fog.density = mix(a.haze, b.haze, t); fog.color.copy(U.uFog.value);
  blend(hemi.color, a.above, b.above, t); blend(hemi.groundColor, a.below, b.below, t); hemi.intensity = mix(a.soft, b.soft, t);
  U.uRimUp.value = mix(a.night, b.night, t); blend(key.color, a.key, b.key, t); key.intensity = mix(a.hard, b.hard, t);
}
