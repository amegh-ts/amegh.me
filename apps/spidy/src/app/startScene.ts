/* waits for the hero's body and for the fonts drawn into signs, then starts the city */
import {loadKit} from '@/engine/hero/suit';
import {stops} from '@/stops/scenes';
import type {Page} from '@/engine/flight/clock';
import {extras} from '@/features/extras';
import {createCity} from '@/engine/core/city';
import {lastWeather, loadWeather} from '@/content/weather';
import {setMood} from '@/engine/sky/mood';
import {moodOf} from '@/features/weather/mood';
import {noCity} from './noCity';
import {smallHero} from './smallHero';

/** returns a cleanup */
export function startScene(canvas: HTMLCanvasElement, page: Page) {
  const root = document.documentElement;
  let stop = () => {},
    gone = false,
    cap = 0;
  const life = new AbortController();
  /* lost at the start or later: what is left is the plain page */
  canvas.addEventListener('webglcontextlost', noCity, {signal: life.signal});
  const fonts = Promise.race([
    Promise.allSettled([document.fonts.load('40px Bangers'), document.fonts.load('700 30px "Barlow Condensed"')]),
    new Promise(done => (cap = window.setTimeout(done, 1500))),
  ]);
  /* the city opens in the weather last seen, and in today's if that answers in time */
  const last = lastWeather();
  if (last) setMood(moodOf(last, new Date()));
  const sky = loadWeather().then(w => w && !gone && setMood(moodOf(w, new Date())));
  Promise.all([loadKit(smallHero()), fonts])
    .then(([kit]) => {
      if (gone) return;
      const city = createCity(canvas, page, kit, stops, extras, last ? undefined : sky);
      stop = city.dispose;
      return city.ready;
    })
    .catch((err: unknown) => {
      if (gone) return;
      /* without 3D the page is a plain, readable list of cards */
      console.warn('3D scene unavailable:', err);
      stop();
      stop = () => {};
      canvas.hidden = true;
      noCity();
    })
    .finally(() => !gone && root.classList.add('ready'));
  return () => {
    gone = true;
    life.abort();
    clearTimeout(cap);
    stop();
  };
}
