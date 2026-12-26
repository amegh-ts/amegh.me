/* the live weather laid over the light of the stop. Runs right after setLight, which writes every value afresh
   each frame, so nothing here piles up */
import * as THREE from 'three';
import {INK_HAZE} from '@/engine/lib/materials';
import {stepDay} from '@/engine/sky/day';
import {asked} from '@/engine/sky/mood';
import {applyNight} from '@/engine/sky/night';
import {applySeason, SEASON} from '@/engine/sky/season';
import {U} from '@/engine/sky/uniforms';
import {blow, BREEZE, FULL, wind} from '@/engine/sky/wind';

/** seconds from the old weather to the new */
const EASE = 4;
/** the thickest the air gets, unless a stop is thicker by itself */
const THICKEST = 0.0135;
/** seconds of rain until everything is wet, and of dry weather until it is dry again */
const SOAKS = 60,
  DRIES = 240;
const STILL = {live: 0, rain: 0, cloud: 0, fogNear: 1, wet: 0, storm: 0, wind: 0, gust: 0, windFrom: 0};
type Values = typeof STILL;

const lum = (c: THREE.Color) => c.r * 0.3 + c.g * 0.56 + c.b * 0.14;
const grey = new THREE.Color(),
  FLASH = new THREE.Color(0.74, 0.78, 0.98),
  STRUCK = new THREE.Color(1.05, 1.12, 1.38);
/** toward a grey of its own lightness, which keeps some of its hue: the stop's palette stays in it */
function overcast(c: THREE.Color, t: number, light = 1) {
  const l = lum(c);
  grey.setRGB(l + (c.r - l) * 0.4, l + (c.g - l) * 0.4, l + (c.b - l) * 0.4);
  c.lerp(grey, t).multiplyScalar(light);
}

/** a short double stroke: the flash `age` seconds after it, 0 to 1 */
export const lightning = (age: number) =>
  age < 0 ? 0 : Math.exp(-(((age - 0.05) / 0.05) ** 2)) + 0.75 * Math.exp(-(((age - 0.26) / 0.07) ** 2));

/** returns the frame step; it gives back how fast the wind carries things, in units a second */
export function makeWeather(calm: () => boolean) {
  const now: Values = {...STILL},
    from: Values = {...STILL},
    to: Values = {...STILL},
    carried = new THREE.Vector3();
  let seen = 0,
    passed = 1,
    time = 0,
    wait = 5,
    age = 99,
    soaked = 0,
    /* what the page opens into has been going on already */
    first = true;

  function take() {
    seen = asked.version;
    const m = asked.mood;
    Object.assign(to, STILL, m && {...m, live: 1, storm: m.storm ? 1 : 0});
    /* the direction does not turn through the compass: it is new while the wind is still weak */
    if (m) now.windFrom = m.windFrom;
    else to.windFrom = now.windFrom;
    Object.assign(from, now);
    passed = 0;
    if (asked.atOnce || (first && m)) {
      Object.assign(now, to);
      soaked = m?.wet ?? 0;
      passed = 1;
      first = false;
    }
  }

  return (dt: number, hemi: THREE.HemisphereLight, key: THREE.DirectionalLight, fog: THREE.FogExp2): THREE.Vector3 => {
    if (asked.version !== seen) take();
    if (passed < 1) {
      passed = Math.min(1, passed + dt / EASE);
      const k = passed * passed * (3 - 2 * passed);
      for (const n of Object.keys(now) as (keyof Values)[]) now[n] = from[n] + (to[n] - from[n]) * k;
    }
    /* a reading that comes after the first picture blends in */
    first = false;
    const day = stepDay(dt);
    soaked = now.wet > soaked ? Math.min(now.wet, soaked + dt / SOAKS) : Math.max(now.wet, soaked - dt / DRIES);
    U.uCover.value = now.cloud;
    U.uWet.value = Math.max(soaked, SEASON.wet);
    U.uSoak.value = soaked;
    U.uStorm.value = now.storm;
    INK_HAZE.uHazeD.value = 0;
    /* the stops that rain by themselves follow the real sky: under a dry daytime one they are less of a night */
    const stopRain = U.uRain.value,
      dry = now.live * Math.max(0, 1 - now.rain / 0.15);
    if (stopRain > 0) U.uNight.value *= 1 - 0.45 * dry * (1 - day.darkness) * Math.max(0, 1 - now.cloud / 0.55);
    /* a clear monsoon sky is a break in the monsoon; mist and cloud are not */
    const open =
      dry * Math.min(1, Math.max(0, (0.5 - now.cloud) / 0.45)) * Math.min(1, Math.max(0, (now.fogNear - 0.6) / 0.4));
    applySeason(hemi, key, fog, day.darkness, open);
    time += dt;
    /* without a reading there is only the breeze from the sea */
    const live = now.live;
    blow(
      dt,
      time,
      live ? now.windFrom : BREEZE.from,
      live * now.wind + (1 - live) * BREEZE.base,
      live * now.gust + (1 - live) * BREEZE.gust,
    );
    carried.set(wind.x, 0, wind.z).multiplyScalar(wind.strength * FULL);
    const {rain, cloud, storm} = now;
    if (live) {
      const stopNight = U.uNight.value,
        /* rain the stop has by itself is already painted into its colours */
        added = Math.max(0, rain - stopRain),
        flat = cloud * 0.55,
        /* a storm by day hangs darker than rain */
        gloom = storm * (1 - stopNight) * (1 - day.darkness),
        heavy = 1 - 0.2 * added - 0.12 * gloom;

      /* the upper sky levels out toward the horizon, then all of it goes grey */
      U.uTop.value.lerp(U.uMid.value, cloud * 0.4);
      U.uMid.value.lerp(U.uHor.value, cloud * 0.25);
      for (const u of [U.uHor, U.uMid, U.uTop]) overcast(u.value, flat, heavy * (1 - 0.06 * cloud));
      overcast(U.uCloud.value, flat, 1 - 0.14 * cloud - 0.2 * added - 0.14 * gloom);
      overcast(U.uInner.value, flat, 1 - 0.18 * cloud - 0.22 * added - 0.16 * gloom);
      overcast(U.uEdge.value, flat, 1 - 0.2 * cloud);
      overcast(U.uFog.value, flat, 1 - 0.1 * added - 0.05 * cloud);
      overcast(U.uGlow.value, flat * 0.8);
      for (const c of U.uSea.value) overcast(c, flat * 0.8, 1 - 0.14 * added);
      /* no hard shadows of the skyline under a covered sky */
      overcast(U.uLit.value, cloud * 0.4, 1 - 0.1 * added - 0.05 * cloud);
      overcast(U.uStreet.value, cloud * 0.4, 1 - 0.08 * soaked);
      overcast(U.uDark.value, cloud * 0.3, 1 + 0.08 * cloud);
      U.uShine.value *= 1 - 0.85 * cloud;
      U.uShade.value = (SEASON.look?.shade ?? 1) * (1 - 0.9 * cloud);
      hemi.intensity *= 1 + 0.1 * cloud;
      key.intensity *= Math.max(0.75, 1 - 0.22 * cloud - 0.1 * added);
    } else U.uShade.value = SEASON.look?.shade ?? 1;

    applyNight(day, hemi, key, fog);
    U.uFlash.value = 0;
    /* their own rain falls only when it rains, and then harder than elsewhere. What it has wetted stays wet */
    U.uRain.value = live ? Math.min(1, rain + 0.35 * stopRain * Math.min(1, rain / 0.2)) : stopRain;
    U.uWet.value = Math.max(U.uWet.value, 0.7 * stopRain);
    /* heavy rain hangs a grey veil over what is far */
    U.uVeil.value = Math.min(1, Math.max(0, (U.uRain.value - 0.35) * 2)) * live;
    if (!live) return carried;
    const haze = fog.density;
    fog.density = U.uFogD.value = Math.min(haze / now.fogNear, Math.max(haze, THICKEST));
    fog.color.copy(U.uFog.value);
    INK_HAZE.uHaze.value.copy(U.uFog.value);
    INK_HAZE.uHazeD.value = fog.density * Math.min(1, (1 - now.fogNear) * 2.5);

    /* lightning: a short double flash, never two events within six seconds */
    if (storm > 0.5 && !calm()) {
      wait -= dt;
      age += dt;
      if (wait <= 0) {
        wait = 6 + Math.random() * 9;
        age = 0;
      }
      const flash = lightning(age) * storm;
      if (flash > 0.01) {
        for (const u of [U.uHor, U.uMid, U.uTop]) u.value.lerp(FLASH, flash * 0.45);
        for (const u of [U.uCloud, U.uInner, U.uEdge]) u.value.lerp(FLASH, flash * 0.65);
        U.uFog.value.lerp(FLASH, flash * 0.25);
        for (const u of [U.uLit, U.uDark, U.uStreet]) u.value.lerp(STRUCK, flash * 0.42);
        fog.color.copy(U.uFog.value);
        hemi.intensity *= 1 + 0.7 * flash;
        U.uFlash.value = flash;
      }
    }

    return carried;
  };
}
