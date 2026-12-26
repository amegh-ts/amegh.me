/* the words that force a value: season, weather, hour and the like. Only the developer panel sets them, for this tab and
 * without navigating. The site as built has none, and nothing is ever read from the address */

type Words = Record<string, string>;
/** null takes a word off */
type Changes = Record<string, string | null>;

let kept: Words | null = null;

function held(): Words {
  if (kept) return kept;
  kept = {};
  try {
    kept = JSON.parse(sessionStorage.getItem('spidy-forced') ?? '{}') as Words;
  } catch {
    /* private mode, or something else wrote there */
  }
  return kept;
}

/** what is forced, written like a query (`?weather=rain&hour=21`); empty in the site as built */
export function query(): string {
  if (!import.meta.env.DEV) return '';
  const words = new URLSearchParams(held()).toString();
  return words && `?${words.replace(/%2C/gi, ',')}`;
}

export const word = (name: string) => (import.meta.env.DEV ? new URLSearchParams(query()).get(name) : null);

function keep(words: Words) {
  kept = words;
  try {
    if (Object.keys(words).length) sessionStorage.setItem('spidy-forced', JSON.stringify(words));
    else sessionStorage.removeItem('spidy-forced');
  } catch {
    /* it lasts as long as the page then */
  }
}

/** development only: set words for this tab */
export function force(changes: Changes) {
  const words = {...held()};
  for (const [name, value] of Object.entries(changes))
    if (value === null) delete words[name];
    else words[name] = value;
  keep(words);
}

/** development only: back to the real date, the live weather and automatic graphics */
export const unforce = () => keep({});
