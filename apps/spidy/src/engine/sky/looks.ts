/* each season in plain numbers, and how two of them mix at a boundary or change with the hour. It lives beside the
 * sky so that the very first frame already has the season's light; the things it puts out are features/seasons */
import {SEASON_IDS, type SeasonId, type Weights} from '@/content/seasons';
import {moments, SUN_TIMES} from '@/engine/sky/day';

type C = [number, number, number];
export interface Look {
  hor: C;
  mid: C;
  top: C;
  cloud: C;
  inner: C;
  fog: C;
  glow: C;
  skyMix: number;
  lift: number;
  lit: C;
  dark: C;
  street: C;
  key: C;
  keyMix: number;
  keyPower: number;
  fill: number;
  haze: number;
  shine: number;
  sea: [C, C, C];
  seaMix: number;
  wet: number;
  skyClear: number;
  tower: number;
  dust: number;
  moss: number;
  mist: number;
  swell: number;
  chop: number;
  leaf: C;
  leafMix: number;
  /** how far a stop's own wall colours are washed to grey before the season paints them */ neutral: number;
  /** the skyline's shadow on the walls opposite, and how low and long the sun throws it */ shade: number;
  low: number;
  /** cloud sitting on the tower tops */ deck: number;
  /** share of street trees in flower */ bloom: number;
  /** shop awnings turn to this, and how many */ awn: C;
  awnMix: number;
  /** the finished picture: tint of the dark and of the light, colour strength, contrast, lifted blacks */
  gradeLow: C;
  gradeHigh: C;
  sat: number;
  contrast: number;
  raise: number;
  /** the same sky after dark: horizon, above it, overhead, air */
  nightHor: C;
  nightMid: C;
  nightTop: C;
  nightFog: C;
  /** how lit the lamps and windows are by the hour, before the dark brings them on */ lamps: number;
}

export const LOOKS: Record<SeasonId, Look> = {
  /* clear light and a deep sky; the gold is the late hour's to bring */
  winter: {
    hor: [0.82, 0.9, 1],
    mid: [0.34, 0.6, 0.96],
    top: [0.07, 0.24, 0.68],
    cloud: [1, 0.98, 0.95],
    inner: [0.66, 0.73, 0.9],
    fog: [0.66, 0.77, 0.94],
    glow: [1, 0.93, 0.78],
    skyMix: 0.62,
    lift: 0.7,
    lit: [1.3, 1.24, 1.14],
    dark: [0.96, 0.98, 1.12],
    street: [1.06, 1.04, 1],
    key: [1, 0.95, 0.87],
    keyMix: 0.4,
    keyPower: 1,
    fill: 1,
    haze: 1.05,
    shine: 1.15,
    sea: [
      [0.05, 0.3, 0.56],
      [0.12, 0.5, 0.72],
      [0.9, 0.96, 0.92],
    ],
    seaMix: 0.6,
    wet: 0,
    skyClear: 1.7,
    tower: 0,
    dust: 0,
    moss: 0,
    mist: 0.3,
    swell: 0.65,
    chop: 0,
    leaf: [0.36, 0.5, 0.22],
    leafMix: 0.35,
    neutral: 0.25,
    shade: 1.15,
    low: 1,
    deck: 0,
    bloom: 0,
    awn: [0.9, 0.6, 0.2],
    awnMix: 0,
    gradeLow: [0.97, 0.99, 1.06],
    gradeHigh: [1.06, 1.04, 0.96],
    sat: 1.14,
    contrast: 1.08,
    raise: 0.02,
    nightHor: [0.42, 0.26, 0.2],
    nightMid: [0.1, 0.1, 0.24],
    nightTop: [0.015, 0.03, 0.13],
    nightFog: [0.24, 0.18, 0.22],
    lamps: 0,
  },
  /* hard white light, a bleached sky, dust on everything */
  summer: {
    hor: [0.97, 0.97, 0.91],
    mid: [0.68, 0.83, 0.97],
    top: [0.3, 0.56, 0.9],
    cloud: [0.98, 0.98, 0.97],
    inner: [0.93, 0.9, 0.86],
    fog: [0.82, 0.86, 0.87],
    glow: [1, 0.99, 0.92],
    skyMix: 0.94,
    lift: 1,
    lit: [1.34, 1.27, 1.06],
    dark: [1.06, 1.04, 1.1],
    street: [1.3, 1.18, 0.92],
    key: [1, 0.98, 0.9],
    keyMix: 0.85,
    keyPower: 1.22,
    fill: 1.22,
    haze: 1,
    shine: 1,
    sea: [
      [0.16, 0.46, 0.58],
      [0.32, 0.66, 0.7],
      [1, 0.98, 0.86],
    ],
    seaMix: 0.65,
    wet: 0,
    skyClear: 0.75,
    tower: 0,
    dust: 1.25,
    moss: 0,
    mist: 0.18,
    swell: 0.8,
    chop: 0,
    leaf: [0.58, 0.55, 0.22],
    leafMix: 0.75,
    neutral: 0.75,
    shade: 0.55,
    low: 0,
    deck: 0,
    bloom: 1,
    awn: [0.86, 0.78, 0.56],
    awnMix: 0.7,
    gradeLow: [1.02, 1, 1.04],
    gradeHigh: [1.07, 1.05, 0.97],
    sat: 1,
    contrast: 1.07,
    raise: 0.015,
    nightHor: [0.36, 0.24, 0.24],
    nightMid: [0.13, 0.11, 0.21],
    nightTop: [0.05, 0.05, 0.13],
    nightFog: [0.27, 0.19, 0.22],
    lamps: 0,
  },
  /* grey-green diffuse light, low heavy cloud, everything soaked */
  monsoon: {
    hor: [0.62, 0.71, 0.69],
    mid: [0.44, 0.54, 0.57],
    top: [0.26, 0.34, 0.41],
    cloud: [0.66, 0.72, 0.73],
    inner: [0.34, 0.41, 0.46],
    fog: [0.55, 0.65, 0.65],
    glow: [0.68, 0.76, 0.76],
    skyMix: 0.86,
    lift: 0.45,
    lit: [0.66, 0.8, 0.78],
    dark: [0.82, 0.98, 0.96],
    street: [0.64, 0.76, 0.76],
    key: [0.78, 0.9, 0.92],
    keyMix: 0.8,
    keyPower: 0.66,
    fill: 1.02,
    haze: 1.45,
    shine: 0.15,
    sea: [
      [0.22, 0.23, 0.18],
      [0.36, 0.36, 0.27],
      [0.82, 0.83, 0.74],
    ],
    seaMix: 0.92,
    wet: 0.85,
    skyClear: -0.9,
    tower: 0,
    dust: 0,
    moss: 1,
    mist: 0.42,
    swell: 2.1,
    chop: 1,
    leaf: [0.05, 0.36, 0.14],
    leafMix: 0.85,
    neutral: 0.85,
    shade: 0,
    low: 0,
    deck: 1,
    bloom: 0,
    awn: [0.05, 0.3, 0.78],
    awnMix: 0.85,
    gradeLow: [0.86, 1.04, 1.02],
    gradeHigh: [0.9, 1.0, 0.96],
    sat: 0.6,
    contrast: 0.9,
    raise: 0.03,
    nightHor: [0.2, 0.27, 0.29],
    nightMid: [0.11, 0.16, 0.19],
    nightTop: [0.05, 0.08, 0.11],
    nightFog: [0.14, 0.2, 0.22],
    lamps: 0,
  },
  /* washed clean: deep blue, white towers of cloud, amber before the storm */
  thulavarsham: {
    hor: [0.72, 0.88, 1],
    mid: [0.24, 0.57, 0.98],
    top: [0.05, 0.24, 0.72],
    cloud: [1, 0.99, 0.97],
    inner: [0.55, 0.62, 0.82],
    fog: [0.62, 0.79, 0.96],
    glow: [1, 0.98, 0.92],
    skyMix: 0.94,
    lift: 0.8,
    lit: [1.52, 1.46, 1.34],
    dark: [1.12, 1.22, 1.6],
    street: [0.92, 0.98, 1.1],
    key: [1, 0.96, 0.9],
    keyMix: 0.5,
    keyPower: 1.08,
    fill: 1,
    haze: 0.72,
    shine: 1.2,
    sea: [
      [0.04, 0.27, 0.48],
      [0.09, 0.45, 0.62],
      [0.8, 0.97, 1],
    ],
    seaMix: 0.6,
    wet: 0.4,
    skyClear: 0.45,
    tower: 1,
    dust: 0,
    moss: 0.2,
    mist: 0,
    swell: 1.2,
    chop: 0.25,
    leaf: [0.3, 0.72, 0.2],
    leafMix: 0.7,
    neutral: 0.7,
    shade: 1.2,
    low: 0.15,
    deck: 0,
    bloom: 0,
    awn: [0.1, 0.55, 0.45],
    awnMix: 0,
    gradeLow: [0.91, 0.98, 1.12],
    gradeHigh: [0.99, 1.02, 1.05],
    sat: 1.18,
    contrast: 1.06,
    raise: 0.015,
    nightHor: [0.2, 0.16, 0.44],
    nightMid: [0.07, 0.07, 0.3],
    nightTop: [0.02, 0.02, 0.16],
    nightFog: [0.13, 0.12, 0.34],
    lamps: 0,
  },
};

const clamp = (x: number) => Math.min(1, Math.max(0, x));

const toward = (c: C, to: C, t: number): C => [
  c[0] + (to[0] - c[0]) * t,
  c[1] + (to[1] - c[1]) * t,
  c[2] + (to[2] - c[2]) * t,
];

type Value = number | C | [C, C, C];
function add(into: Value, value: Value, share: number): Value {
  if (typeof value === 'number') return (into as number) + value * share;
  return value.map((v, i) => add((into as number[])[i], v as number, share)) as C;
}
const zero = (v: Value): Value => (typeof v === 'number' ? 0 : (v.map(zero) as C));

/* a break in the monsoon: the sun comes through washed air, big white cloud stands about, everything is still wet
   and the green is at its brightest. The grey of the season belongs to cloud, overcast and rain */
const BREAK: Partial<Look> = {
  hor: [0.8, 0.92, 1],
  mid: [0.33, 0.63, 0.96],
  top: [0.08, 0.3, 0.74],
  cloud: [1, 1, 0.98],
  inner: [0.7, 0.76, 0.86],
  fog: [0.7, 0.84, 0.9],
  glow: [1, 0.97, 0.86],
  lift: 0.85,
  lit: [1.55, 1.5, 1.34],
  dark: [1.1, 1.22, 1.38],
  street: [1.0, 1.08, 1.12],
  key: [1, 0.97, 0.9],
  keyPower: 1.2,
  haze: 0.8,
  shine: 1.2,
  skyClear: -0.32,
  tower: 0.75,
  mist: 0.12,
  deck: 0,
  shade: 1.1,
  leaf: [0.14, 0.56, 0.11],
  leafMix: 0.92,
  neutral: 0.6,
  sat: 1.2,
  contrast: 1.08,
  raise: 0.012,
  gradeLow: [0.9, 1.02, 1.08],
  gradeHigh: [1.06, 1.06, 0.98],
};

/* the middle of a clear day in the two rainy seasons: washed, strong light, nearly as bright as summer */
const BREAK_NOON: Partial<Look> = {
  hor: [0.88, 0.98, 0.94],
  fog: [0.82, 0.94, 0.89],
  glow: [0.97, 1, 0.9],
  lit: [1.75, 1.8, 1.6],
  dark: [1.6, 1.8, 1.72],
  street: [1.4, 1.55, 1.45],
  key: [0.97, 1, 0.92],
  keyPower: 1.28,
  fill: 1.3,
  haze: 1.1,
  shade: 0.45,
  contrast: 0.98,
  raise: 0.045,
  gradeLow: [1.1, 1.18, 1.1],
  gradeHigh: [1.1, 1.14, 1.03],
};
const CLEAR_NOON: Partial<Look> = {
  fog: [0.76, 0.89, 1],
  lit: [1.75, 1.68, 1.5],
  dark: [1.55, 1.55, 1.68],
  street: [1.35, 1.35, 1.32],
  keyPower: 1.25,
  fill: 1.25,
  haze: 0.9,
  shade: 0.7,
  contrast: 1.02,
  raise: 0.045,
  gradeLow: [1.1, 1.12, 1.18],
  gradeHigh: [1.12, 1.1, 1.02],
};

/** `k`: how much of the other look there is, 0 to 1 */
function over(look: Look, other: Partial<Look>, k: number): Look {
  if (k <= 0) return look;
  const out = {...look} as unknown as Record<keyof Look, Value>;
  for (const key of Object.keys(other) as (keyof Look)[]) {
    const from = look[key] as Value,
      to = other[key] as Value;
    out[key] = typeof from === 'number' ? from + ((to as number) - from) * k : toward(from as C, to as C, k);
  }
  return out as unknown as Look;
}

/* dawn, early morning, late afternoon and dusk. The same for every season: sky colours are drawn most of the way to
   the hour's own, walls, street and the finished picture are multiplied, so the seasons still differ */
interface Hour {
  sky: Partial<Pick<Look, 'hor' | 'mid' | 'top' | 'cloud' | 'inner' | 'fog' | 'glow' | 'key'>>;
  by: Partial<Record<'lit' | 'dark' | 'street' | 'gradeLow' | 'gradeHigh', C>>;
  set: Partial<Record<'shade' | 'low' | 'sat' | 'contrast' | 'raise' | 'keyPower' | 'fill' | 'lamps', number>>;
  mist: number;
  haze: number;
}
const HOURS: Record<keyof ReturnType<typeof moments>, Hour> = {
  /* cool and pale, no shadows, mist in the street */
  dawn: {
    sky: {
      hor: [1, 0.74, 0.8],
      mid: [0.7, 0.72, 0.97],
      top: [0.38, 0.48, 0.8],
      cloud: [1, 0.82, 0.88],
      inner: [0.64, 0.62, 0.86],
      fog: [0.78, 0.77, 0.95],
      glow: [1, 0.82, 0.78],
      key: [0.84, 0.86, 1],
    },
    by: {
      lit: [0.9, 0.9, 1.12],
      dark: [0.9, 0.98, 1.36],
      street: [0.86, 0.94, 1.22],
      gradeLow: [0.98, 0.98, 1.18],
      gradeHigh: [0.98, 0.95, 1.14],
    },
    set: {shade: 0, low: 0, sat: 0.92, contrast: 1.04, raise: 0.02, keyPower: 1, lamps: 0.72},
    mist: 0.24,
    haze: 0.95,
  },
  /* cool and clear, long shadows */
  early: {
    sky: {
      hor: [0.9, 0.95, 1],
      mid: [0.56, 0.78, 1],
      cloud: [1, 0.99, 0.95],
      fog: [0.76, 0.86, 0.96],
      glow: [1, 0.95, 0.8],
      key: [0.98, 0.97, 0.92],
    },
    by: {lit: [1, 1.03, 1.06], dark: [0.92, 1, 1.16], gradeLow: [0.95, 1, 1.08], gradeHigh: [0.98, 1.01, 1.03]},
    set: {shade: 1.5, low: 1, sat: 1.1, contrast: 1.05, raise: 0.035, keyPower: 1.3, fill: 1.2},
    mist: 0,
    haze: 0.9,
  },
  /* warm rich gold */
  late: {
    sky: {
      hor: [1, 0.72, 0.28],
      mid: [0.56, 0.6, 0.8],
      cloud: [1, 0.78, 0.42],
      fog: [0.9, 0.7, 0.54],
      glow: [1, 0.7, 0.28],
      key: [1, 0.74, 0.42],
    },
    by: {
      lit: [1.08, 0.94, 0.74],
      dark: [0.96, 0.96, 1.1],
      street: [1.06, 0.92, 0.76],
      gradeLow: [1.01, 0.95, 0.96],
      gradeHigh: [1.07, 0.99, 0.84],
    },
    set: {shade: 1.5, low: 1, sat: 1.12, contrast: 1.07, raise: 0.02, keyPower: 1.3, fill: 1.1},
    mist: 0,
    haze: 1,
  },
  /* orange and pink low under a deepening blue, windows and lamps coming on. The shadows go blue, not magenta, so
     that his red stands off the walls */
  dusk: {
    sky: {
      hor: [1, 0.52, 0.2],
      mid: [0.72, 0.45, 0.58],
      top: [0.11, 0.17, 0.48],
      cloud: [1, 0.56, 0.38],
      inner: [0.36, 0.27, 0.52],
      fog: [0.54, 0.41, 0.56],
      glow: [1, 0.56, 0.18],
      key: [1, 0.66, 0.46],
    },
    by: {
      lit: [1.02, 0.77, 0.66],
      dark: [0.62, 0.66, 1.02],
      street: [0.9, 0.74, 0.76],
      gradeLow: [0.9, 0.94, 1.18],
      gradeHigh: [1.1, 0.95, 0.84],
    },
    set: {shade: 0.6, low: 1, sat: 1.08, contrast: 1.08, raise: 0.02, lamps: 0.74},
    mist: 0,
    haze: 0.98,
  },
};

function hourly(look: Look, h: Hour, k: number): Look {
  if (k <= 0) return look;
  const out = {...look, mist: look.mist + h.mist * k, haze: look.haze * (1 + (h.haze - 1) * k)};
  for (const [n, to] of Object.entries(h.sky) as [keyof Hour['sky'], C][]) out[n] = toward(look[n], to, 0.8 * k);
  for (const [n, f] of Object.entries(h.by) as [keyof Hour['by'], C][])
    out[n] = look[n].map((v, i) => v * (1 + (f[i] - 1) * k)) as C;
  for (const [n, to] of Object.entries(h.set) as [keyof Hour['set'], number][]) out[n] = look[n] + (to - look[n]) * k;
  return out;
}

/** the season at this hour: winter dawns in mist, thulavarsham afternoons turn amber before the storm, and every
 * season has its dawn, morning, afternoon and dusk. `open`: a clear sky in the two rainy seasons, 0 to 1 */
export function atHour(id: SeasonId, hour: number, open = 0): Look {
  let look = LOOKS[id];
  const noon = clamp((hour - 8) / 2) * clamp((16.5 - hour) / 2);
  if (id === 'winter') {
    const misty = clamp(1 - Math.abs(hour - 7) / 3);
    look = {...look, mist: look.mist + 0.15 * misty, haze: look.haze + 0.04 * misty};
  }
  if (id === 'monsoon') look = over(over(look, BREAK, open), BREAK_NOON, open * noon);
  if (id === 'thulavarsham') {
    const late = clamp((hour - 14) / 2) * clamp((20 - hour) / 1.5);
    look = {
      ...look,
      hor: toward(look.hor, [1, 0.66, 0.28], late),
      mid: toward(look.mid, [0.72, 0.56, 0.56], late),
      cloud: toward(look.cloud, [1, 0.82, 0.54], late),
      inner: toward(look.inner, [0.42, 0.34, 0.52], late),
      fog: toward(look.fog, [0.9, 0.68, 0.5], late),
      glow: toward(look.glow, [1, 0.68, 0.24], late),
      lit: toward(look.lit, [1.3, 0.94, 0.6], late),
      gradeHigh: toward(look.gradeHigh, [1.16, 0.97, 0.76], late),
      key: toward(look.key, [1, 0.7, 0.36], late),
      keyMix: look.keyMix + 0.3 * late,
    };
    look = over(look, CLEAR_NOON, open * noon);
  }
  const now = moments(hour * 60, ...SUN_TIMES[id]);
  for (const n of Object.keys(HOURS) as (keyof typeof HOURS)[]) look = hourly(look, HOURS[n], now[n]);
  return look;
}

/** the day's look: the seasons by their weights */
export function mixed(weights: Weights, hour: number, open = 0): Look {
  const out = Object.fromEntries(Object.entries(LOOKS.winter).map(([k, v]) => [k, zero(v)])) as unknown as Record<
    keyof Look,
    Value
  >;
  for (const id of SEASON_IDS) {
    const share = weights[id];
    if (!share) continue;
    const look = atHour(id, hour, open);
    for (const k of Object.keys(out) as (keyof Look)[]) out[k] = add(out[k], look[k], share);
  }
  return out as unknown as Look;
}
