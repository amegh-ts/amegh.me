/* one quiet line for the visitor, in the manner of the narrator's box. Once, after arrival, at the first stop */
import {store} from '@/app/store';
import type {Engine} from '@/engine/core/engine';
import {watchHero} from '@/engine/core/watch';
import './chip.css';

/** seconds a line stays; two days are told one after the other, a little faster */
const STAY = 6,
  STAY_EACH = 4.5;

export function makeChip({trip}: Engine, lines: string[]) {
  const chip = document.createElement('p'),
    root = document.documentElement;
  chip.className = 'festival-chip';
  chip.setAttribute('role', 'status');
  document.body.append(chip);
  let timer = 0,
    done = false,
    shown = false;

  const covered = () => {
    const s = store.get();
    return (
      s.cover ||
      s.credits ||
      s.photo ||
      !!s.issue ||
      root.classList.contains('intro') ||
      !!document.querySelector('dialog[open]')
    );
  };
  const hide = () => {
    clearTimeout(timer);
    chip.removeAttribute('data-on');
    if (!shown) return;
    done = true;
    unwatch();
    unsubscribe();
  };
  /* a phone held upright has no room above him: the line stands just over the first card, on the foot of whatever
     he stands on. The card's height differs from phone to phone, so it is measured */
  const upright = window.matchMedia('(max-width: 820px) and (min-height: 501px)');
  const place = () => {
    const parts = upright.matches ? [...document.querySelectorAll('#top .cap, #top .copy')] : [];
    if (!parts.length) {
      chip.style.removeProperty('--over-card');
      return;
    }
    const top = Math.min(...parts.map(p => p.getBoundingClientRect().top));
    chip.style.setProperty('--over-card', `${Math.round(window.innerHeight - top + 10)}px`);
  };
  const say = (i: number) => {
    chip.textContent = lines[i];
    timer = window.setTimeout(
      () => (i + 1 < lines.length ? say(i + 1) : hide()),
      (lines.length > 1 ? STAY_EACH : STAY) * 1000,
    );
  };
  const unwatch = watchHero(({at}) => {
    if (done) return;
    if (covered() || at !== 0) {
      hide();
      return;
    }
    if (shown) place();
    if (shown || trip.since < 1) return;
    shown = true;
    say(0);
    place();
    chip.setAttribute('data-on', '');
  });
  /* the city stands still behind a window, so no frame would take the line away */
  const unsubscribe = store.subscribe(() => {
    if (covered()) hide();
  });

  return {
    dispose() {
      done = true;
      clearTimeout(timer);
      unwatch();
      unsubscribe();
      chip.remove();
    },
  };
}
