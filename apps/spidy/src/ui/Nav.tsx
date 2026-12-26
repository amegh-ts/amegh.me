import {useEffect, useRef, type MouseEvent, type PointerEvent} from 'react';
import {store, useStore} from '@/app/store';
import {toggle} from '@/engine/audio/sound';
import {SpiderMark} from './SpiderMark';

const links = [
  ['oppam', 'Work'],
  ['skills', 'Skills'],
  ['experience', 'Experience'],
  ['contact', 'Contact'],
];

/** Hold the logo to load the page again from the start, entrance included: phones have no easy reload */
function useHold(ms = 650) {
  const hold = useRef({timer: 0, x: 0, y: 0, done: false});
  const stop = (e: PointerEvent<HTMLElement>) => {
    clearTimeout(hold.current.timer);
    if (!hold.current.done) e.currentTarget.classList.remove('held');
  };
  useEffect(() => () => clearTimeout(hold.current.timer), []);
  return {
    draggable: false,
    onPointerDown(e: PointerEvent<HTMLElement>) {
      if (e.button !== 0 || !e.isPrimary) return;
      const h = hold.current;
      clearTimeout(h.timer);
      h.x = e.clientX;
      h.y = e.clientY;
      h.done = false;
      e.currentTarget.classList.add('held');
      h.timer = window.setTimeout(() => {
        h.done = true;
        navigator.vibrate?.(30);
        try {
          localStorage.removeItem('spidy-entrance');
        } catch {
          /* private mode always plays it */
        }
        history.replaceState(null, '', location.pathname + location.search);
        location.reload();
      }, ms);
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      if (Math.hypot(e.clientX - hold.current.x, e.clientY - hold.current.y) > 14) stop(e);
    },
    onPointerUp: stop,
    onPointerCancel: stop,
    onPointerLeave: stop,
    /* no link menu over the press, and no jump to the first stop once it counted */
    onContextMenu(e: MouseEvent) {
      if (e.currentTarget.classList.contains('held')) e.preventDefault();
    },
    onClickCapture(e: MouseEvent) {
      if (hold.current.done) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
  };
}

export function Nav() {
  const section = useStore(s => s.section),
    sound = useStore(s => s.sound),
    hold = useHold();
  return (
    <nav aria-label="Main">
      <a className="brand" href="#top" aria-current={section === 'top' || undefined} {...hold}>
        <SpiderMark />
        <span>Amegh</span>
      </a>
      {links.map(([id, text]) => (
        <a key={id} href={`#${id}`} aria-current={section === id || undefined}>
          {text}
        </a>
      ))}
      <a href="/bugle">Résumé</a>
      <button
        id="snd"
        type="button"
        aria-pressed={sound}
        aria-label={sound ? 'Sound on' : 'Sound off'}
        onClick={() => store.set({sound: toggle()})}
      >
        <span>{sound ? 'Sound on' : 'Sound off'}</span>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" />
          <path
            d={sound ? 'M16 8.500q3 3.500 0 7M18.500 6q5 6 0 12' : 'M16.500 9.500l5 5M21.500 9.500l-5 5'}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      </button>
    </nav>
  );
}
