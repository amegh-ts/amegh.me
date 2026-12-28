/* which clicks open the résumé over the city. Every other one goes to the page at /bugle, as a link does */

export interface Click {
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  defaultPrevented: boolean;
}
export type Link = Pick<HTMLAnchorElement, 'origin' | 'pathname' | 'search' | 'hash' | 'target'> & {
  hasAttribute(name: string): boolean;
};

export function opensOver(e: Click, a: Link, {live, origin}: {live: boolean; origin: string}) {
  if (!live || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return false;
  if (a.hasAttribute('download') || (a.target && a.target !== '_self')) return false;
  return a.origin === origin && a.pathname === '/bugle' && !a.search && !a.hash;
}
