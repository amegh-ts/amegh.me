/* the page reads well without any of this: script adds the address and the movement */
import {shownPath, universeOf} from './address';
import {makeBeats} from './beats';
import {makeGlitch} from './glitch';

const root = document.documentElement;
const find = (name: string) => document.querySelector<HTMLElement>(name)!;

find('#path').textContent = shownPath(location.pathname);
find('#universe').textContent = universeOf(location.pathname);
find('.where').hidden = false;

/* his picture once more for the glitch, copied out of the one on screen: asking for the file again, as a background or
   a mask, would download it again */
function copyHim(img: HTMLImageElement) {
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  canvas.getContext('2d')?.drawImage(img, 0, 0);
  canvas.toBlob(blob => blob && root.style.setProperty('--him', `url(${URL.createObjectURL(blob)})`));
}
const me = document.querySelector<HTMLImageElement>('.me')!;
if (me.complete && me.naturalWidth) copyHim(me);
else me.addEventListener('load', () => copyHim(me), {once: true});

const glitch = makeGlitch(root);
const beats = makeBeats(root, glitch.burst);
const quiet = matchMedia('(prefers-reduced-motion: reduce)');
const hold = find('.hold');
let held = false;

const moving = () => !held && !quiet.matches && !document.hidden;

function set() {
  root.classList.toggle('live', !quiet.matches);
  root.classList.toggle('still', held);
  root.classList.toggle('away', document.hidden);
  hold.hidden = quiet.matches;
  if (moving()) beats.start();
  else {
    beats.stop();
    glitch.calm();
  }
}

hold.addEventListener('click', () => {
  held = !held;
  hold.setAttribute('aria-pressed', String(held));
  set();
});
document.addEventListener('visibilitychange', set);
quiet.addEventListener('change', set);

document.addEventListener('click', event => {
  if (moving() && !(event.target as Element).closest('a, button')) glitch.burst();
});

/* the layers lean a little towards the pointer or the finger */
let x = 0;
let y = 0;
let waiting = false;
document.addEventListener(
  'pointermove',
  event => {
    x = (event.clientX / innerWidth) * 2 - 1;
    y = (event.clientY / innerHeight) * 2 - 1;
    if (waiting || !moving()) return;
    waiting = true;
    requestAnimationFrame(() => {
      waiting = false;
      for (const part of document.querySelectorAll<HTMLElement>('.dots, .panel, .web, .figure')) {
        part.style.setProperty('--px', x.toFixed(3));
        part.style.setProperty('--py', y.toFixed(3));
      }
    });
  },
  {passive: true},
);

set();
