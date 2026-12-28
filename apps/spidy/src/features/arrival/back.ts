/* one who read the résumé as a page of its own has seen the city load already: the way back plays no portal. A mark
   for this tab, taken once, and only on the way back from there, so that a reload is an ordinary visit */

const MARK = 'spidy-read',
  /* the résumé's page is loading the city itself */
  NOW = 'now';

/** on the résumé's page. It is told the stop only where that page took over from the window over the city, as on a
    reload of it */
export function markRead() {
  try {
    sessionStorage.setItem(MARK, history.state?.resume?.from ?? '');
  } catch {
    /* no storage: the portal plays */
  }
}

/** also on the résumé's page. After a reload there, the browser may take Back to the city's entry for a move within
    the same document: only the address changes, so the city has to be loaded */
export function watchBack() {
  addEventListener('popstate', () => {
    if (location.pathname === '/bugle') return;
    try {
      sessionStorage.setItem(MARK, NOW);
    } catch {
      /* no storage: the portal plays */
    }
    location.reload();
  });
}

/** on the city's page: the hash of the stop to return to ('' if not known), or null when not on the way back */
export function cameBack(): string | null {
  try {
    const mark = sessionStorage.getItem(MARK);
    if (mark === null) return null;
    sessionStorage.removeItem(MARK);
    if (mark === NOW) return '';
    const [way] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
    if (way?.type === 'back_forward') return mark;
    return way?.type === 'navigate' && new URL(document.referrer).pathname === '/bugle' ? mark : null;
  } catch {
    return null;
  }
}
