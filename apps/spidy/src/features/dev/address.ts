/* the address words the site understands, and the address that brings the present state back */

/** words worth carrying into a shared address */
export const KEPT = ['season', 'festival', 'weather', 'hour', 'github', 'quality', 'plain'] as const;

/** `null` takes a word out */
export type Changes = Record<string, string | null>;

export function setParams(href: string, changes: Changes) {
  const url = new URL(href);
  for (const [name, value] of Object.entries(changes)) {
    if (value === null) url.searchParams.delete(name);
    else url.searchParams.set(name, value);
  }
  /* two festivals read better with a plain comma */
  url.search = url.search.replace(/%2C/gi, ',');
  return url.href;
}

export interface Place {
  href: string;
  /** stop on screen */ stop: string;
  issue: string | null;
  credits: boolean;
  graphics: string;
  plain: boolean;
}

export function stateAddress({href, stop, issue, credits, graphics, plain}: Place) {
  const now = new URL(href),
    url = new URL(now.pathname, now.origin);
  for (const name of KEPT) {
    const value = now.searchParams.get(name);
    if (value !== null) url.searchParams.set(name, value);
  }
  url.hash = issue ? `issue-${issue}` : credits ? 'credits' : stop === 'cover' ? '' : stop;
  return setParams(url.href, {
    quality: graphics === 'auto' ? null : graphics,
    plain: plain ? '1' : null,
  });
}

/** up to two festivals by hand: a third pushes out the older one, a chosen one is taken off again */
export function toggleFestival(asked: string | null, id: string): string | null {
  const now = asked && asked !== 'none' ? asked.split(',') : [],
    next = now.includes(id) ? now.filter(x => x !== id) : [...now, id].slice(-2);
  return next.length ? next.join(',') : null;
}
