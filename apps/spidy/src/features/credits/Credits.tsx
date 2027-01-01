import {lazy, Suspense, useEffect, useLayoutEffect, useRef} from 'react';
import {store, useStore} from '@/app/store';
import {Loads} from '@/ui/Loads';
import {useLinger} from '@/ui/useLinger';
import {addressBehind, HASH} from './history';
import './credits-shell.css';

/* the show brings its own art, so it only loads when somebody asks for it */
const Show = lazy(() => import('./CreditsShow'));

/** the way out. Back goes to where the visitor was; a shared link just loses its ending */
function leave() {
  if (history.state?.credits) return history.back();
  history.replaceState(null, '', addressBehind(location.pathname, location.search, store.get().current));
  store.set({credits: false});
}

/** The end credits, over the whole window. #credits in the address opens them */
export function Credits() {
  const open = useStore(s => s.credits),
    {shown, leaving} = useLinger(open || null),
    box = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const follow = () => store.set({credits: location.hash === HASH});
    follow();
    addEventListener('popstate', follow);
    addEventListener('hashchange', follow);
    return () => {
      removeEventListener('popstate', follow);
      removeEventListener('hashchange', follow);
    };
  }, []);

  /* what happens in the theatre stays there: the city must not take the scroll, swipes or keys.
     Clicks still pass, React listens for them further up */
  useEffect(() => {
    const d = box.current!,
      keep = (e: Event) => e.stopPropagation(),
      kinds = ['wheel', 'keydown', 'pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'touchend'];
    kinds.forEach(k => d.addEventListener(k, keep, {passive: true}));
    return () => kinds.forEach(k => d.removeEventListener(k, keep));
  }, []);

  useEffect(() => {
    const d = box.current!;
    if (open && !d.open) {
      if (location.hash !== HASH) history.pushState({credits: true}, '', location.pathname + location.search + HASH);
      d.showModal();
      d.focus();
    }
  }, [open]);
  /* before the picture in which it is no longer leaving, or it would show once more */
  useLayoutEffect(() => {
    if (!shown && box.current!.open) box.current!.close();
  }, [shown]);

  return (
    <dialog
      id="credits"
      ref={box}
      className={leaving}
      tabIndex={-1}
      aria-label="End credits"
      onCancel={e => {
        e.preventDefault();
        leave();
      }}
      onClose={() => store.get().credits && leave()}
    >
      {shown && (
        <Loads close={leave}>
          <Suspense fallback={null}>
            <Show close={leave} />
          </Suspense>
        </Loads>
      )}
    </dialog>
  );
}
