/* pictures of the city, one for each stop, for a device that cannot run it or while it is late. The page is the same:
   the cards, the menu and the stops work as they do over the live city.
   The pictures are photographs of our own city, see CONTRIBUTING.md */
import {tryCity} from '@/app/begin';
import {store} from '@/app/store';
import {STOP_IDS} from '@/content/types';
import './pictures.css';

const SHOTS = import.meta.glob<string>('./shots/*.webp', {eager: true, query: '?url', import: 'default'});
/** the page opens even if the first picture does not come */
const COMING = 3000;

/** the city's clock is Kozhikode's: UTC+5:30 */
export function pictureOf(stop: number, wide: boolean, now = Date.now()) {
  const hour = (((now / 3_600_000 + 5.5) % 24) + 24) % 24,
    when = hour >= 6 && hour < 18.5 ? 'day' : 'night';
  return SHOTS[`./shots/${STOP_IDS[stop]}-${wide ? 'wide' : 'tall'}-${when}.webp`];
}

let end: (() => void) | null = null;

/** `instead`: there will be no city this time, and a button asks for it. `meanwhile`: it is on its way */
export function showPictures(why: 'instead' | 'meanwhile') {
  const root = document.documentElement,
    had = document.getElementById('pictures-note');
  /* the city may have been given up just before his entrance: the page must not wait for him */
  if (why === 'instead') root.classList.remove('intro', 'named');
  if (end) {
    if (had && why === 'instead') note(had, why);
    return;
  }
  const wide = matchMedia('(min-aspect-ratio:1)'),
    box = document.createElement('div'),
    says = document.createElement('p'),
    life = new AbortController();
  box.id = 'pictures';
  box.setAttribute('aria-hidden', 'true');
  says.id = 'pictures-note';
  says.setAttribute('role', 'status');
  note(says, why);
  document.getElementById('sky')?.after(box, says);
  root.classList.add('pictures');
  const ready = () => root.classList.add('ready');
  let at = -1,
    src = '';
  function lay() {
    const {current} = store.get(),
      next = pictureOf(current, wide.matches);
    if (current !== at) {
      at = current;
      store.set({shown: at, flight: null});
    }
    if (!next || next === src) return;
    src = next;
    const image = new Image(),
      before = [...box.children];
    image.alt = '';
    image.decoding = 'async';
    image.onload = () => {
      ready();
      image.classList.add('on');
      setTimeout(() => before.forEach(b => b.remove()), 400);
      /* the next one is fetched ahead */
      const then = pictureOf(Math.min(at + 1, STOP_IDS.length - 1), wide.matches);
      if (then && src === next) new Image().src = then;
    };
    image.onerror = ready;
    image.src = next;
    box.append(image);
  }
  const quiet = store.subscribe(lay);
  wide.addEventListener('change', lay, {signal: life.signal});
  const timer = setTimeout(ready, COMING);
  lay();
  end = () => {
    end = null;
    clearTimeout(timer);
    quiet();
    life.abort();
    says.remove();
    root.classList.remove('pictures');
    box.classList.add('gone');
    setTimeout(() => box.remove(), 600);
  };
}

/** the city is there: the picture melts into it */
export const hidePictures = () => end?.();

function note(p: HTMLElement, why: 'instead' | 'meanwhile') {
  if (why === 'meanwhile') {
    p.textContent = 'The 3D city is still loading';
    return;
  }
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Try the 3D city';
  button.onclick = tryCity;
  p.replaceChildren('Showing pictures on this device. ', button);
}
