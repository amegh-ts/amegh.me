/* from a button on one card to another stop: he flies there, and the keyboard lands on its card */
import {bridge, reduced, store} from '@/app/store';
import {STOP_IDS, type StopId} from '@/content/types';

export function flyTo(id: StopId) {
  const i = STOP_IDS.indexOf(id),
    card = document.getElementById(id)?.querySelector<HTMLElement>('.copy');
  bridge.goTo(i);
  if (!card) return;
  const land = () => {
    card.tabIndex = -1;
    card.focus({preventScroll: true});
  };
  /* focus would show the card at once, so it waits until the card has landed with him */
  if (reduced || !document.documentElement.classList.contains('gl') || store.get().shown === i) return land();
  const off = store.subscribe(() => {
    const {current, shown} = store.get();
    if (current !== i) off();
    else if (shown === i) {
      off();
      land();
    }
  });
}
