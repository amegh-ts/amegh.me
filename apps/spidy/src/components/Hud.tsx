import gsap from 'gsap';
import {useEffect, useRef, type MouseEvent, type PointerEvent} from 'react';
import {railLabels} from '../content';
import {toggle} from '../scene/sound';
import {bridge, reduced, store, useStore} from '../store';

const links = [['oppam', 'Work'], ['skills', 'Skills'], ['experience', 'Experience'], ['contact', 'Contact']];

/** Hold the logo to load the page again from the start, entrance included: phones have no easy reload */
function useHold(ms = 650) {
  const hold = useRef({timer: 0, x: 0, y: 0, done: false});
  const stop = (e: PointerEvent<HTMLElement>) => { clearTimeout(hold.current.timer); if (!hold.current.done) e.currentTarget.classList.remove('held'); };
  useEffect(() => () => clearTimeout(hold.current.timer), []);
  return {
    draggable: false,
    onPointerDown(e: PointerEvent<HTMLElement>) {
      if (e.button !== 0 || !e.isPrimary) return;
      const h = hold.current;
      clearTimeout(h.timer); h.x = e.clientX; h.y = e.clientY; h.done = false;
      e.currentTarget.classList.add('held');
      h.timer = window.setTimeout(() => {
        h.done = true;
        navigator.vibrate?.(30);
        try { localStorage.removeItem('spidy-entrance'); } catch { /* private mode always plays it */ }
        history.replaceState(null, '', location.pathname + location.search);
        location.reload();
      }, ms);
    },
    onPointerMove(e: PointerEvent<HTMLElement>) { if (Math.hypot(e.clientX - hold.current.x, e.clientY - hold.current.y) > 14) stop(e); },
    onPointerUp: stop, onPointerCancel: stop, onPointerLeave: stop,
    /* no link menu over the press, and no jump to the first stop once it counted */
    onContextMenu(e: MouseEvent) { if (e.currentTarget.classList.contains('held')) e.preventDefault(); },
    onClickCapture(e: MouseEvent) { if (hold.current.done) { e.preventDefault(); e.stopPropagation(); } },
  };
}

export function Nav() {
  const section = useStore(s => s.section), sound = useStore(s => s.sound), hold = useHold();
  return (
    <nav aria-label="Main">
      <a className="brand" href="#top" aria-current={section === 'top' || undefined} {...hold}>
        <Spider /><span>Amegh</span>
      </a>
      {links.map(([id, text]) => <a key={id} href={`#${id}`} aria-current={section === id || undefined}>{text}</a>)}
      <button id="snd" type="button" aria-pressed={sound} aria-label={sound ? 'Sound on' : 'Sound off'} onClick={() => store.set({sound: toggle()})}>
        <span>{sound ? 'Sound on' : 'Sound off'}</span>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" /><path d={sound ? 'M16 8.500q3 3.500 0 7M18.500 6q5 6 0 12' : 'M16.500 9.500l5 5M21.500 9.500l-5 5'} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
      </button>
    </nav>
  );
}

/* legs are split in two sets so they can step in turn */
const Spider = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <g className="a"><path d="M11 14 5 9 2 12" /><path d="M11 20l-5 4v4" /><path d="M22 17h6l2 4" /></g>
    <g className="b"><path d="M10 17H4l-2 4" /><path d="M21 14l6-5 3 3" /><path d="M21 20l5 4v4" /></g>
    <ellipse cx="16" cy="18" rx="7" ry="7.5" /><circle className="e" cx="13.4" cy="16.4" r="1.9" /><circle className="e" cx="18.6" cy="16.4" r="1.9" />
  </svg>
);

/** One thread, a knot per stop, and a single spider that crawls to the stop you are on. */
export function Rail() {
  const current = useStore(s => s.current), crawler = useRef<HTMLSpanElement>(null), placed = useRef(false);

  useEffect(() => {
    const el = crawler.current!, knot = () => el.parentElement!.children[current] as HTMLElement;
    const place = () => { gsap.set(el, {x: knot().offsetLeft, y: knot().offsetTop, width: knot().offsetWidth, height: knot().offsetHeight, rotation: 0}); };
    /* the rail appears late and changes direction with the window */
    let crawl: gsap.core.Timeline | null = null;
    const watch = new ResizeObserver(() => { if (!crawl?.isActive()) place(); });
    watch.observe(el.parentElement!);
    const x = knot().offsetLeft, y = knot().offsetTop, dx = x - Number(gsap.getProperty(el, 'x')), dy = y - Number(gsap.getProperty(el, 'y')), far = Math.hypot(dx, dy);
    if (!placed.current || reduced || far < 1) { placed.current = true; place(); }
    else {
      /* turn toward the next knot, crawl there, then sit upright again. The thread runs down the side, or along the menu on phones */
      const turn = Math.abs(dy) > Math.abs(dx) ? (dy > 0 ? 180 : 0) : dx > 0 ? 90 : -90;
      crawl = gsap.timeline({onStart: () => el.classList.add('walk'), onComplete: () => el.classList.remove('walk')})
        .to(el, {rotation: turn, duration: .2, ease: 'power2.out'})
        .to(el, {x, y, duration: Math.min(1.5, .55 + far / 38 * .15), ease: 'sine.inOut'}, '-=.08')
        .to(el, {rotation: 0, duration: .3, ease: 'back.out(1.6)'});
    }
    return () => { watch.disconnect(); crawl?.kill(); };
  }, [current]);

  return (
    <div id="rail" role="group" aria-label="Stops">
      {railLabels.map((name, i) => (
        <button key={name} type="button" aria-label={`Go to ${name}`} aria-current={i === current || undefined} onClick={() => bridge.goTo(i)}>
          <b aria-hidden="true" /><i aria-hidden="true">{name}</i>
        </button>
      ))}
      <span className="crawler" ref={crawler}><Spider /></span>
    </div>
  );
}
