/* a book whose pages bend as they turn. The turning leaf is cut into narrow upright strips, each hinged on the
   one before it, and every strip shows its own slice of a copy of the page */
import gsap from 'gsap';

const STRIPS = 14;
/** how far the free edge trails behind the spine, in degrees */
const BEND = 68;
const clamp = (v: number) => Math.max(0, Math.min(1, v));

export interface Shown {
  /** pages on screen, counted from 0, which is the cover */ pages: number[];
  first: boolean;
  last: boolean;
}
export interface Book {
  go(dir: 1 | -1): void;
  jump(end: 'first' | 'last'): void;
  /** one page on narrow screens, two side by side on wide ones */ shape(spread: boolean): void;
  destroy(): void;
}

interface Leaf {
  set(p: number): void;
  drop(): void;
}

export function makeBook(
  root: HTMLElement,
  {
    calm,
    onShow,
    onTurn,
    surface = root,
  }: {calm: boolean; onShow(s: Shown): void; onTurn(): void; /** where a swipe may start */ surface?: HTMLElement},
): Book {
  const pages = [...root.querySelectorAll<HTMLElement>(':scope > .sheet')];
  let spread = false,
    view = 0,
    running: {leaf: Leaf; to: number; p: number; dir: 1 | -1; tween?: gsap.core.Tween} | null = null;

  const views = () => (spread ? Math.ceil((pages.length + 1) / 2) : pages.length);
  /** left and right page of a view; with one page on screen it is the right one */
  const sides = (v: number): [number, number] => (spread ? [2 * v - 1, 2 * v] : [-1, v]);
  const place = (left: number, right: number) =>
    pages.forEach((el, i) => {
      const at = i === left ? 'left' : i === right ? 'right' : '';
      if (at) el.dataset.at = at;
      else delete el.dataset.at;
      el.inert = !at;
    });
  /* a closed book sits in the middle */
  const shift = (cover: number) => root.style.setProperty('--shut', String(spread ? cover : 0));
  const rest = () => {
    const [l, r] = sides(view);
    place(l, r);
    shift(view === 0 ? 1 : 0);
    onShow({pages: [l, r].filter(i => i >= 0 && i < pages.length), first: view === 0, last: view === views() - 1});
  };

  function clone(of: HTMLElement | undefined, x: number) {
    if (!of) {
      const blank = document.createElement('div');
      blank.className = 'sheet clone blank';
      blank.style.left = x + 'px';
      return blank;
    }
    const c = of.cloneNode(true) as HTMLElement;
    c.classList.add('clone');
    delete c.dataset.at;
    c.removeAttribute('id');
    c.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
    c.style.left = x + 'px';
    return c;
  }

  function makeLeaf(front: HTMLElement | undefined, back: HTMLElement | undefined): Leaf {
    const w = pages[0].offsetWidth,
      sw = w / STRIPS,
      leaf = document.createElement('div'),
      cast = document.createElement('div');
    leaf.className = 'leaf';
    leaf.setAttribute('aria-hidden', 'true');
    leaf.inert = true;
    cast.className = 'cast';
    let on: HTMLElement = leaf;
    const strips = Array.from({length: STRIPS}, (_, i) => {
      const strip = document.createElement('div');
      strip.className = 'strip';
      strip.style.width = sw + 'px';
      strip.style.left = (i ? sw : 0) + 'px';
      const shades = (['front', 'back'] as const).map(side => {
        const face = document.createElement('div'),
          shade = document.createElement('div');
        face.className = 'face ' + side;
        shade.className = 'shade';
        face.append(
          side === 'front' ? clone(front, -i * sw) : clone(spread ? back : undefined, -(w - (i + 1) * sw - 1)),
          shade,
        );
        strip.append(face);
        return shade;
      });
      on.append(strip);
      on = strip;
      return {strip, shades};
    });
    root.append(cast, leaf);
    return {
      set(p) {
        const wave = BEND * Math.sin(Math.PI * p),
          angle = (i: number) => Math.max(0, Math.min(180, 180 * p + wave * (0.5 - i / (STRIPS - 1))));
        let before = 0;
        strips.forEach(({strip, shades}, i) => {
          const a = angle(i),
            next = angle(i + 1);
          strip.style.transform = `rotateY(${before - a}deg)`;
          before = a;
          const dark = (d: number, k: number) => `rgba(24,10,30,${(k * Math.sin((d * Math.PI) / 180)).toFixed(3)})`;
          const light = (d: number) =>
            `rgba(255,250,235,${(0.35 * Math.max(0, Math.sin((d * 2.4 * Math.PI) / 180)) * Math.sin(Math.PI * p)).toFixed(3)})`;
          shades[0].style.background = `linear-gradient(90deg,${dark(a, 0.5)},${dark(next, 0.5)}),linear-gradient(90deg,${light(a)},${light(next)})`;
          shades[1].style.background = `linear-gradient(270deg,${dark(a, 0.42)},${dark(next, 0.42)})`;
        });
        /* one page on screen: it leaves to the left and is gone before it could cover anything outside */
        leaf.style.opacity = spread ? '1' : String(clamp((0.92 - p) / 0.22));
        const over = Math.cos(Math.PI * p);
        cast.style.opacity = String(Math.sin(Math.PI * p) * (spread || over > 0 ? 1 : 0));
        cast.style.transform = `scaleX(${over >= 0 ? Math.min(1, over + 0.22) : Math.max(-1, over - 0.22)})`;
        if (view === 0 || running?.to === 0) shift(1 - p);
      },
      drop() {
        leaf.remove();
        cast.remove();
      },
    };
  }

  /* a turn under way: p runs 0 to 1 as the leaf goes from right to left */
  function begin(dir: 1 | -1) {
    finish();
    const to = view + dir;
    if (to < 0 || to >= views()) return null;
    const [l, r] = sides(view),
      [nl, nr] = sides(to);
    const front = dir > 0 ? pages[r] : pages[nr],
      back = dir > 0 ? pages[nl] : pages[l];
    running = {to, dir, p: dir > 0 ? 0 : 1, leaf: null as unknown as Leaf};
    running.leaf = makeLeaf(front, spread ? back : undefined);
    /* what lies under the leaf */
    if (dir > 0) place(spread ? l : -1, nr);
    else place(spread ? nl : -1, spread ? r : view);
    running.leaf.set(running.p);
    return running;
  }
  function settle(commit: boolean, ease = 'power2.inOut') {
    const t = running;
    if (!t) return;
    const goal = commit === t.dir > 0 ? 1 : 0;
    const state = {p: t.p};
    t.tween = gsap.to(state, {
      p: goal,
      duration: 0.35 + 0.5 * Math.abs(goal - t.p),
      ease,
      onUpdate: () => {
        t.p = state.p;
        t.leaf.set(t.p);
      },
      onComplete: () => {
        if (commit) view = t.to;
        t.leaf.drop();
        running = null;
        rest();
      },
    });
    if (commit) onTurn();
  }
  function finish() {
    const t = running;
    if (!t) return;
    if (t.tween) t.tween.progress(1);
    else {
      t.leaf.drop();
      running = null;
      rest();
    }
  }

  function fade(to: number) {
    view = to;
    rest();
    root.classList.remove('fade');
    void root.offsetWidth;
    root.classList.add('fade');
    onTurn();
  }
  function go(dir: 1 | -1) {
    if (calm) {
      if (view + dir >= 0 && view + dir < views()) fade(view + dir);
    } else if (begin(dir)) settle(true);
  }

  /* drag a page over from anywhere around the book, or tap a side of the book */
  const life = new AbortController(),
    {signal} = life;
  let press: {x: number; y: number; t: number; id: number; dragging: boolean; speed: number; last: number} | null =
    null;
  surface.addEventListener(
    'pointerdown',
    e => {
      if (e.button || (e.target as Element).closest('a,button')) return;
      press = {x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId, dragging: false, speed: 0, last: e.clientX};
    },
    {signal},
  );
  surface.addEventListener(
    'pointermove',
    e => {
      if (!press || e.pointerId !== press.id) return;
      const dx = e.clientX - press.x,
        w = pages[0].offsetWidth;
      press.speed = (e.clientX - press.last) / Math.max(1, e.timeStamp - press.t);
      press.last = e.clientX;
      press.t = e.timeStamp;
      if (!press.dragging) {
        if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(e.clientY - press.y)) return;
        if (calm || !begin(dx < 0 ? 1 : -1)) return;
        press.dragging = true;
        root.setPointerCapture(press.id);
      }
      if (!running || running.tween) return;
      running.p = running.dir > 0 ? clamp(-dx / (w * 1.3)) : 1 - clamp(dx / (w * 1.3));
      running.leaf.set(running.p);
    },
    {signal},
  );
  const release = (e: PointerEvent) => {
    const was = press;
    press = null;
    if (!was || e.pointerId !== was.id) return;
    const dx = e.clientX - was.x;
    if (was.dragging) {
      if (!running) return;
      const done = running.dir > 0 ? running.p : 1 - running.p,
        flick = was.speed * -running.dir > 0.35;
      settle(e.type !== 'pointercancel' && (done > 0.3 || flick), 'power2.out');
    } else if (e.type === 'pointerup') {
      if (Math.abs(dx) > 40 && calm) go(dx < 0 ? 1 : -1);
      else if (root.contains(e.target as Node) && Math.abs(dx) < 10 && Math.abs(e.clientY - was.y) < 10) {
        const page = (e.target as Element).closest<HTMLElement>('.sheet');
        const box = root.getBoundingClientRect(),
          at = (e.clientX - box.left) / box.width;
        go(spread ? (page?.dataset.at === 'left' ? -1 : 1) : at < 0.28 ? -1 : 1);
      }
    }
  };
  surface.addEventListener('pointerup', release, {signal});
  surface.addEventListener('pointercancel', release, {signal});

  return {
    go,
    jump(end) {
      finish();
      const to = end === 'first' ? 0 : views() - 1;
      if (to !== view) fade(to);
    },
    shape(wide) {
      finish();
      const page = spread ? Math.max(0, 2 * view - 1) : view;
      spread = wide;
      view = Math.min(views() - 1, wide ? Math.ceil(page / 2) : page);
      rest();
    },
    destroy() {
      life.abort();
      running?.tween?.kill();
      running?.leaf.drop();
      running = null;
    },
  };
}
