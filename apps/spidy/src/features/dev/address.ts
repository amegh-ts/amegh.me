/* a plain link to what is on screen, and the panel's choice of festivals. No switch is ever written into an address */

export interface Place {
  href: string;
  /** stop on screen */ stop: string;
  issue: string | null;
  credits: boolean;
}

export function stopAddress({href, stop, issue, credits}: Place) {
  const now = new URL(href),
    url = new URL(now.pathname, now.origin);
  url.hash = issue ? `issue-${issue}` : credits ? 'credits' : stop === 'cover' ? '' : stop;
  return url.href;
}

/** up to two festivals by hand: a third pushes out the older one, a chosen one is taken off again */
export function toggleFestival(asked: string | null, id: string): string | null {
  const now = asked && asked !== 'none' ? asked.split(',') : [],
    next = now.includes(id) ? now.filter(x => x !== id) : [...now, id].slice(-2);
  return next.length ? next.join(',') : null;
}
