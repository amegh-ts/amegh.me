/* The résumé opens over the running city, at its own address, and closes straight back to it: nothing is loaded again,
   so no portal. The page at /bugle stays what it was for everybody else.
   It has a history entry of its own. Back and Forward to and from it are answered here, and nothing else on the page
   hears of them: the city stays on the stop, and at the scroll place, where it was left */
import {store} from '@/app/store';
import {opensOver} from './click';

export const TITLE = 'Résumé of Amegh T S, full-stack developer';

/** kept in history.state: the hash of the entry it was opened over */
interface Entry {
  from: string;
}

const load = () => import('./layer');

export function watchResume() {
  let inside: Entry | null = null,
    /* the hash behind the entry, kept for the hashchange that follows a popstate */
    behind = '',
    wanted = false,
    opener: HTMLAnchorElement | null = null,
    title = '';

  const live = () => {
    const c = document.documentElement.classList;
    return c.contains('gl') && !c.contains('plain');
  };

  const show = () => {
    if (wanted) return;
    wanted = true;
    title = document.title;
    document.title = TITLE;
    store.set({resume: true});
    load().then(
      m => void (wanted && m.openLayer(leave, () => wanted)),
      /* its code did not come: the page itself still does */
      () => wanted && location.assign('/bugle'),
    );
  };

  const hide = () => {
    if (!wanted) return;
    wanted = false;
    document.title = title;
    load().then(
      m => !wanted && m.closeLayer(),
      () => {},
    );
    store.set({resume: false});
    opener?.focus({preventScroll: true});
  };

  function leave() {
    hide();
    if (history.state?.resume) history.back();
  }

  const linkIn = (e: Event) => (e.target as Element).closest?.<HTMLAnchorElement>('a[href]');
  document.addEventListener('click', e => {
    const a = linkIn(e);
    if (!a || !opensOver(e, a, {live: live(), origin: location.origin})) return;
    e.preventDefault();
    opener = a;
    inside = {from: location.hash};
    behind = inside.from;
    history.pushState({resume: inside}, '', '/bugle');
    show();
  });

  /* the code is taken before it is asked for */
  const meant = (e: Event) => {
    const a = linkIn(e);
    if (a && a.pathname === '/bugle' && a.origin === location.origin && live())
      load().then(
        m => m.prepare(),
        () => {},
      );
  };
  for (const type of ['pointerover', 'pointerdown', 'focusin'])
    document.addEventListener(type, meant, {capture: true, passive: true});

  /* capture: these run before the scroll controller's, the reader's and the credits' own */
  addEventListener(
    'popstate',
    e => {
      const entry: Entry | undefined = e.state?.resume;
      if (entry) {
        inside = entry;
        behind = entry.from;
        e.stopImmediatePropagation();
        show();
      } else if (inside) {
        inside = null;
        hide();
        /* a jump of several entries lands somewhere else: the page has to follow that one */
        if (location.hash === behind) e.stopImmediatePropagation();
      }
    },
    {capture: true},
  );
  addEventListener(
    'hashchange',
    e => {
      const from = new URL(e.oldURL),
        to = new URL(e.newURL);
      if (to.pathname === '/bugle' || (from.pathname === '/bugle' && to.hash === behind)) e.stopImmediatePropagation();
    },
    {capture: true},
  );
}
