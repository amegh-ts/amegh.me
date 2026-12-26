/* common scenes to test, each only a set of the words the controls below it force one by one */
import {SPANS, type FestivalId, type Today} from '@/content/festivals';

export interface Preset {
  id: string;
  label: string;
  words: {weather: string; hour: string; festival?: FestivalId};
}

/** the festival on today, or else the next one to begin */
export function nextFestival({date}: Today): FestivalId {
  let best: {id: FestivalId; wait: number} | null = null;
  const day = (text: string) => Date.parse(`${text}T00:00:00Z`) / 864e5,
    year = Number(date.slice(0, 4));
  for (const {id, from, to} of SPANS) {
    const yearly = from.length === 5,
      here = yearly ? date.slice(5) : date,
      on = from <= to ? here >= from && here <= to : here >= from || here <= to;
    if (on) return id;
    let start = yearly ? `${year}-${from}` : from;
    if (yearly && start < date) start = `${year + 1}-${from}`;
    const wait = day(start) - day(date);
    if (wait > 0 && (!best || wait < best.wait)) best = {id, wait};
  }
  return best?.id ?? 'christmas';
}

export function presets(today: Today): Preset[] {
  const festival = nextFestival(today);
  return [
    {id: 'night-rain', label: 'Night rain', words: {weather: 'rain', hour: '22'}},
    {id: 'golden', label: 'Golden hour clear', words: {weather: 'clear', hour: '17'}},
    {id: 'noon', label: 'Noon clear', words: {weather: 'clear', hour: '12'}},
    {id: 'storm', label: 'Storm', words: {weather: 'storm', hour: '15'}},
    {id: 'misty-night', label: 'Misty night', words: {weather: 'mist', hour: '22'}},
    {id: 'festival-night', label: `Festival night (${festival})`, words: {weather: 'clear', hour: '22', festival}},
  ];
}
