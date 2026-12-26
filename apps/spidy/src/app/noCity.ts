/* 3D was wanted and cannot be had: the page becomes the plain list of cards, and says why */
import {noCityLine} from '@/content/nocity';

export function noCity() {
  const root = document.documentElement,
    /* there was a city on the page to take away */
    was = root.classList.contains('gl');
  root.classList.remove('gl', 'anim', 'intro', 'named', 'stepped', 'railed');
  /* the scroll takes the page's new shape as it does a window's */
  if (was) dispatchEvent(new Event('resize'));
  if (document.getElementById('no-city')) return;
  const line = document.createElement('p');
  line.id = 'no-city';
  line.setAttribute('role', 'status');
  line.textContent = noCityLine;
  line.style.cssText =
    'width:fit-content;max-width:calc(100% - 32px);margin:0 auto;padding:8px 16px;background:var(--paper);' +
    'border:3px solid var(--ink);box-shadow:4px 4px 0 var(--ink);font:700 18px var(--head);text-align:center';
  document.querySelector('main')?.prepend(line);
}
