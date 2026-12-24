import gsap from 'gsap';
import {Observer} from 'gsap/Observer';
import {ScrollToPlugin} from 'gsap/ScrollToPlugin';
import {bridge, reduced, store} from '@/app/store';

gsap.registerPlugin(Observer, ScrollToPlugin);

export interface Scroll {
  /** scroll position in stops, 0 to 7, resting at whole numbers */
  station(): number;
  /** stop the visitor asked for, or null while the page scrolls freely */
  wanted(): number | null;
  destroy(): void;
}

/** One gesture, one stop: GSAP moves the page and holds it until that stop's card is showing. */
export function createScroll(stops: HTMLElement[]): Scroll {
  const root = document.documentElement,
    last = stops.length - 1,
    life = new AbortController(),
    {signal} = life;
  const clamp = (i: number) => Math.max(0, Math.min(last, i));
  let current = 0,
    moving = false,
    since = -1e4,
    observer: Observer | null = null,
    idle = 0,
    sized = 0;
  let settle: gsap.core.Tween | null = null,
    started = false;

  const anchor = (i: number) => {
    const s = stops[i],
      max = root.scrollHeight - innerHeight;
    if (i === 0) return 0;
    if (i === last) return max;
    return Math.min(max, s.offsetTop + Math.max(0, s.offsetHeight - innerHeight) * 0.5);
  };
  const nearest = () =>
    stops.reduce((best, _, i) => (Math.abs(anchor(i) - scrollY) < Math.abs(anchor(best) - scrollY) ? i : best), 0);
  const station = () => {
    for (let i = 1; i <= last; i++) {
      const a = anchor(i - 1),
        b = anchor(i);
      if (scrollY <= b) return i - 1 + Math.max(0, Math.min(1, ((scrollY - a) / Math.max(1, b - a) - 0.14) / 0.72));
    }
    return last;
  };
  const jump = (i: number) => scrollTo({top: anchor(i), behavior: 'instant'});
  const paint = () => {
    const i = observer ? current : Math.round(station());
    if (!observer && started && store.get().current !== i) address(i);
    store.set({current: i, section: stops[i].dataset.section!});
  };

  /* the address always names the stop, so reload, Back and shared links return to it */
  const address = (i: number, push = false) => {
    const url = location.pathname + location.search + (i ? '#' + stops[i].id : '');
    if (url === location.pathname + location.search + location.hash) return;
    if (push) history.pushState(null, '', url);
    else history.replaceState(null, '', url);
  };

  function goTo(i: number, instant = false) {
    i = clamp(i);
    const far = Math.abs(i - current);
    current = i;
    since = performance.now();
    gsap.killTweensOf(window);
    settle?.kill();
    paint();
    if (instant || reduced) {
      moving = false;
      jump(i);
      return;
    }
    moving = true;
    /* long jumps: the city does the travelling, so the page moves at once instead of racing past every card */
    if (far !== 1) {
      jump(i);
      settle = gsap.delayedCall(0.6, () => {
        moving = false;
      });
      return;
    }
    gsap.to(window, {
      scrollTo: {y: anchor(i), autoKill: false},
      duration: 1,
      ease: 'power2.inOut',
      onComplete() {
        moving = false;
        jump(i);
      },
    });
  }

  /* gestures made in mid-flight count too: he heads straight for the new stop */
  const step = (d: number) => {
    if (
      store.get().cover ||
      root.classList.contains('intro') ||
      performance.now() - since < 520 ||
      clamp(current + d) === current
    )
      return false;
    goTo(current + d);
    address(current);
    return true;
  };

  /* one swipe on a trackpad keeps sending ever smaller events for a second, so a stop is only taken once per push.
     A wheel mouse sends equal notches: turning it on and on keeps going, one stop every half second */
  let lastWheel = 0,
    lastSize = 0,
    level = 0,
    travel = 0,
    used = false;
  const wheel = (e: WheelEvent) => {
    if (!observer || store.get().cover || e.ctrlKey) return;
    e.preventDefault();
    const now = performance.now(),
      dy = e.deltaY * (e.deltaMode ? 33 : 1),
      size = Math.abs(dy);
    if (!size) return;
    const pause = now - lastWheel > 160 || travel * dy < 0,
      push = size > level * 1.5 + 6,
      notch = e.deltaMode > 0 || (size >= 50 && size === lastSize);
    /* a swipe that is still speeding up after its stop was taken is the same swipe */
    if ((pause || push || notch) && now - since > 520) used = false;
    travel = pause ? dy : travel + dy;
    level = pause ? size : Math.max(size, level * 0.93);
    lastWheel = now;
    lastSize = size;
    if (!used && Math.abs(travel) >= 12) used = step(Math.sign(dy));
  };

  /* cards taller than the window need normal scrolling */
  const fits = () => stops.every(s => s.querySelector<HTMLElement>('.pin')!.offsetHeight <= innerHeight + 1);
  function arrange() {
    const want = root.classList.contains('gl') && !reduced && fits();
    root.classList.toggle('stepped', want);
    if (want && !observer) {
      let swiped = false;
      observer = Observer.create({
        target: window,
        type: 'touch',
        tolerance: 24,
        preventDefault: true,
        allowClicks: true,
        onPress: () => {
          swiped = false;
        },
        onUp: () => {
          if (!swiped) {
            swiped = true;
            step(1);
          }
        },
        onDown: () => {
          if (!swiped) {
            swiped = true;
            step(-1);
          }
        },
      });
    } else if (!want && observer) {
      observer.kill();
      observer = null;
    }
    yieldTouch();
  }
  /* it swallows every swipe on the page, so it steps aside while the cover window needs them for its own scrolling */
  const yieldTouch = () => {
    if (observer && observer.isEnabled === store.get().cover) {
      if (store.get().cover) observer.disable();
      else observer.enable();
    }
  };
  const unwatch = store.subscribe(yieldTouch);

  addEventListener(
    'keydown',
    e => {
      if (!observer || store.get().cover || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key;
      if (k === ' ' && (e.target as Element).closest?.('a,button')) return;
      const d =
        k === 'ArrowDown' || k === 'PageDown' || (k === ' ' && !e.shiftKey)
          ? 1
          : k === 'ArrowUp' || k === 'PageUp' || k === ' '
            ? -1
            : 0;
      if (d) {
        e.preventDefault();
        step(d);
      } else if (k === 'Home' || k === 'End') {
        e.preventDefault();
        goTo(k === 'Home' ? 0 : last);
        address(current);
      }
    },
    {signal},
  );
  addEventListener('wheel', wheel, {passive: false, signal});
  addEventListener(
    'popstate',
    () =>
      goTo(
        Math.max(
          0,
          stops.findIndex(s => '#' + s.id === location.hash),
        ),
      ),
    {signal},
  );
  /* scrollbar drags settle on the closest stop */
  addEventListener(
    'scroll',
    () => {
      clearTimeout(idle);
      if (!observer) {
        paint();
        return;
      }
      if (moving) return;
      idle = window.setTimeout(() => {
        if (observer && !moving && Math.abs(scrollY - anchor(current)) > 3) {
          goTo(nearest());
          address(current);
        }
      }, 180);
    },
    {passive: true, signal},
  );
  addEventListener(
    'resize',
    () => {
      clearTimeout(sized);
      sized = window.setTimeout(() => {
        arrange();
        if (observer) goTo(current, true);
        else paint();
      }, 160);
    },
    {signal},
  );
  document.addEventListener(
    'focusin',
    e => {
      const i = stops.findIndex(s => s.contains(e.target as Node));
      if (observer && i >= 0 && i !== current) {
        goTo(i);
        address(i);
      }
    },
    {signal},
  );
  document.addEventListener(
    'click',
    e => {
      const a = (e.target as Element).closest?.<HTMLAnchorElement>('a[href^="#"]');
      const i = a ? stops.findIndex(s => '#' + s.id === a.getAttribute('href')) : -1;
      if (!a || i < 0) return;
      e.preventDefault();
      goTo(i);
      address(i, true);
      if (a.classList.contains('skip')) stops[i].querySelector('a')?.focus({preventScroll: true});
    },
    {signal},
  );

  history.scrollRestoration = 'manual';
  bridge.goTo = i => {
    goTo(i);
    address(i, true);
  };
  arrange();
  const linked = stops.findIndex(s => '#' + s.id === location.hash);
  if (linked > 0) goTo(linked, true);
  else if (observer && scrollY > 40) goTo(nearest(), true);
  paint();
  started = true;
  document.fonts.ready.then(() => {
    if (signal.aborted) return;
    arrange();
    if (observer && current > 0 && !moving) goTo(current, true);
  });

  return {
    station,
    wanted: () => (observer ? current : null),
    destroy() {
      life.abort();
      unwatch();
      observer?.kill();
      observer = null;
      gsap.killTweensOf(window);
      settle?.kill();
      clearTimeout(idle);
      clearTimeout(sized);
    },
  };
}
