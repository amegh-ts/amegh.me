/** the one live line: the weather where he lives, from Open-Meteo. Asked once a visit, silent when it fails */
import {query} from '@/app/forced';
export type Sky = 'clearDay' | 'clearNight' | 'cloud' | 'mist' | 'rain' | 'heavyRain' | 'storm' | 'hot';
/** what is in the sky, as fine as the city can show it */
export type Kind = 'clear' | 'cloud' | 'overcast' | 'mist' | 'drizzle' | 'rain' | 'heavy' | 'storm';

export interface Weather {
  degrees: number;
  sky: Sky;
  kind: Kind;
  feels: number;
  humidity: number;
  /** km/h */ wind: number;
  gusts: number;
  /** degrees it blows from */ windFrom: number;
  /** minutes after midnight in Kozhikode */ sunrise: number;
  sunset: number;
  /** a time forced by the address, in the same minutes; the clock otherwise */ at?: number;
}

export interface Reading {
  temperature_2m: number;
  precipitation: number;
  weather_code: number;
  is_day: number;
  apparent_temperature: number;
  relative_humidity_2m: number;
  wind_speed_10m: number;
  wind_direction_10m: number;
  wind_gusts_10m: number;
}

const FIELDS: (keyof Reading)[] = [
  'temperature_2m',
  'precipitation',
  'weather_code',
  'is_day',
  'apparent_temperature',
  'relative_humidity_2m',
  'wind_speed_10m',
  'wind_direction_10m',
  'wind_gusts_10m',
];

const URL =
  'https://api.open-meteo.com/v1/forecast?latitude=11.2588&longitude=75.7804' +
  '&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,showers,' +
  'weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,wind_gusts_10m,visibility' +
  '&daily=sunrise,sunset&timezone=Asia%2FKolkata&forecast_days=1';

/** from here up, a dry sky is news for the heat alone */
const HOT = 33;

/** WMO weather code to what one sees; measured rain beats a dry code. Snow cannot happen there */
export function kindOf(code: number, precipitation: number): Kind {
  if (code >= 95) return 'storm';
  if (code === 65 || code === 67 || code === 82) return 'heavy';
  if (code >= 51 && code <= 57) return 'drizzle';
  if ((code >= 61 && code <= 66) || code === 80 || code === 81) return 'rain';
  const snow = (code >= 71 && code <= 77) || code === 85 || code === 86;
  if (snow) return 'overcast';
  if (precipitation > 0.1) return precipitation < 1 ? 'drizzle' : 'rain';
  if (code === 45 || code === 48) return 'mist';
  if (code <= 1) return 'clear';
  return code === 2 ? 'cloud' : 'overcast';
}

export function skyOf({
  weather_code,
  precipitation,
  temperature_2m: t,
  is_day,
}: Pick<Reading, 'weather_code' | 'precipitation' | 'temperature_2m' | 'is_day'>): Sky {
  const kind = kindOf(weather_code, precipitation);
  if (kind === 'storm') return 'storm';
  if (kind === 'heavy') return 'heavyRain';
  if (kind === 'rain' || kind === 'drizzle') return 'rain';
  if (kind === 'mist') return 'mist';
  if (t >= HOT) return 'hot';
  if (kind === 'clear') return is_day ? 'clearDay' : 'clearNight';
  return 'cloud';
}

/** for the screens in the city, in the voice of the other headlines */
const HEADLINES: Record<Sky, (d: number) => string> = {
  rain: d => `Kozhikode now: ${d} degrees, rain. Developer codes anyway`,
  heavyRain: d => `Kozhikode pours at ${d} degrees. Webs very slippery`,
  storm: d => `Thunder over Kozhikode, ${d} degrees. Save your work`,
  clearDay: d => `Kozhikode: sun, ${d} degrees. Developer stays indoors`,
  clearNight: d => `Clear night, ${d} degrees. Bugs still at large`,
  cloud: d => `Kozhikode: clouds, ${d} degrees. Sky has no comment`,
  mist: d => `Mist at ${d} degrees. Hero webs wrong tower`,
  hot: d => `Kozhikode hits ${d}! Masked man regrets suit`,
};

/** for the corner of the newspaper's name */
export const skyWords: Record<Sky, string> = {
  clearDay: 'Sunny',
  clearNight: 'Clear night',
  cloud: 'Cloudy',
  mist: 'Mist',
  rain: 'Rain',
  heavyRain: 'Heavy rain',
  storm: 'Thunder',
  hot: 'Very hot',
};

export const headlineFor = (w: Weather) => HEADLINES[w.sky](w.degrees);

/** the words of the little caption in the corner of the city, and of the note it opens */
export const live = {
  title: 'Meanwhile in Kozhikode',
  off: 'Kozhikode weather: off',
  switch: 'Live weather',
  time: 'Local time',
  now: 'Right now',
  feels: 'Feels like',
  credit: {text: 'Weather data by Open-Meteo.com', href: 'https://open-meteo.com/'},
  licence: {text: 'CC BY 4.0', href: 'https://open-meteo.com/en/licence'},
};

export const conditions: Record<Kind, string> = {
  clear: 'Clear sky',
  cloud: 'Partly cloudy',
  overcast: 'Overcast',
  mist: 'Fog',
  drizzle: 'Drizzle',
  rain: 'Rain',
  heavy: 'Heavy rain',
  storm: 'Thunderstorm',
};

/** "28°, clear night" */
export function captionFor({kind, degrees}: Weather, night: boolean) {
  const words: Record<Kind, string> = {
    clear: night ? 'clear night' : 'sunny',
    cloud: 'some cloud',
    overcast: 'grey sky',
    mist: 'misty',
    drizzle: 'drizzling',
    rain: 'raining',
    heavy: 'pouring',
    storm: 'thunder about',
  };
  return `${degrees}°, ${words[kind]}`;
}

/** minutes after midnight from a local time such as 2026-12-25T06:52 */
const minutes = (iso: unknown) => {
  const m = typeof iso === 'string' ? /T(\d\d):(\d\d)/.exec(iso) : null;
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

export function parse(data: unknown): Weather | null {
  const answer = data as {
    current?: Partial<Reading>;
    daily?: {sunrise?: unknown[]; sunset?: unknown[]};
  } | null;
  const c = answer?.current,
    sunrise = minutes(answer?.daily?.sunrise?.[0]),
    sunset = minutes(answer?.daily?.sunset?.[0]);
  if (!c || sunrise === null || sunset === null || !FIELDS.every(k => Number.isFinite(c[k]))) return null;
  const r = c as Reading;
  return {
    degrees: Math.round(r.temperature_2m),
    sky: skyOf(r),
    kind: kindOf(r.weather_code, r.precipitation),
    feels: Math.round(r.apparent_temperature),
    humidity: Math.round(r.relative_humidity_2m),
    wind: r.wind_speed_10m,
    gusts: r.wind_gusts_10m,
    windFrom: r.wind_direction_10m,
    sunrise,
    sunset,
  };
}

/* ?weather=rain&hour=21 shows any weather without asking anybody, to look at each one */
const PRETEND: Record<string, [Kind, Sky, number, number]> = {
  clear: ['clear', 'clearDay', 31, 8],
  cloud: ['cloud', 'cloud', 29, 12],
  overcast: ['overcast', 'cloud', 27, 14],
  mist: ['mist', 'mist', 24, 4],
  drizzle: ['drizzle', 'rain', 26, 10],
  rain: ['rain', 'rain', 25, 18],
  heavy: ['heavy', 'heavyRain', 24, 28],
  storm: ['storm', 'storm', 24, 38],
};

export function pretend(search: string): Weather | null {
  const q = new URLSearchParams(search),
    found = PRETEND[q.get('weather') ?? ''];
  if (!found) return null;
  const [kind, sky, degrees, wind] = found,
    hour = Number(q.get('hour') ?? 12);
  const at = Number.isFinite(hour) ? (((hour % 24) + 24) % 24) * 60 : 720;
  return {
    degrees,
    sky: sky === 'clearDay' && (at < 390 || at > 1100) ? 'clearNight' : sky,
    kind,
    feels: degrees + 3,
    humidity: 80,
    wind,
    gusts: wind * 1.6,
    windFrom: 250,
    sunrise: 400,
    sunset: 1095,
    at,
  };
}

const KEY = 'spidy-weather',
  SWITCH = 'spidy-live-weather',
  /** how long an answer is kept */ KEPT = 15 * 60_000;
let asked: Promise<Weather | null> | undefined;

/** the visitor's own switch */
export function isLive() {
  try {
    return localStorage.getItem(SWITCH) !== 'off';
  } catch {
    return true;
  }
}
export function setLive(on: boolean) {
  try {
    localStorage.setItem(SWITCH, on ? 'on' : 'off');
  } catch {
    /* private mode forgets it with the page */
  }
}

/** how old a reading of an earlier visit may be and still open the city */
const STALE = 3 * 60 * 60_000;

/** the last reading this browser saw, to open with while the fresh one is on its way */
export function lastWeather(): Weather | null {
  try {
    if (!isLive() || pretend(query())) return null;
    const kept = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return kept && Date.now() - kept.when < STALE ? kept.weather : null;
  } catch {
    return null;
  }
}

async function ask(): Promise<Weather | null> {
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
    if (kept && Date.now() - kept.when < KEPT) return kept.weather;
  } catch {
    /* private mode asks again on the next page */
  }
  let weather: Weather | null = null;
  try {
    const answer = await fetch(URL, {signal: AbortSignal.timeout(3000)});
    if (answer.ok) weather = parse(await answer.json());
  } catch {
    /* offline, slow or blocked: the city does without */
  }
  try {
    sessionStorage.setItem(KEY, JSON.stringify({when: Date.now(), weather}));
    if (weather) localStorage.setItem(KEY, JSON.stringify({when: Date.now(), weather}));
  } catch {
    /* as above */
  }
  return weather;
}

export function loadWeather(): Promise<Weather | null> {
  if (!isLive()) return Promise.resolve(null);
  const forced = pretend(query());
  return forced ? Promise.resolve(forced) : (asked ??= ask());
}
