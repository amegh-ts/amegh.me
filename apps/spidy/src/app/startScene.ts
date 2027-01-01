/* waits for the hero's body and for the fonts drawn into signs, then starts the city. It is watched all the way: a city
   that is late, or too much for the device, never holds the page up */
import {loadKit} from '@/engine/hero/suit';
import {stops} from '@/stops/scenes';
import type {Page} from '@/engine/flight/clock';
import {extras} from '@/features/extras';
import {createCity} from '@/engine/core/city';
import {lastWeather, loadWeather} from '@/content/weather';
import {setMood} from '@/engine/sky/mood';
import {moodOf} from '@/features/weather/mood';
import {hidePictures, showPictures} from '@/features/pictures/show';
import {type Begin, lostIt, wasAsked} from './begin';
import {smallHero} from './smallHero';
import {verdict} from './patience';

/** `over`: called once, with whether the city is there. Returns a cleanup */
export function startScene(canvas: HTMLCanvasElement, page: Page, as: Begin, over: (there: boolean) => void) {
  const root = document.documentElement,
    asked = wasAsked();
  let stop = () => {},
    gone = false,
    cap = 0,
    began: number | null = null,
    share = 0,
    told = 0,
    /* the city waits for his files. That says nothing about the device */
    waiting = false,
    ready = false,
    /* a hidden page gets next to no time: the clock stands still for it */
    away = 0,
    hidden = document.hidden ? performance.now() : 0;
  const life = new AbortController(),
    {signal} = life,
    making = new AbortController();
  const giveUp = (why: unknown) => {
    if (gone || making.signal.aborted) return;
    console.warn('3D scene unavailable:', why);
    making.abort();
    clearInterval(watch);
    stop();
    stop = () => {};
    canvas.hidden = true;
    over(false);
    showPictures('instead');
  };
  const clock = () => performance.now() - away;
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) hidden = performance.now();
      else away += performance.now() - hidden;
    },
    {signal},
  );
  const look = () => {
    if (ready || gone || making.signal.aborted || document.hidden) return;
    const now = verdict(clock(), waiting ? null : began, share, told, asked);
    if (now === 'stop') giveUp('too slow on this device');
    else if (now === 'aside') showPictures('meanwhile');
  };
  const watch = window.setInterval(look, 250);
  /* lost at the start or later: the pictures take over */
  canvas.addEventListener(
    'webglcontextlost',
    () => {
      if (ready) lostIt(as);
      giveUp('the graphics device was lost');
    },
    {signal},
  );
  const fonts = Promise.race([
    Promise.allSettled([document.fonts.load('40px Bangers'), document.fonts.load('700 30px "Barlow Condensed"')]),
    new Promise(done => (cap = window.setTimeout(done, 1500))),
  ]);
  /* the city opens in the weather last seen, and in today's if that answers in time */
  const last = lastWeather();
  if (last) setMood(moodOf(last, new Date()));
  const sky = loadWeather().then(w => w && !gone && setMood(moodOf(w, new Date())));
  const kit = loadKit(smallHero());
  /* the ground needs only the fonts, for its signs. On a phone line his files take a second longer */
  const arriving = async () => {
    await fonts;
    const from = clock();
    waiting = true;
    const here = await kit;
    waiting = false;
    began = (began ?? from) + clock() - from;
    return here;
  };
  kit.catch(() => {});
  fonts
    .then(async () => {
      if (gone || making.signal.aborted) return;
      began = clock();
      const city = await createCity(
        canvas,
        page,
        arriving(),
        stops,
        extras,
        {
          signal: making.signal,
          light: as !== 'full',
          report(done) {
            share = done;
            told = clock();
            look();
          },
        },
        last ? undefined : sky,
      );
      stop = city.dispose;
      await city.ready;
      if (gone || making.signal.aborted) return;
      ready = true;
      clearInterval(watch);
      over(true);
      hidePictures();
      root.classList.add('ready');
    })
    .catch(giveUp);
  return () => {
    gone = true;
    life.abort();
    making.abort();
    clearTimeout(cap);
    clearInterval(watch);
    stop();
  };
}
