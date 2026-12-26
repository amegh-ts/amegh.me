/* what the status strip says: each thing on screen, and whether it is forced */

export type Word = 'hour' | 'weather' | 'season' | 'festival' | 'graphics' | 'calm' | 'github' | 'clock' | 'overlays';

export interface Item {
  id: 'stop' | 'frame' | Word;
  label: string;
  value: string;
  forced: boolean;
}

export interface Seen {
  /** forced words, as a query */ words: string;
  stop: string;
  /** hour in Kozhikode */ hour: number;
  weather: string;
  season: string;
  festivals: string[];
  graphics: {mode: string; level: number; extras: boolean; held: number | 'cine' | null} | null;
  frameMs: number;
  paused: boolean;
  speed: number;
  overlays: number;
}

export function statusItems(s: Seen): Item[] {
  const words = new URLSearchParams(s.words),
    get = (name: string) => words.get(name),
    /* the city reads an hour only along with a made-up sky */
    hour = get('weather') ? (get('hour') ?? '12') : null,
    g = s.graphics,
    out: Item[] = [];
  const add = (id: Item['id'], label: string, value: string, forced = false) => out.push({id, label, value, forced});
  add('stop', 'Stop', s.stop);
  add('hour', 'Hour', `${hour ?? s.hour}:00`, get('hour') !== null);
  add('weather', 'Sky', get('weather') ?? s.weather, get('weather') !== null);
  add('season', 'Season', get('season') ?? s.season, get('season') !== null);
  add('festival', 'Festival', s.festivals.join(', ') || 'none', get('festival') !== null);
  add(
    'graphics',
    'Graphics',
    g ? `${g.held === null ? g.mode : 'held'} L${g.level}${g.extras ? ' + cine' : ''}` : 'no city',
    !!g && (g.held !== null || get('quality') !== null),
  );
  add('frame', 'Frame', s.frameMs ? `${s.frameMs.toFixed(1)} ms` : '...');
  if (get('calm') !== null) add('calm', 'Less motion', get('calm') === '1' ? 'on' : 'off', true);
  if (get('github') !== null) add('github', 'Headlines', get('github')!, true);
  if (s.paused || s.speed !== 1) add('clock', 'Clock', s.paused ? 'paused' : `${s.speed}x`, true);
  if (s.overlays) add('overlays', 'Overlays', String(s.overlays), true);
  return out;
}
