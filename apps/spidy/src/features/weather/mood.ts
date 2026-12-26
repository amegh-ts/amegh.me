/* one reading of the weather, as the numbers the city is tinted with */
import type {Kind, Weather} from '@/content/weather';
import type {Mood} from '@/engine/sky/mood';

type Look = Pick<Mood, 'rain' | 'cloud' | 'fogNear' | 'wet'>;
const LOOKS: Record<Kind, Look> = {
  clear: {rain: 0, cloud: 0.05, fogNear: 1, wet: 0},
  cloud: {rain: 0, cloud: 0.25, fogNear: 1, wet: 0},
  overcast: {rain: 0, cloud: 0.55, fogNear: 0.85, wet: 0},
  mist: {rain: 0, cloud: 0.35, fogNear: 0.45, wet: 0.2},
  drizzle: {rain: 0.2, cloud: 0.5, fogNear: 0.75, wet: 0.4},
  rain: {rain: 0.5, cloud: 0.65, fogNear: 0.65, wet: 0.75},
  heavy: {rain: 0.9, cloud: 0.8, fogNear: 0.5, wet: 1},
  storm: {rain: 0.8, cloud: 0.9, fogNear: 0.55, wet: 1},
};

/** minutes of half light, centred on sunrise and on sunset */
const TWILIGHT = 25;
const clamp = (x: number, low = 0, high = 1) => Math.min(high, Math.max(low, x));

/** minutes after midnight in Kozhikode (UTC+5:30, no summer time) */
export const minutesThere = (now: Date) => (now.getUTCHours() * 60 + now.getUTCMinutes() + 330) % 1440;

/** 0 in daylight, 1 at night */
export function duskAt(minute: number, sunrise: number, sunset: number) {
  const morning = 0.5 - (minute - sunrise) / TWILIGHT,
    evening = 0.5 + (minute - sunset) / TWILIGHT;
  return clamp(Math.max(morning, evening));
}

export const moodOf = (w: Weather, now: Date): Mood => ({
  ...LOOKS[w.kind],
  storm: w.kind === 'storm',
  wind: clamp(w.wind / 40, 0.1),
  gust: clamp(w.gusts / 60),
  windFrom: w.windFrom,
  dusk: duskAt(w.at ?? minutesThere(now), w.sunrise, w.sunset),
  /* a made-up sky has made-up hours; the season's own are better then */
  ...(w.at === undefined && {sunrise: w.sunrise, sunset: w.sunset}),
});
