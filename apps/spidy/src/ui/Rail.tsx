import {useEffect, useRef} from 'react';
import {bridge, reduced, useStore} from '@/app/store';
import {railLabels} from '@/content/rail';
import {STOP_IDS} from '@/content/types';
import {WalkingSpider} from './SpiderMark';

/** ms he takes over a stretch of thread: an unhurried walk, brisker when he has far to go */
const pace = (far: number) => Math.min(3000, 700 + far * 13);
const TURN = 260;

/** One thread, a knot per stop, and a single spider that crawls to the stop you are on. The browser moves him by itself
    (Web Animations on `translate` and `rotate`): the page is at its busiest just as he sets off, and a crawl that waits
    for it skips ahead */
export function Rail() {
  const current = useStore(s => s.current),
    crawler = useRef<HTMLSpanElement>(null),
    placed = useRef(false);

  useEffect(() => {
    const el = crawler.current!,
      knot = el.parentElement!.children[current] as HTMLElement;
    const spot = () => `${knot.offsetLeft}px ${knot.offsetTop}px`;
    let crawl: Animation[] = [],
      goal = '';
    const stop = () => {
      crawl.forEach(a => a.cancel());
      crawl = [];
      el.classList.remove('walk');
    };
    const place = () => {
      stop();
      goal = spot();
      el.style.translate = goal;
      el.style.width = `${knot.offsetWidth}px`;
      el.style.height = `${knot.offsetHeight}px`;
    };

    const [fromX = 0, fromY = 0] = (el.style.translate || '0 0').split(' ').map(parseFloat),
      dx = knot.offsetLeft - fromX,
      dy = knot.offsetTop - fromY,
      far = Math.hypot(dx, dy);
    const from = el.style.translate,
      tilt = parseFloat(el.style.rotate) || 0;
    el.style.rotate = '';
    place();
    if (placed.current && !reduced && far >= 1) {
      /* turn toward the next knot, crawl there, then sit upright again. The thread runs down the side, or along the menu
         on phones */
      const turn = Math.abs(dy) > Math.abs(dx) ? (dy > 0 ? 180 : 0) : dx > 0 ? 90 : -90,
        walk = pace(far),
        /* he sets off before he has quite turned */
        delay = TURN * 0.6,
        time = delay + walk + TURN;
      crawl = [
        el.animate(
          {translate: [from, goal]},
          {duration: walk, delay, fill: 'backwards', easing: 'cubic-bezier(.4,.1,.6,.9)'},
        ),
        el.animate(
          [
            {rotate: `${tilt}deg`, easing: 'ease-in-out'},
            {rotate: `${turn}deg`, offset: TURN / time},
            {rotate: `${turn}deg`, offset: 1 - TURN / time, easing: 'ease-in-out'},
            {rotate: '0deg'},
          ],
          {duration: time},
        ),
      ];
      el.classList.add('walk');
      crawl[1].onfinish = stop;
    }
    placed.current = true;

    /* the rail appears late and changes direction with the window */
    const watch = new ResizeObserver(() => {
      if (spot() !== goal || knot.offsetWidth !== parseFloat(el.style.width)) place();
    });
    watch.observe(el.parentElement!);
    return () => {
      watch.disconnect();
      /* sent elsewhere on the way: the next crawl starts from where he is */
      if (crawl.length) {
        const {translate, rotate} = getComputedStyle(el);
        el.style.translate = translate;
        el.style.rotate = rotate;
      }
      stop();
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
        <WalkingSpider />
      </span>
    </div>
  );
}
