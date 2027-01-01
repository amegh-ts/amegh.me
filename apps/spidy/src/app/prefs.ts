import {word} from './forced';
/* what the visitor chose in Options. Read before anything loads, so this file imports nothing */
export type Graphics = 'low' | 'medium' | 'high' | 'cine';
export type Choice = 'plain' | 'calm' | 'tilt' | 'quality' | 'grade' | 'fell';
export const LEVELS: readonly Graphics[] = ['low', 'medium', 'high', 'cine'];
const asLevel = (v: string | null) => LEVELS.find(l => l === v) ?? null;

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
const carried = (name: Choice) => {
  const start = `spidy-${name}=`,
    /* tests have no window */ held = globalThis.window?.name ?? '';
  return held.startsWith(start) ? held.slice(start.length) : null;
};
const load = (name: Choice, value: string) => {
  window.name = save(name, value) ? '' : `spidy-${name}=${value}`;
  location.reload();
};

/** the city is left out altogether */
export const wantsPlain = () => (carried('plain') ?? stored('plain')) === '1';

export const systemCalm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
/** less motion: the visitor's own choice, else the system's */
export function wantsCalm() {
  const own = (import.meta.env.DEV && word('calm')) || stored('calm');
  return own === '1' || (own !== '0' && systemCalm());
}

/** the level chosen in Options, null where the visitor left it to the device. The developer panel's wins while set */
export const picked = (): Graphics | null => {
  const forced = word('quality');
  return forced === null ? asLevel(carried('quality') ?? stored('quality')) : asLevel(forced);
};
/** the look is made into the city at the start: the choice is kept and the same stop loaded again */
export const pick = (level: Graphics | null) => load('quality', level ?? '');

/** what the frames of earlier visits said this device can do, null when it has not been here */
export const known = () => asLevel(stored('grade'));
/** it was too slow for its level: for a week it is not tried higher again */
const WEEK = 7 * 24 * 3600 * 1000;
const hasFallen = () => Date.now() - Number(stored('fell') ?? 0) < WEEK;
/** the frames say this device belongs a level lower, or could do with one more: the next visit begins there */
export function learn(from: Graphics, up: boolean, top: Graphics) {
  if (up && hasFallen()) return;
  if (!up) save('fell', String(Date.now()));
  const at = LEVELS.indexOf(from) + (up ? 1 : -1);
  save('grade', LEVELS[Math.max(0, Math.min(LEVELS.indexOf(top), at))]!);
}

export const wantsTilt = () => stored('tilt') === '1';

/** switches that only take effect from the start: keeps the choice and loads the same stop again */
export const reloadWith = (name: 'plain' | 'calm', on: boolean) => load(name, on ? '1' : '0');
