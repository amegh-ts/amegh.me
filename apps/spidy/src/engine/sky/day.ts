/* the day by the clock in Kozhikode: how dark it is, how low the sun stands. The one place the time of day comes from: a stop's light is
 * only a colour mood of daytime; `sky/night.ts` places the sun and lays the evening over it. A feature that lights lamps reads `darkness()` */
import {query} from '@/app/forced';
import {dateThere, seasonShown, type SeasonId, type Weights} from '@/content/seasons';
import {asked} from '@/engine/sky/mood';

/** minutes after midnight: sunrise and sunset there, typical for the season, when no reading says better */
export const SUN_TIMES: Record<SeasonId, [number, number]> = {
  winter: [6 * 60 + 45, 18 * 60 + 14],
  summer: [6 * 60 + 15, 18 * 60 + 40],
  monsoon: [6 * 60 + 6, 18 * 60 + 51],
  thulavarsham: [6 * 60 + 22, 18 * 60 + 2],
};

export function sunTimes(weights: Weights): [number, number] {
  const list = Object.entries(weights) as [SeasonId, number][];
  if (!list.length) return [6 * 60 + 30, 18 * 60 + 25];
  return [0, 1].map(n => list.reduce((sum, [id, w]) => sum + SUN_TIMES[id][n] * w, 0)) as [number, number];
}

const ramp = (from: number, to: number, x: number) => {
  const q = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return q * q * (3 - 2 * q);
};

export interface Phase {
  /** 0 in daylight, 1 at night */ darkness: number;
  /** 0 to 1: the sun stands low and warm */ golden: number;
  /** 0 to 1: the colours in the sky just after sunset and before sunrise */ twilight: number;
  /** 1 before the middle of the day, when the low sun is in the east; 0 after it, over the sea */ morning: number;
  /** how far the sun is on its way, 0 at sunrise or before, 1 at sunset or after */ arc: number;
}

/** the sky at a minute of the day, for that day's sunrise and sunset */
export function phaseAt(minute: number, sunrise: number, sunset: number): Phase {
  /* first light is held for a while before sunrise: lamps still burn, and nothing is as black as night */
  const morning = Math.max(
      1 - ramp(sunrise - 80, sunrise - 45, minute),
      0.3 * (1 - ramp(sunrise, sunrise + 35, minute)),
    ),
    darkness = Math.max(morning, ramp(sunset - 8, sunset + 38, minute));
  /* `full`: how close to the middle it is already all there */
  const near = (middle: number, wide: number, full = 1) => ramp(0, full, 1 - Math.abs(minute - middle) / wide);
  return {
    darkness,
    /* warm only in the last hour or so before sunset: the rest of the day is each stop's own colours */
    golden: Math.max(near(sunrise + 35, 110, 0.65), near(sunset - 30, 70, 0.6)) * (1 - darkness),
    twilight: Math.max(near(sunrise - 12, 68, 0.8), near(sunset + 12, 45, 0.8)),
    morning: minute < (sunrise + sunset) / 2 ? 1 : 0,
    arc: Math.min(1, Math.max(0, (minute - sunrise) / (sunset - sunrise))),
  };
}

/** where the moon stands, the same all night */
export const MOON = [-0.45, 0.23, -1] as const;

/** where on the horizon the sun stands, in degrees from straight up the avenue (+ inland, - over the sea), by how far
 * it is on its way. It goes east to west, lingering where the stop cameras look, so that one of them or another has it
 * in the picture from morning to evening; the last, westward one (the port) from before noon till it sets */
const HEADING: [number, number][] = [
  [0, 32],
  [0.15, 20],
  [0.28, -6],
  [0.46, -47],
  [0.72, -60],
  [1, -74],
];

/** the way to the sun, of length 1. It keeps low all day, as a film's sun does: higher than this it is above every
 * picture, and there is no long light */
export function sunDirection(arc: number): [number, number, number] {
  const to = Math.max(
      1,
      HEADING.findIndex(([at]) => at >= arc),
    ),
    [from, a] = HEADING[to - 1],
    [till, b] = HEADING[to],
    heading = ((a + (b - a) * ramp(from, till, arc)) * Math.PI) / 180,
    height = ((4.5 + 3.5 * Math.sin(Math.PI * arc)) * Math.PI) / 180;
  return [Math.sin(heading) * Math.cos(height), Math.sin(height), -Math.cos(heading) * Math.cos(height)];
}

/** the sky holds one of the two: how much of the sun's light is left, and how far the moon is out. The sun is gone
 * before the moon comes */
export function handOver(darkness: number) {
  return {sun: 1 - ramp(0.35, 0.6, darkness), moon: ramp(0.6, 1, darkness)};
}

/** the four hours that look unlike noon, each 0 to 1. Wider than `twilight` and `golden`, so that a fixed hour of the
 * clock lands in the same one in every season, though the sun keeps other times */
export function moments(minute: number, sunrise: number, sunset: number) {
  const within = (a: number, b: number, c: number, d: number) => ramp(a, b, minute) * (1 - ramp(c, d, minute));
  return {
    dawn: within(sunrise - 90, sunrise - 50, sunrise + 5, sunrise + 40),
    early: within(sunrise + 10, sunrise + 40, sunrise + 150, sunrise + 270),
    late: within(sunset - 100, sunset - 35, sunset - 20, sunset - 5),
    dusk: within(sunset - 45, sunset - 10, sunset + 35, sunset + 80),
  };
}

/** the forced hour, in minutes; null goes by the clock */
export function forcedMinute(search: string): number | null {
  const q = new URLSearchParams(search),
    hour = q.get('hour') === null ? NaN : Number(q.get('hour'));
  if (Number.isFinite(hour)) return (((hour % 24) + 24) % 24) * 60;
  return q.get('weather') ? 720 : null;
}

/** minutes after midnight in Kozhikode (UTC+5:30, no summer time) */
const clock = () => (((Date.now() / 60_000 + 330) % 1440) + 1440) % 1440;

let weights: Weights | null = null;

/** what the clock and the developer panel ask for right now, before any easing */
export function phaseNow(): Phase {
  const forced = forcedMinute(query());
  weights ??= seasonShown(dateThere(), new URLSearchParams(query()).get('season')).weights;
  /* a live reading carries today's own sunrise and sunset */
  const read = forced === null && asked.mood?.sunrise !== undefined ? asked.mood : null;
  const [sunrise, sunset] = read ? [read.sunrise!, read.sunset!] : sunTimes(weights);
  return phaseAt(forced ?? clock(), sunrise, sunset);
}

/** seconds for a full change from day to night when the hour jumps */
const BLEND = 4;
const shown: Phase = {darkness: 0, golden: 0, twilight: 0, morning: 0, arc: 0};
let drawn = false;

/** development: the season or the hour was changed under the page: take the new ones as they are */
export function recheckDay() {
  weights = null;
  drawn = false;
}

/** called once a frame by the sky: eases toward the clock, takes the first frame as it is */
export function stepDay(dt: number): Phase {
  const to = phaseNow(),
    most = drawn ? dt / BLEND : 1;
  for (const k of Object.keys(shown) as (keyof Phase)[]) shown[k] += Math.max(-most, Math.min(most, to[k] - shown[k]));
  drawn = true;
  return shown;
}

/** how dark the sky is now, 0 to 1 */
export const darkness = () => (drawn ? shown.darkness : phaseNow().darkness);
