/* waits for the hero's body and for the fonts drawn into signs, then starts the city */
import {loadKit} from '@/engine/hero/suit';
import {stops} from '@/stops/scenes';
import type {Page} from '@/engine/flight/clock';
import {extras} from '@/features/extras';
import {createCity} from '@/engine/core/city';

/** returns a cleanup */
export function startScene(canvas: HTMLCanvasElement, page: Page) {
  const root = document.documentElement;
  let stop = () => {},
    gone = false,
    cap = 0;
  const fonts = Promise.race([
    Promise.allSettled([document.fonts.load('40px Bangers'), document.fonts.load('700 30px "Barlow Condensed"')]),
    new Promise(done => (cap = window.setTimeout(done, 1500))),
  ]);
  Promise.all([loadKit(), fonts])
    .then(([kit]) => {
      if (!gone) stop = createCity(canvas, page, kit, stops, extras);
    })
    .catch((err: unknown) => {
      if (gone) return;
      /* without 3D the page is a plain, readable list of cards */
      console.warn('3D scene unavailable:', err);
      root.classList.remove('gl');
    })
    .finally(() => !gone && root.classList.add('ready'));
  return () => {
    gone = true;
    clearTimeout(cap);
    stop();
  };
}
