// sky.js
// Time of day (Kerala time, IST) and weather: the clock, the names, and how dark it is.
// Everything here is presentation: the server only shares the weather kind.

const KEYS = [
  [0, [70, 85, 140]], [4.5, [75, 90, 150]], [5.5, [190, 150, 170]], [6.5, [255, 205, 170]], [8, [255, 240, 225]],
  [11, [255, 255, 255]], [15, [255, 250, 240]], [17, [255, 225, 180]], [18.2, [255, 175, 120]], [19, [150, 110, 150]],
  [20, [90, 95, 150]], [24, [70, 85, 140]],
];

// How much each weather darkens and cools the light (multiplied into the time-of-day colour).
const WEATHER_MUL = { clear: [1, 1, 1], cloudy: [0.88, 0.9, 0.94], rain: [0.74, 0.79, 0.86], storm: [0.58, 0.62, 0.74], fog: [0.9, 0.91, 0.93] };

export function istHour(now = new Date()) {
  const utc = now.getUTCHours() + now.getUTCMinutes() / 60 + now.getUTCSeconds() / 3600;
  return (utc + 5.5) % 24;
}

export function partOfDay(h) {
  if (h < 5) return 'Night';
  if (h < 7) return 'Dawn';
  if (h < 11) return 'Morning';
  if (h < 14) return 'Noon';
  if (h < 17) return 'Afternoon';
  if (h < 19.5) return 'Evening';
  return 'Night';
}

export function weatherLabel(w) {
  if (!w) return 'Clear';
  if (w.kind === 'rain') return ['Light rain', 'Light rain', 'Rain', 'Heavy rain'][w.rain] || 'Rain';
  return { clear: 'Clear', cloudy: 'Cloudy', storm: 'Thunderstorm', fog: 'Fog' }[w.kind] || 'Clear';
}

// Colour to multiply the world by, plus how strongly lights should glow.
export function skyAt(hour, weather) {
  let a = KEYS[0], b = KEYS[KEYS.length - 1];
  for (let i = 0; i < KEYS.length - 1; i++) if (hour >= KEYS[i][0] && hour <= KEYS[i + 1][0]) { a = KEYS[i]; b = KEYS[i + 1]; break; }
  const f = (hour - a[0]) / (b[0] - a[0] || 1);
  const mul = WEATHER_MUL[weather?.kind] || WEATHER_MUL.clear;
  const rgb = [0, 1, 2].map((k) => Math.round((a[1][k] + (b[1][k] - a[1][k]) * f) * mul[k]));
  const lum = (0.3 * rgb[0] + 0.59 * rgb[1] + 0.11 * rgb[2]) / 255;
  return { rgb, lum, glow: Math.max(0, Math.min(1, (0.82 - lum) / 0.3)) };
}

// How dark it is, 0 (day) to 0.36 (deep night or a heavy storm): a moonlit blue you can still see in. Lamps and doors cut brighter areas out of it.
export function darkness(sky) { return Math.max(0, Math.min(0.36, (0.74 - sky.lum) / 0.8)); }
