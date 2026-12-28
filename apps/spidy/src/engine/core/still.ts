/* a picture of the cover shows until the live city has drawn: the site opens there, and a cold start takes seconds.
   Taken from the live site (clear weather, noon, dusk and night, a wide and a tall window) and laid over the canvas.
   Where the weather or the window's shape is not the picture's own, it is softened, so that the change to the live
   picture reads as coming into focus rather than as a jump. Where the portal plays as the loader the picture would
   only be hidden under it, so it is not laid. */
import {lastWeather} from '@/content/weather';
import {live} from '@/engine/core/shared';
import {wantsIntro} from '@/engine/core/intro';
import tallDusk from '@/engine/core/stills/tall-dusk.jpg';
import tallNight from '@/engine/core/stills/tall-night.jpg';
import tallNoon from '@/engine/core/stills/tall-noon.jpg';
import wideDusk from '@/engine/core/stills/wide-dusk.jpg';
import wideNight from '@/engine/core/stills/wide-night.jpg';
import wideNoon from '@/engine/core/stills/wide-noon.jpg';

const SHAPES = {
  wide: {aspect: 1280 / 760, noon: wideNoon, dusk: wideDusk, night: wideNight},
  tall: {aspect: 390 / 844, noon: tallNoon, dusk: tallDusk, night: tallNight},
};
const FADE = 600;

function lay(sky: HTMLElement) {
  const root = document.documentElement,
    aspect = innerWidth / Math.max(innerHeight, 1),
    shape = aspect < 1 ? SHAPES.tall : SHAPES.wide,
    /* the city's clock is Kozhikode's: UTC+5:30 */
    hour = (((Date.now() / 3_600_000 + 5.5) % 24) + 24) % 24,
    when = hour >= 7 && hour < 17 ? 'noon' : (hour >= 6 && hour < 7) || (hour >= 17 && hour < 19) ? 'dusk' : 'night',
    last = lastWeather(),
    soft = Math.abs(Math.log(aspect / shape.aspect)) > 0.15 || (!!last && last.kind !== 'clear');
  const img = new Image();
  img.alt = '';
  img.setAttribute('aria-hidden', 'true');
  img.dataset.still = when;
  Object.assign(img.style, {
    position: 'fixed',
    inset: '0',
    width: '100%',
    height: '100lvh',
    objectFit: 'cover',
    zIndex: '0',
    pointerEvents: 'none',
    opacity: '0',
    transition: `opacity ${FADE}ms`,
    ...(soft && {filter: 'blur(10px)', transform: 'scale(1.04)'}),
  });
  img.onload = () => {
    if (root.classList.contains('ready')) return;
    img.style.opacity = '1';
    live.stilled = true;
  };
  img.src = shape[when];
  sky.after(img);
  /* the loading cover would hide the picture; the cards are readable and working from the first moment */
  document.getElementById('load')?.style.setProperty('display', 'none');
  const watch = new MutationObserver(() => {
    const flat = !root.classList.contains('gl');
    if (!flat && !root.classList.contains('ready')) return;
    watch.disconnect();
    img.style.opacity = '0';
    setTimeout(() => img.remove(), flat ? 0 : FADE);
  });
  watch.observe(root, {attributeFilter: ['class']});
}

/** only where the site opens on its cover: a link to another stop, or his entrance, would
    show the wrong thing */
export function showStill() {
  if (typeof document === 'undefined' || location.pathname !== '/' || location.hash.length > 1 || wantsIntro()) return;
  let tries = 0;
  const look = () => {
    const root = document.documentElement,
      sky = document.getElementById('sky');
    /* looked for here, a frame late if need be: the page's own start has run by the time `gl` is on <html> */
    if (root.classList.contains('ready') || scrollY > 40 || document.getElementById('arrival')) return;
    if (sky && root.classList.contains('gl')) lay(sky);
    else if (tries++ < 120) requestAnimationFrame(look);
  };
  look();
}
