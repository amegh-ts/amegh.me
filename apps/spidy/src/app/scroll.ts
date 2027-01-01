import gsap from 'gsap';
import {Observer} from 'gsap/Observer';
import {ScrollToPlugin} from 'gsap/ScrollToPlugin';
import {makeAnchors, stationAt} from '@/app/anchors';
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
  /* a window is open over the city: the cover maker, the photo desk, the résumé */
  const busy = () =>
    store.get().cover || store.get().photo || store.get().options || !!store.get().issue || store.get().resume;
  /* a comic issue's address counts as the stop it was opened from */
  const stopHash = () => location.hash.replace('#issue-', '#');
  let current = 0,
    moving = false,
    since = -1e4,
    observer: Observer | null = null,
    idle = 0,
    sized = 0;
  let settle: gsap.core.Tween | null = null,
    started = false,
    /* stop he was on when the window began to change shape, until the page has been put back on it */
    held: number | null = null,
    /* where the last jump left the page: until it is scrolled away from there, the stop asked for is the one it is
       at, although two stops may share one place at the foot of the plain page */
    landed: number | null = null,
    /* how tall the page was then, and whether the visitor has touched it since */
    tall = 0,
    touched = false,
    width = innerWidth,
    height = innerHeight;

  /* measuring lays the page out, and the clock asks every frame: kept until a gesture, a resize or a change of size */
  const anchors = makeAnchors(() => {
    const max = root.scrollHeight - innerHeight,
      city = root.classList.contains('gl'),
      /* the plain page scrolls freely: a stop starts below the menu */
      menu = city ? 0 : (document.querySelector('nav')?.offsetHeight ?? 0);
    return stops.map((s, i) => {
      if (i === 0) return 0;
      if (!city) return Math.min(max, s.offsetTop - menu);
      if (i === last) return max;
      return Math.min(max, s.offsetTop + Math.max(0, s.offsetHeight - innerHeight) * 0.5);
    });
  });
  const sizes = new ResizeObserver(() => {
    anchors.drop();
    reseat();
  });
  for (const el of [document.body, document.querySelector('nav'), ...stops]) if (el) sizes.observe(el);
  const anchor = (i: number) => anchors.get()[i];
  const nearest = () =>
    stops.reduce((best, _, i) => (Math.abs(anchor(i) - scrollY) < Math.abs(anchor(best) - scrollY) ? i : best), 0);
  /* reading scrollY makes the browser settle the whole layout, so the clock gets the value the last scroll left */
  let top = scrollY;
  const station = () => stationAt(anchors.get(), top);
  const jump = (i: number) => {
    scrollTo({top: anchor(i), behavior: 'instant'});
    top = landed = scrollY;
    tall = root.scrollHeight;
    touched = false;
  };
  /* a turned phone may lay the page out again well after its resize event, and the browser then moves the page by
     itself. Nobody asked for another stop: the page goes back to the one it was on. True if it did */
  const reseat = () => {
    if (observer || moving || touched || held !== null || landed === null || root.scrollHeight === tall) return false;
    arrange();
    goTo(current, true);
    return true;
  };
  const paint = () => {
    /* the old scroll position means another stop in the new shape */
    if (held !== null) return;
    const there = observer || moving || (landed !== null && Math.abs(top - landed) < 2),
      i = there ? current : Math.round(station());
    store.set({current: i, section: stops[i].dataset.section!});
  };

  /* the address always names the stop, so reload, Back and shared links return to it */
  const address = (i: number, push = false) => {
    /* a comic issue, the credits or the résumé own the address while they are open: a resize must leave their entry
       alone */
    if (store.get().resume) return;
    if (location.hash.startsWith('#issue-') || location.hash === '#credits') return;
    const url = location.pathname + location.search + (i ? '#' + stops[i].id : '');
    if (url === location.pathname + location.search + location.hash) return;
    if (push) history.pushState(null, '', url);
    else history.replaceState(null, '', url);
  };

  function goTo(i: number, instant = false) {
    i = clamp(i);
    const far = Math.abs(i - current);
    current = i;
    if (held !== null) held = i;
    since = performance.now();
    landed = null;
    anchors.drop();
    gsap.killTweensOf(window);
    settle?.kill();
    if (instant || reduced) {
      moving = false;
      jump(i);
      paint();
      return;
    }
    paint();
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
    /* a page that scrolls freely has been moved by hand since the last jump */
    if (!observer) current = store.get().current;
    if (busy() || root.classList.contains('intro') || performance.now() - since < 520 || clamp(current + d) === current)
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
    if (!observer || busy() || e.ctrlKey) return;
    /* a card with more to show takes the wheel first; the push that ends it takes no stop */
    const card = scroller(e.target);
    if (card && (e.deltaY > 0 ? card.scrollTop + card.clientHeight < card.scrollHeight - 1 : card.scrollTop > 0)) {
      since = lastWheel = performance.now();
      used = true;
      return;
    }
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

  /* the card under the pointer, if it is too tall for its room and scrolls in itself */
  const scroller = (from: EventTarget | null) => {
    const card = (from as Element | null)?.closest?.<HTMLElement>('.panel');
    return card && card.scrollHeight > card.clientHeight + 1 && getComputedStyle(card).overflowY === 'auto'
      ? card
      : null;
  };
  /* a finger on such a card scrolls it, so the swipes never reach the stops; a swipe that starts at an end of the
     card and goes on past it takes the next stop */
  let drag: {y: number; top: boolean; end: boolean} | null = null;
  for (const card of stops.map(s => s.querySelector<HTMLElement>('.panel')!)) {
    for (const type of ['pointerdown', 'touchstart', 'touchmove'] as const)
      card.addEventListener(
        type,
        e => {
          if (observer && scroller(card)) e.stopPropagation();
        },
        {passive: true, signal},
      );
    card.addEventListener(
      'touchstart',
      e => {
        drag = scroller(card) && {
          y: e.touches[0].clientY,
          top: card.scrollTop <= 0,
          end: card.scrollTop + card.clientHeight >= card.scrollHeight - 1,
        };
      },
      {passive: true, signal},
    );
    card.addEventListener(
      'touchend',
      e => {
        if (!drag || !observer) return;
        const up = drag.y - e.changedTouches[0].clientY;
        if (up > 24 && drag.end) step(1);
        else if (up < -24 && drag.top) step(-1);
        drag = null;
      },
      {passive: true, signal},
    );
  }

  /* cards taller than the window need normal scrolling */
  const fits = () => stops.every(s => s.querySelector<HTMLElement>('.pin')!.offsetHeight <= innerHeight + 1);
  /* keys go stop to stop in the city, without the flight for less motion; a plain page keeps the browser's own */
  const keyed = () => !!observer || (reduced && root.classList.contains('gl') && fits());
  function arrange() {
    const room = root.classList.contains('gl') && fits(),
      want = room && !reduced;
    root.classList.toggle('stepped', want);
    /* the dots are a way to get about, not motion: they stay with less of it */
    root.classList.toggle('railed', room);
    anchors.drop();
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
    if (observer && observer.isEnabled === busy()) {
      if (busy()) observer.disable();
      else observer.enable();
    }
  };
  const unwatch = store.subscribe(yieldTouch);

  addEventListener(
    'keydown',
    e => {
      if (busy() || e.metaKey || e.ctrlKey || e.altKey || !keyed()) return;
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
        address(current, true);
      }
    },
    {signal},
  );
  for (const type of ['pointerdown', 'touchstart', 'wheel', 'keydown'] as const)
    addEventListener(
      type,
      () => {
        touched = true;
      },
      {passive: true, capture: true, signal},
    );
  addEventListener('wheel', wheel, {passive: false, signal});
  addEventListener(
    'popstate',
    () => {
      const i = stops.findIndex(s => '#' + s.id === stopHash());
      /* an address that names no stop (#credits) is somebody else's: the page stays where it is */
      if (i >= 0 || !location.hash) goTo(Math.max(0, i));
    },
    {signal},
  );
  /* scrollbar drags settle on the closest stop */
  addEventListener(
    'scroll',
    () => {
      top = scrollY;
      clearTimeout(idle);
      if (held !== null) return;
      if (!observer) {
        /* the window has changed shape and its resize event is still on the way: nobody scrolled */
        if (innerWidth !== width || reseat()) return;
        /* scrolling by hand only ever rewrites the address: a jump is what adds to the history */
        const was = store.get().current;
        paint();
        const now = store.get().current;
        if (started && now !== was) address(now);
        return;
      }
      if (moving) return;
      idle = window.setTimeout(() => {
        /* the window has changed shape and its resize event is still on the way */
        if (innerWidth !== width || innerHeight !== height) return;
        anchors.drop();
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
      anchors.drop();
      held ??= observer ? current : store.get().current;
      clearTimeout(sized);
      sized = window.setTimeout(() => {
        const i = held!,
          free = !observer,
          /* a phone's address bar coming or going while a long card is being read */
          bar = innerWidth === width && Math.abs(innerHeight - height) < 160 && matchMedia('(pointer:coarse)').matches;
        width = innerWidth;
        height = innerHeight;
        held = null;
        arrange();
        if (free && !observer && bar) paint();
        else goTo(i, true);
        address(i);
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
      if (a.classList.contains('skip')) {
        /* asked for by name: opened before its card has landed, or it could not take the focus */
        const card = stops[i].querySelector<HTMLElement>('.panel')!;
        card.inert = false;
        card.querySelector('a')?.focus({preventScroll: true});
      }
    },
    {signal},
  );

  history.scrollRestoration = 'manual';
  bridge.goTo = i => {
    goTo(i);
    address(i, true);
  };
  arrange();
  const linked = stops.findIndex(s => '#' + s.id === stopHash());
  if (linked > 0) goTo(linked, true);
  else if (observer && scrollY > 40) goTo(nearest(), true);
  paint();
  started = true;
  document.fonts.ready.then(() => {
    if (signal.aborted) return;
    arrange();
    const stayed = observer || (landed !== null && Math.abs(scrollY - landed) < 2);
    if (stayed && current > 0 && !moving) goTo(current, true);
  });

  return {
    station: () => held ?? station(),
    wanted: () => held ?? (observer ? current : null),
    destroy() {
      life.abort();
      unwatch();
      sizes.disconnect();
      observer?.kill();
      observer = null;
      gsap.killTweensOf(window);
      settle?.kill();
      clearTimeout(idle);
      clearTimeout(sized);
    },
  };
}
