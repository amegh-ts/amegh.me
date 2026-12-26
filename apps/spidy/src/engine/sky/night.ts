/* the clock laid over the stop's own light, after season and weather: a low warm sun, the colours of dusk, night.
 * Also the glow of the street lamps, the one thing night adds to the picture besides stars */
import * as THREE from 'three';
import {BLOCK, GY, INLET, Z0} from '@/engine/city/layout';
import {canvasTex} from '@/engine/lib/canvas';
import {DIM} from '@/engine/lib/materials';
import type {Phase} from '@/engine/sky/day';
import {SEASON, tint, times, wash} from '@/engine/sky/season';
import {U} from '@/engine/sky/uniforms';

type C = [number, number, number];
/* without a season */
const PLAIN = {
  nightHor: [0.2, 0.21, 0.42] as C,
  nightMid: [0.07, 0.09, 0.27] as C,
  nightTop: [0.02, 0.025, 0.13] as C,
  nightFog: [0.14, 0.15, 0.32] as C,
};

/* Kozhikode looks west: the sun comes up inland, on the right of the avenue, and goes down into the sea on the left.
   Dawn is pink over pale blue with mist in the street; dusk is deep orange under violet */
const DAWN = {
  hor: [1, 0.62, 0.62] as C,
  mid: [0.56, 0.66, 0.93] as C,
  top: [0.2, 0.34, 0.68] as C,
  cloud: [1, 0.74, 0.76] as C,
  edge: [1, 0.86, 0.8] as C,
  fog: [0.68, 0.68, 0.84] as C,
  lit: [1.18, 0.96, 1.06] as C,
  dark: [0.84, 0.94, 1.2] as C,
};
const DUSK = {
  hor: [1, 0.4, 0.1] as C,
  mid: [0.64, 0.22, 0.46] as C,
  top: [0.17, 0.09, 0.36] as C,
  cloud: [1, 0.42, 0.3] as C,
  edge: [1, 0.66, 0.3] as C,
  fog: [0.56, 0.25, 0.36] as C,
  lit: [1.3, 0.8, 0.66] as C,
  dark: [0.82, 0.68, 1.06] as C,
};

export function applyNight(
  {darkness: d, golden, twilight, morning}: Phase,
  hemi: THREE.HemisphereLight,
  key: THREE.DirectionalLight,
  fog: THREE.FogExp2,
) {
  const stopNight = U.uNight.value,
    clear = 1 - U.uCover.value * 0.7,
    /* a stop that is night by itself has little left to lose */
    own = 1 - stopNight,
    g = golden * own * clear,
    /* the colours of dawn and dusk show through broken cloud too */
    t = twilight * (1 - 0.6 * stopNight) * Math.max(0.35, clear);
  /* the low sun: warm walls on the side that faces it */
  U.uRake.value = Math.max(g, 0.5 * t * own) * (morning > 0.5 ? 1 : -1);
  if (g > 0.001) {
    const am = morning > 0.5;
    tint(U.uHor.value, am ? [1, 0.8, 0.6] : [1, 0.58, 0.2], 0.7 * g, 0.35);
    tint(U.uMid.value, am ? [0.6, 0.72, 0.92] : [0.62, 0.56, 0.74], 0.35 * g, 0.5);
    tint(U.uGlow.value, am ? [1, 0.82, 0.5] : [1, 0.6, 0.18], 0.85 * g, 0.4);
    tint(U.uFog.value, am ? [0.9, 0.82, 0.78] : [0.96, 0.62, 0.34], 0.55 * g, 0.5);
    tint(U.uCloud.value, am ? [1, 0.9, 0.76] : [1, 0.74, 0.44], 0.55 * g, 0.5);
    times(U.uLit.value, am ? [1.14, 0.98, 0.8] : [1.22, 0.9, 0.6], g);
    times(U.uDark.value, [0.76, 0.76, 1.04], g);
    times(U.uStreet.value, am ? [1.04, 0.95, 0.86] : [1.14, 0.84, 0.6], g);
    tint(key.color as THREE.Color, am ? [1, 0.82, 0.6] : [1, 0.62, 0.3], 0.75 * g, 0.5);
    U.uLow.value = Math.max(SEASON.look?.low ?? 0, g);
    U.uShade.value = Math.max(U.uShade.value, 1.5 * g);
    U.uShine.value = Math.max(U.uShine.value, 0.8 * g);
  } else U.uLow.value = SEASON.look?.low ?? 0;
  /* the sun stands to the east in the morning and to the west, over the sea, in the evening */
  const low = Math.max(g, t);
  if (low > 0.001) {
    const sun = U.uSun.value,
      k = Math.min(1, low * 1.3);
    sun.x += ((morning > 0.5 ? 0.42 : -0.42) - sun.x) * k;
    sun.y += (0.13 - sun.y) * k;
    sun.z += (-0.9 - sun.z) * k;
    sun.normalize();
  }
  if (t > 0.001) U.uRimUp.value = Math.max(U.uRimUp.value, 0.5 * t);
  const night = SEASON.look ?? PLAIN,
    deep = d * (1 - 0.35 * stopNight);
  if (deep > 0.001) {
    /* the sunset colours hold on while it darkens */
    const sky = deep * (1 - 0.45 * t);
    tint(U.uHor.value, night.nightHor, 0.92 * sky, 0.9);
    tint(U.uMid.value, night.nightMid, 0.94 * sky, 0.9);
    tint(U.uTop.value, night.nightTop, 0.95 * deep, 0.9);
    tint(U.uCloud.value, night.nightHor, 0.85 * sky, 0.6);
    tint(U.uInner.value, night.nightMid, 0.88 * sky, 0.7);
    tint(U.uEdge.value, night.nightHor, 0.8 * sky, 0.6);
    tint(U.uFog.value, night.nightFog, 0.9 * sky, 0.8);
    tint(U.uGlow.value, [0.55, 0.66, 0.95], 0.9 * deep, 0.6);
    const eff = d * own;
    for (const c of [U.uLit.value, U.uDark.value, U.uStreet.value]) wash(c, 0.75 * eff);
    times(U.uDark.value, [0.26, 0.32, 0.55], eff);
    times(U.uLit.value, [0.23, 0.28, 0.48], eff);
    times(U.uStreet.value, [0.26, 0.28, 0.45], eff);
    for (const c of U.uSea.value) times(c, [0.34, 0.42, 0.64], deep * own);
    U.uShine.value *= 1 - d * own;
    tint(hemi.color, [0.52, 0.62, 1], 0.75 * eff, 0.5);
    hemi.intensity *= 1 - 0.12 * eff;
    /* a lamp kept on him: the things around are dimmed by themselves, below */
    tint(key.color as THREE.Color, [1, 0.95, 0.94], 0.55 * eff, 0.6);
    key.intensity *= 1 + 0.9 * eff;
    fog.color.copy(U.uFog.value);
  }
  if (t > 0.001) {
    const am = morning > 0.5,
      c = am ? DAWN : DUSK,
      /* half gone by the time it is quite dark */
      k = t * (1 - 0.3 * d);
    tint(U.uHor.value, c.hor, 0.9 * k, 0.25);
    tint(U.uMid.value, c.mid, 0.82 * k, 0.3);
    tint(U.uTop.value, c.top, 0.75 * k, 0.3);
    tint(U.uCloud.value, c.cloud, 0.75 * k, 0.3);
    tint(U.uInner.value, c.mid, 0.6 * k, 0.4);
    tint(U.uEdge.value, c.edge, 0.7 * k, 0.3);
    tint(U.uFog.value, c.fog, 0.75 * k, 0.3);
    tint(U.uGlow.value, c.edge, 0.7 * k, 0.3);
    times(U.uLit.value, c.lit, k * own);
    times(U.uDark.value, c.dark, k * own);
    times(U.uStreet.value, c.lit, 0.7 * k * own);
    U.uShine.value = Math.max(U.uShine.value, (am ? 0.35 : 0.85) * k * clear * own);
    if (am) {
      U.uMist.value = Math.max(U.uMist.value, (SEASON.look?.mist ?? 0) + 0.55 * t);
      fog.density = U.uFogD.value = fog.density * (1 + 0.45 * t);
    } else U.uMist.value = SEASON.look?.mist ?? 0;
  } else U.uMist.value = SEASON.look?.mist ?? 0;
  /* what stands in the street and on the roofs; he is left as bright as the light makes him */
  const dim = d * own;
  DIM.value.setRGB(1 - 0.66 * dim, 1 - 0.62 * dim, 1 - 0.45 * dim);
  U.uDarkness.value = d;
  U.uNight.value = stopNight + Math.max(0, 0.96 - stopNight) * d;
  /* a brighter edge of light round him after dark */
  U.uRimUp.value = Math.max(U.uRimUp.value, U.uNight.value + 0.7 * d);
  fog.color.copy(U.uFog.value);
}

/** a soft glow round every street lamp; `lit` turns it on, and costs no drawing while it is off */
export function makeLampGlow(scene: THREE.Scene, mobile: boolean) {
  const at: number[] = [];
  for (let z = 84; z > -960; z -= 13.7)
    for (const s of [-1, 1]) {
      /* where build.ts stands its lamps: every other spot, none across a side street or the harbour */
      if ((((Z0 - z) % BLOCK) + BLOCK) % BLOCK > 69) continue;
      if (s < 0 && z < INLET[1] && z > INLET[0]) continue;
      if (((z * 7) | 0) % 2 === 0) continue;
      at.push(s * 8.3, GY + 6.1, z);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  const map = canvasTex(64, 64, g => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.25, 'rgba(255,255,255,.45)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  });
  const material = new THREE.PointsMaterial({
    color: 0xffc56a,
    size: mobile ? 3.4 : 4,
    map,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, material);
  points.name = 'lamp-glow';
  points.frustumCulled = false;
  scene.add(points);
  const lit = () => {
    const n = U.uNight.value;
    material.opacity = Math.min(1, Math.max(0, (n - 0.5) * 2.2));
    points.visible = material.opacity > 0.01;
  };
  return lit;
}
