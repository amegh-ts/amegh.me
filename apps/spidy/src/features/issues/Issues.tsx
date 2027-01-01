import {type ComponentType, useEffect, useRef, useState} from 'react';
import {bridge, store, useStore} from '@/app/store';
import {STOP_IDS} from '@/content/types';
import {ISSUE_IDS, type IssueId} from '@/content/issues/types';
import {useLinger} from '@/ui/useLinger';
import type {ReaderProps} from './Reader';

const fromHash = () => ISSUE_IDS.find(id => location.hash === '#issue-' + id) ?? null;

/** fetches the reader and takes the pictures of an issue before it is asked for */
function warm(id: IssueId) {
  Promise.all([import('./Reader'), import('./art'), import('./art/hero')]).then(
    ([, art, hero]) => hero.warm(id, art.comics[id].shots),
    () => {},
  );
}

/** puts the focus on `button` as soon as it can take it, unless the visitor has put it somewhere already */
function returnFocus(button: HTMLElement | null) {
  const lost = () => !document.activeElement || document.activeElement === document.body;
  let tries = 0,
    timer = 0;
  const attempt = () => {
    if (!lost()) return;
    button?.focus({preventScroll: true});
    if (!lost()) return;
    if (++tries < 150) timer = window.setTimeout(attempt, 100);
    else {
      const heading = document.querySelector<HTMLElement>('.stop.in :is(h1, h2)');
      if (heading) heading.tabIndex = -1;
      heading?.focus({preventScroll: true});
    }
  };
  timer = window.setTimeout(attempt, 0);
  return () => clearTimeout(timer);
}

/** Watches for a case study button or an #issue- address. The reader itself loads only then. */
export function Issues() {
  const open = useStore(s => s.issue),
    {shown: seen, leaving} = useLinger(open);
  const [Reader, setReader] = useState<ComponentType<ReaderProps> | null>(null);
  const opener = useRef<HTMLAnchorElement | null>(null),
    failed = useRef(false),
    shown = useRef<IssueId | null>(null);

  useEffect(() => {
    const life = new AbortController(),
      {signal} = life;
    const follow = () => store.set({issue: fromHash()});
    follow();
    addEventListener('popstate', follow, {signal});
    addEventListener('hashchange', follow, {signal});
    document.addEventListener(
      'click',
      e => {
        const a = (e.target as Element).closest?.<HTMLAnchorElement>('a[data-issue]');
        if (!a || failed.current || e.defaultPrevented) return;
        if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        opener.current = a;
        const id = a.dataset.issue as IssueId;
        history.pushState({issue: true}, '', '#issue-' + id);
        store.set({issue: id});
      },
      {signal},
    );

    /* a pointer that rests on the button, the keyboard reaching it, or a finger going down */
    let rest = 0;
    const meant = (e: Event) => {
      const id = (e.target as Element).closest?.<HTMLAnchorElement>('a[data-issue]')?.dataset.issue as IssueId;
      clearTimeout(rest);
      if (id) rest = window.setTimeout(warm, e.type === 'pointerover' ? 90 : 0, id);
    };
    for (const type of ['pointerover', 'pointerdown', 'focusin'])
      document.addEventListener(type, meant, {signal, capture: true, passive: true});
    return () => {
      clearTimeout(rest);
      life.abort();
    };
  }, []);

  useEffect(() => {
    if (!open || Reader) return;
    import('./Reader').then(
      m => setReader(() => m.default),
      () => {
        /* the old page on the main site still tells the story */
        failed.current = true;
        store.set({issue: null});
        if (opener.current) location.assign(opener.current.href);
      },
    );
  }, [open, Reader]);

  /* back to where the visitor was, button and all. An issue opened by its address has no button to go back to:
     the card of its stop takes the focus once it has landed, or else the heading of the stop on screen. All of it once
     the window is off the page, as until then it holds the focus */
  useEffect(() => {
    const was = shown.current;
    shown.current = seen;
    if (seen || !was) return;
    const a = opener.current ?? document.querySelector<HTMLAnchorElement>(`a[data-issue="${was}"]`);
    opener.current = null;
    return returnFocus(a);
  }, [seen]);

  const close = () => {
    const was = store.get().issue;
    if (!was) return;
    store.set({issue: null});
    if (history.state?.issue) history.back();
    else {
      history.replaceState(null, '', location.pathname + location.search + '#' + was);
      /* the address may have opened another issue first: the page goes to the stop it now names */
      bridge.goTo(STOP_IDS.indexOf(was));
    }
  };
  const swap = (id: IssueId) => {
    history.replaceState(history.state, '', '#issue-' + id);
    store.set({issue: id});
  };

  return Reader && seen ? <Reader id={seen} leaving={leaving} close={close} swap={swap} /> : null;
}
