/* the entrance: he swings in whenever the site opens on its first stop */
import {reduced} from '@/app/store';
import type {Engine} from './engine';
import {PERIOD} from '@/engine/flight/clock';

/** seconds after touchdown: his name stands until the first, and by the second the camera is where the page wants it */
export const LANDED = 0.75,
  SETTLED = 1.4;
/** where on the way from the second stop he is when the loader opens, 1 at that stop */
const FROM = 0.74;

const root = document.documentElement;

/** not on a link to another stop or to a window over the city, nor for less motion */
export const wantsIntro = () => !reduced && scrollY <= 40 && location.hash.length <= 1;

/** he is already swinging down the avenue toward the first stop; only the camera is special */
export function startIntro({trip, legs}: Engine) {
  Object.assign(trip, {
    intro: 0,
    goal: 0,
    leg: 0,
    tau: legs[0].T * FROM,
    at: null,
    dir: -1,
    rate: -PERIOD,
    snap: true,
    hurry: false,
  });
  root.classList.add('intro');
}

export function endIntro({trip}: Engine) {
  if (trip.intro === null) return;
  trip.intro = null;
  root.classList.remove('intro', 'named');
}
