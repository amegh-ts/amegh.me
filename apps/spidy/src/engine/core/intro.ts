/* the entrance plays once a day; coming back lands straight on the page */
import {reduced} from '@/app/store';
import type {Engine} from './engine';
import {PERIOD} from '@/engine/flight/clock';

const SEEN = 'spidy-entrance';
const root = document.documentElement;

export const wantsIntro = () => {
  if (reduced || scrollY > 40) return false;
  try {
    return Date.now() - Number(localStorage.getItem(SEEN) || 0) > 864e5;
  } catch {
    return true;
  }
};

/** he is already swinging down the avenue toward the first stop; only the camera is special */
export function startIntro({trip, legs}: Engine) {
  Object.assign(trip, {
    intro: 0,
    goal: 0,
    leg: 0,
    tau: legs[0].T * 0.86,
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
  try {
    localStorage.setItem(SEEN, String(Date.now()));
  } catch {
    /* private mode */
  }
  trip.intro = null;
  root.classList.remove('intro', 'named');
}
