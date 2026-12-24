import gsap from 'gsap';
import {useEffect, useRef} from 'react';
import {bridge, reduced, useStore} from '@/app/store';
import {railLabels} from '@/content/rail';
import {STOP_IDS} from '@/content/types';
import {SpiderMark} from './SpiderMark';

/** One thread, a knot per stop, and a single spider that crawls to the stop you are on. */
export function Rail() {
  const current = useStore(s => s.current),
    crawler = useRef<HTMLSpanElement>(null),
    placed = useRef(false);

  useEffect(() => {
    const el = crawler.current!,
      knot = () => el.parentElement!.children[current] as HTMLElement;
    const place = () => {
      gsap.set(el, {
        x: knot().offsetLeft,
        y: knot().offsetTop,
        width: knot().offsetWidth,
        height: knot().offsetHeight,
        rotation: 0,
      });
    };
    /* the rail appears late and changes direction with the window */
    let crawl: gsap.core.Timeline | null = null;
    const watch = new ResizeObserver(() => {
      if (!crawl?.isActive()) place();
    });
    watch.observe(el.parentElement!);
    const x = knot().offsetLeft,
      y = knot().offsetTop,
      dx = x - Number(gsap.getProperty(el, 'x')),
      dy = y - Number(gsap.getProperty(el, 'y')),
      far = Math.hypot(dx, dy);
    if (!placed.current || reduced || far < 1) {
      placed.current = true;
      place();
    } else {
      /* turn toward the next knot, crawl there, then sit upright again. The thread runs down the side, or along the menu on phones */
      const turn = Math.abs(dy) > Math.abs(dx) ? (dy > 0 ? 180 : 0) : dx > 0 ? 90 : -90;
      crawl = gsap
        .timeline({onStart: () => el.classList.add('walk'), onComplete: () => el.classList.remove('walk')})
        .to(el, {rotation: turn, duration: 0.2, ease: 'power2.out'})
        .to(el, {x, y, duration: Math.min(1.5, 0.55 + (far / 38) * 0.15), ease: 'sine.inOut'}, '-=.08')
        .to(el, {rotation: 0, duration: 0.3, ease: 'back.out(1.6)'});
    }
    return () => {
      watch.disconnect();
      crawl?.kill();
    };
  }, [current]);

  return (
    <div id="rail" role="group" aria-label="Stops">
      {STOP_IDS.map((id, i) => (
        <button
          key={id}
          type="button"
          aria-label={`Go to ${railLabels[id]}`}
          aria-current={i === current || undefined}
          onClick={() => bridge.goTo(i)}
        >
          <b aria-hidden="true" />
          <i aria-hidden="true">{railLabels[id]}</i>
        </button>
      ))}
      <span className="crawler" ref={crawler}>
        <SpiderMark />
      </span>
    </div>
  );
}
