/* a card that cannot be seen cannot be clicked, reached by Tab or read out */
import {store} from '@/app/store';

/** the same three things the style sheet goes by: without motion a card is always on show */
export const locked = (animated: boolean, shown: boolean, focused: boolean) => animated && !shown && !focused;

/** keeps the card of stop `index` inert while it is off show. Returns a cleanup */
export function gate(panel: HTMLElement, index: number) {
  const life = new AbortController(),
    {signal} = life;
  const apply = () => {
    panel.inert = locked(
      document.documentElement.classList.contains('anim'),
      store.get().shown === index,
      panel.contains(document.activeElement),
    );
  };
  /* after the focus has settled: while it moves, it is nowhere */
  const later = () => void setTimeout(() => !signal.aborted && apply());
  /* Tab into a later stop brings its card in, so every card opens for as long as the browser picks the next one */
  document.addEventListener(
    'keydown',
    e => {
      if (e.key !== 'Tab') return;
      panel.inert = false;
      later();
    },
    {capture: true, signal},
  );
  panel.addEventListener('focusout', later, {signal});
  /* subscribed here and not through React: whoever waits for the card to focus it must find it open */
  const off = store.subscribe(apply);
  apply();
  /* the city may fail to start: the classes go, and every card must open */
  const classes = new MutationObserver(apply);
  classes.observe(document.documentElement, {attributeFilter: ['class']});
  return () => {
    life.abort();
    off();
    classes.disconnect();
  };
}
