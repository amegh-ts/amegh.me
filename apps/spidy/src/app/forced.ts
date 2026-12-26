/* the words of the address that force a value: season, weather, hour and the like. In development the panel may set
 * them too, for this tab only and without navigating; the site as built only ever reads the address */

const KEY = 'spidy-forced';

/** a word the panel set; null takes it off even where the address has it */
type Words = Record<string, string | null>;

let kept: Words | null = null;
const address = () => (typeof location === 'undefined' ? '' : location.search);

function held(): Words {
  if (kept) return kept;
  kept = {};
  try {
    kept = JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as Words;
  } catch {
    /* private mode, or something else wrote there */
  }
  /* what the address says wins for the load it arrived with */
  for (const name of new URLSearchParams(address()).keys()) delete kept[name];
  return kept;
}

/** the address's query, with what the panel has set laid over it */
export function query(): string {
  const url = address();
  if (!import.meta.env.DEV) return url;
  const words = Object.entries(held());
  if (!words.length) return url;
  const all = new URLSearchParams(url);
  for (const [name, value] of words)
    if (value === null) all.delete(name);
    else all.set(name, value);
  return `?${all.toString().replace(/%2C/gi, ',')}`;
}

export const word = (name: string) => new URLSearchParams(query()).get(name);

function keep(words: Words) {
  kept = words;
  try {
    if (Object.keys(words).length) sessionStorage.setItem(KEY, JSON.stringify(words));
    else sessionStorage.removeItem(KEY);
  } catch {
    /* it lasts as long as the page then */
  }
}

/** development only: set words for this tab */
export const force = (changes: Words) => keep({...held(), ...changes});

/** development only: back to the real date, the live weather and automatic graphics, whatever the address says */
export function unforce() {
  const off: Words = {};
  for (const name of new URLSearchParams(address()).keys())
    if (['season', 'weather', 'hour', 'festival', 'github', 'quality'].includes(name)) off[name] = null;
  keep(off);
}
