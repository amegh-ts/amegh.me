import {word} from './forced';
/* what the visitor chose in Options. Read before anything loads, so this file imports nothing */
export type Graphics = 'auto' | 'low' | 'high';
export type Choice = 'plain' | 'calm' | 'tilt' | 'quality';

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
const asked = (name: Choice) => word(name);

/** the city is left out altogether. ?plain=1 and ?plain=0 set it too */
export function wantsPlain() {
  const url = asked('plain');
  if (url === '1' || url === '0') {
    save('plain', url);
    return url === '1';
  }
  return stored('plain') === '1';
}

export const systemCalm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
/** less motion: the visitor's own choice, else the system's */
export function wantsCalm() {
  const own = (import.meta.env.DEV && word('calm')) || stored('calm');
  return own === '1' || (own !== '0' && systemCalm());
}

/** ?quality=low|high|auto wins for this page, to check each one */
export function graphics(): Graphics {
  const value = asked('quality') ?? stored('quality');
  return value === 'low' || value === 'high' ? value : 'auto';
}

export const wantsTilt = () => stored('tilt') === '1';

/** switches that only take effect from the start: keeps the choice and loads the same stop again */
export function reloadWith(name: 'plain' | 'calm', on: boolean) {
  const kept = save(name, on ? '1' : '0'),
    url = new URL(location.href);
  if (name === 'plain') {
    if (kept) url.searchParams.delete('plain');
    else url.searchParams.set('plain', on ? '1' : '0');
  }
  history.replaceState(history.state, '', url);
  location.reload();
}
