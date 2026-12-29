import {word} from './forced';
/* what the visitor chose in Options. Read before anything loads, so this file imports nothing */
export type Graphics = 'auto' | 'low' | 'medium' | 'high' | 'cine';
export type Choice = 'plain' | 'calm' | 'tilt' | 'quality' | 'level' | 'above' | 'fell';

const key = (name: Choice) => `spidy-${name}`;
const stored = (name: Choice) => {
  try {
    return localStorage.getItem(key(name));
  } catch {
    return null;
  }
};
/** false when private mode refuses to keep it */
export function save(name: Choice, value: string) {
  try {
    localStorage.setItem(key(name), value);
    return true;
  } catch {
    return false;
  }
}
/* where storage refuses a choice, it still has to outlive the reload its switch makes: the tab's name carries it */
const CARRIED = 'spidy-plain=';

/** the city is left out altogether */
export function wantsPlain() {
  const carried = window.name.startsWith(CARRIED) ? window.name.slice(CARRIED.length) : null;
  return (carried ?? stored('plain')) === '1';
}

export const systemCalm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
/** less motion: the visitor's own choice, else the system's */
export function wantsCalm() {
  const own = (import.meta.env.DEV && word('calm')) || stored('calm');
  return own === '1' || (own !== '0' && systemCalm());
}

/** the developer panel's level wins while it is set. Cine is chosen in Options only */
export function graphics(): Graphics {
  const forced = word('quality'),
    value = forced ?? stored('quality');
  return value === 'low' || value === 'medium' || value === 'high' || (value === 'cine' && forced === null)
    ? value
    : 'auto';
}

/** the level Auto came to on this machine, null when it has not been here */
export function knownLevel() {
  const kept = stored('level');
  return kept === null || kept === '' || !Number.isFinite(Number(kept)) ? null : Number(kept);
}
/** Auto tried a level above the full one and found it too much: not again for a week */
const WEEK = 7 * 24 * 3600 * 1000;
export const refuseAbove = () => void save('above', String(Date.now()));
export const mayGoAbove = () => !(Date.now() - Number(stored('above') ?? 0) < WEEK);

/** Auto climbed and could not stay: it is slower to try again for a week */
export const noteFall = () => void save('fell', String(Date.now()));
export const hasFallen = () => Date.now() - Number(stored('fell') ?? 0) < WEEK;

export const wantsTilt = () => stored('tilt') === '1';

/** switches that only take effect from the start: keeps the choice and loads the same stop again */
export function reloadWith(name: 'plain' | 'calm', on: boolean) {
  const value = on ? '1' : '0',
    kept = save(name, value);
  if (name === 'plain') window.name = kept ? '' : CARRIED + value;
  location.reload();
}
