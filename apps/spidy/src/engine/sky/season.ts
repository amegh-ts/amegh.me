/* the season laid on the city, before the live weather. It is decided from the date before the first picture, so the
 * light is right from the start; features/seasons only puts the season's things out, later. Runs right after
 * setLight, which writes every value afresh each frame, so nothing piles up */
import {query} from '@/app/forced';
import * as THREE from 'three';
import {dateThere, seasonShown} from '@/content/seasons';
import {INK_HAZE, LEAF} from '@/engine/lib/materials';
import {forcedMinute} from '@/engine/sky/day';
import {mixed, type Look} from '@/engine/sky/looks';
import {U} from '@/engine/sky/uniforms';
import {swell} from '@/engine/sky/waves';

type C = [number, number, number];

/** what the rest of the sky and the stops read */
export const SEASON = {
  /** the season's look, or null to leave the city as it is */ look: null as Look | null,
  /** water left standing on the street between showers */ wet: 0,
  /** fishing boats hauled up on the sand */ boats: false,
};

const hex = (c: THREE.Color, [r, g, b]: C) => c.setRGB(r, g, b);

/** hands the shaders the parts of a look that do not change with the stop */
function lay(look: Look | null) {
  SEASON.look = look;
  SEASON.wet = look?.wet ?? 0;
  U.uSkyClear.value = look?.skyClear ?? 0;
  U.uTower.value = look?.tower ?? 0;
  U.uDust.value = look?.dust ?? 0;
  U.uMoss.value = look?.moss ?? 0;
  U.uMist.value = look?.mist ?? 0;
  U.uChop.value = look?.chop ?? 0;
  U.uDeck.value = look?.deck ?? 0;
  U.uShade.value = look?.shade ?? 1;
  U.uLow.value = look?.low ?? 0;
  U.uSwell.value = swell.high = look?.swell ?? 1;
  hex(U.uAwn.value, look?.awn ?? [1, 1, 1]);
  U.uAwnMix.value = look?.awnMix ?? 0;
  LEAF.uBloom.value = look?.bloom ?? 0;
  LEAF.uLeafMix.value = look?.leafMix ?? 0;
  if (look) LEAF.uLeaf.value.setRGB(...look.leaf).convertSRGBToLinear();
}

let asked: ReturnType<typeof seasonShown> | null = null,
  opened = 0,
  next = 0;

/** development: the season or the hour was changed under the page */
export function recheckSeason() {
  asked = null;
  next = 0;
}

/** the hour moves on while the page stays open. `open`: a clear sky, 0 to 1 */
function keep(open: number) {
  const now = Date.now();
  if (now < next && Math.abs(open - opened) < 0.004) return;
  next = now + 60_000;
  opened = open;
  const search = query();
  asked ??= seasonShown(dateThere(), new URLSearchParams(search).get('season'));
  const {weights, ashore} = asked,
    hour = (forcedMinute(search) ?? (((now / 60_000 + 330) % 1440) + 1440) % 1440) / 60;
  SEASON.boats = ashore;
  lay(Object.keys(weights).length ? mixed(weights, hour, open) : null);
}

const lum = (r: number, g: number, b: number) => r * 0.3 + g * 0.56 + b * 0.14;

/** toward a colour of the season, keeping `1 - lift` of the stop's own brightness */
export function tint(c: THREE.Color, [r, g, b]: C, t: number, lift: number) {
  const k = Math.min(1.4, (lum(c.r, c.g, c.b) + 0.02) / (lum(r, g, b) + 0.02)),
    s = k + (1 - k) * lift;
  c.r += (r * s - c.r) * t;
  c.g += (g * s - c.g) * t;
  c.b += (b * s - c.b) * t;
}
/** washes a colour toward grey of its own lightness */
export function wash(c: THREE.Color, t: number) {
  const l = lum(c.r, c.g, c.b);
  c.r += (l - c.r) * t;
  c.g += (l - c.g) * t;
  c.b += (l - c.b) * t;
}
export const times = (c: THREE.Color, [r, g, b]: C, t: number) => {
  c.r *= 1 + (r - 1) * t;
  c.g *= 1 + (g - 1) * t;
  c.b *= 1 + (b - 1) * t;
};

/** `dark` is the hour of the clock; a stop may be a night by itself */
export function applySeason(
  hemi: THREE.HemisphereLight,
  key: THREE.DirectionalLight,
  fog: THREE.FogExp2,
  dark: number,
  open = 0,
) {
  keep(open);
  const s = SEASON.look,
    grade = U.uGrade.value;
  if (!s) {
    U.uGradeLow.value.setRGB(1, 1, 1);
    U.uGradeHigh.value.setRGB(1, 1, 1);
    grade.set(1, 1, 0);
    return;
  }
  const stopNight = U.uNight.value,
    /* 0 once either the stop or the clock says night */
    day = (1 - stopNight) * (1 - dark),
    lift = s.lift * day,
    soft = 0.55 + 0.45 * day;
  const sky: [THREE.Color, C, C, number][] = [
    [U.uHor.value, s.hor, s.nightHor, 1],
    [U.uMid.value, s.mid, s.nightMid, 1],
    [U.uTop.value, s.top, s.nightTop, 1],
    [U.uCloud.value, s.cloud, s.nightHor, 1],
    [U.uInner.value, s.inner, s.nightMid, 1],
    [U.uEdge.value, s.cloud, s.nightHor, 0.7],
    [U.uFog.value, s.fog, s.nightFog, 1],
    [U.uGlow.value, s.glow, s.nightHor, 0.8],
  ];
  for (const [c, byDay, byNight, share] of sky) {
    tint(c, byDay, s.skyMix * share * day, lift);
    /* the same sky at a stop that is night by itself: still the season's own */
    tint(c, byNight, 0.8 * stopNight * share, 0.5);
  }
  for (const c of [U.uLit.value, U.uDark.value, U.uStreet.value]) wash(c, s.neutral * (0.4 + 0.6 * day));
  times(U.uLit.value, s.lit, soft);
  times(U.uDark.value, s.dark, soft);
  times(U.uStreet.value, s.street, soft);
  tint(key.color as THREE.Color, s.key, s.keyMix * soft, day);
  tint(hemi.color, s.hor, s.skyMix * 0.35 * soft, lift);
  key.intensity *= 1 + (s.keyPower - 1) * soft;
  hemi.intensity *= 1 + (s.fill - 1) * soft;
  U.uShine.value = Math.min(1, U.uShine.value * (1 + (s.shine - 1) * day));
  for (let i = 0; i < 3; i++) tint(U.uSea.value[i], s.sea[i], s.seaMix * (i === 2 ? 0.7 : 1), 0.3 * day);
  fog.density = U.uFogD.value = fog.density * s.haze;
  fog.color.copy(U.uFog.value);
  if (s.haze > 1) {
    INK_HAZE.uHaze.value.copy(U.uFog.value);
    INK_HAZE.uHazeD.value = fog.density * Math.min(1, (s.haze - 1) * 1.5);
  }
  /* the finished picture, gentler after dark */
  const g = 1 - 0.55 * dark;
  hex(U.uGradeLow.value, s.gradeLow);
  hex(U.uGradeHigh.value, s.gradeHigh);
  U.uGradeLow.value.setRGB(
    1 + (U.uGradeLow.value.r - 1) * g,
    1 + (U.uGradeLow.value.g - 1) * g,
    1 + (U.uGradeLow.value.b - 1) * g,
  );
  U.uGradeHigh.value.setRGB(
    1 + (U.uGradeHigh.value.r - 1) * g,
    1 + (U.uGradeHigh.value.g - 1) * g,
    1 + (U.uGradeHigh.value.b - 1) * g,
  );
  grade.set(1 + (s.sat - 1) * g, 1 + (s.contrast - 1) * g, s.raise * (1 - dark));
  /* dawn and dusk: windows and lamps are on though it is not yet dark. Last, so the sky above keeps its colours */
  U.uNight.value = Math.max(U.uNight.value, s.lamps);
}
