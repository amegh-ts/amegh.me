/* joins the director to the page: listens to the visitor, and after every frame puts the balloon where it belongs */
import {toward} from '@/app/ease';
import type {store as Store} from '@/app/store';
import {buttons, chips, otherButton, type Quip} from '@/content/quips';
import type {StopId} from '@/content/types';
import type {Sight, watchDeeds, watchHero} from '@/engine/core/watch';
import {makeDirector, type Line, type Setting} from './director';
import {place} from './place';
import {makeRoom, type Room} from './room';
import {around, outline} from './shape';

export interface Parts {
  layer: HTMLElement;
  pop: HTMLElement;
  text: HTMLElement;
  body: SVGPathElement;
  trail: SVGGElement;
}
interface Shape {
  width: string;
  a: number;
  b: number;
}
/* the usual width, then narrower and taller ones for when there is no room beside him */
const WIDTHS = ['', '100px', '76px'];
interface World {
  store: typeof Store;
  stops: readonly StopId[];
  still: boolean;
  watchHero: typeof watchHero;
  watchDeeds: typeof watchDeeds;
}

const MEMORY = 'spidy-balloons';
const TARGETS = '.stop.in .stack li, .stop.in a, .stop.in button, .stop.in dl > div';
/* what a balloon must never lie on */
export const KEEP =
  'nav, #rail, .snap, .options-btn, .dv-button, .dv-panel, .wx-chip, .festival-chip[data-on], .stop.in .copy, .stop.in .cap';
const root = document.documentElement;

function recall(): {day: string; heard: string[]} {
  try {
    const kept = JSON.parse(localStorage.getItem(MEMORY) || '{}') as {day?: string; heard?: string[]};
    return {day: kept.day || '', heard: Array.isArray(kept.heard) ? kept.heard : []};
  } catch {
    return {day: '', heard: []};
  }
}
function remember(day: string, heard: string[]) {
  try {
    localStorage.setItem(MEMORY, JSON.stringify({day, heard: heard.slice(-60)}));
  } catch {
    /* private mode: every visit is a first one */
  }
}

/** what he has to say about the thing under the pointer */
function about(el: Element, stop: StopId): Quip[] {
  const words = (el.querySelector('dt') ?? el).textContent?.trim() ?? '';
  return chips[`${stop}:${words}`] ?? chips[words] ?? buttons[words] ?? otherButton;
}

export function run(parts: Parts, {store, stops, still, watchHero, watchDeeds}: World) {
  const {layer, pop, text, body, trail} = parts,
    life = new AbortController(),
    {signal} = life;
  const now = () => performance.now() / 1000;
  const date = new Date(),
    today = date.toDateString(),
    kept = recall();
  const setting: Setting = {
    phone: matchMedia('(max-width:820px)').matches,
    hour: date.getHours(),
    returning: !!kept.day && kept.day !== today,
    heard: kept.heard,
    random: Math.random,
  };
  const director = makeDirector(setting);
  remember(today, kept.heard);

  let shown: (Line & {shapes: Shape[]; tilt: number}) | null = null,
    spot: {x: number; y: number; choice: number; width: string} | null = null,
    /* the place last worked out, and the head and the room it was worked out for */
    aim: {x: number; y: number; a: number; b: number; choice: number; width: string} | null = null,
    aimedAt = {x: 0, y: 0, radius: 0, room: null as Room | null},
    leaving = 0,
    placed = 0;
  /* what is on the page now, so that nothing is written twice */
  const drawn = {on: false, x: NaN, y: NaN, a: 0, b: 0, tipX: NaN, tipY: NaN, width: null as string | null};
  const lift = () => {
    if (!drawn.on) return;
    drawn.on = false;
    layer.removeAttribute('data-on');
  };
  const forget = () => {
    spot = aim = null;
    drawn.x = drawn.tipX = NaN;
    drawn.width = null;
  };

  const room = makeRoom(() => ({
    width: layer.clientWidth,
    height: layer.clientHeight,
    keep: [...document.querySelectorAll(KEEP)].map(el => el.getBoundingClientRect()).filter(r => r.width && r.height),
  }));
  const moved = () => room.stale();
  addEventListener('resize', moved, {signal});
  addEventListener('scroll', moved, {signal, passive: true});
  /* the card flies in and the menu drops: look again as they land */
  document.addEventListener('transitionend', e => layer.contains(e.target as Node) || moved(), {signal});

  function dismiss() {
    if (!shown) return;
    shown = null;
    forget();
    lift();
    layer.setAttribute('data-off', '');
    leaving = window.setTimeout(() => layer.removeAttribute('data-off'), 220);
  }

  /** the words go in first, so the balloon can be measured around them */
  function write(line: Line) {
    clearTimeout(leaving);
    layer.removeAttribute('data-off');
    lift();
    layer.dataset.voice = line.voice;
    text.textContent = line.text;
    const shapes = WIDTHS.map(width => {
      text.style.maxWidth = width;
      /* a long word holds the balloon open: never narrower than it */
      if (width && text.scrollWidth > text.offsetWidth) text.style.maxWidth = width = `${text.scrollWidth}px`;
      const [a, b] = around(text.offsetWidth, text.offsetHeight, line.voice);
      return {width, a, b};
    });
    const tilt = ((line.id % 2 ? -1 : 1) * (1.2 + (line.id % 3) * 0.5) * Math.PI) / 180;
    shown = {...line, shapes, tilt};
    text.style.transform = `translate(-50%,-50%) rotate(${tilt}rad)`;
    forget();
    room.stale();
  }

  function put(sight: Sight) {
    const line = shown!,
      {shapes, tilt, voice} = line,
      [hx, hy] = sight.head;
    const t = now(),
      here = room.at(t);
    /* while his head and the page hold still, so does the place */
    if (
      !aim ||
      here !== aimedAt.room ||
      Math.abs(hx - aimedAt.x) >= 0.5 ||
      Math.abs(hy - aimedAt.y) >= 0.5 ||
      Math.abs(sight.radius - aimedAt.radius) >= 0.5
    ) {
      /* the spikes and bumps reach further out than the box the text sits in */
      const grow = voice === 'shout' ? 1.12 : voice === 'think' ? 1.12 : 1;
      const fit = ({width, a, b}: Shape) => {
        const found = place({
          a: a * grow,
          b: b * grow,
          head: sight.head,
          radius: sight.radius,
          window: here,
          keep: here.keep,
          last: spot?.choice ?? null,
        });
        /* low: down by his legs, a poorer place than a narrower balloon beside his head */
        return found && {...found, width, a, b, low: found.y > hy + sight.radius * 4};
      };
      /* the width already on screen is tried first, so the words do not rewrap back and forth */
      const order = [...shapes].sort((p, q) => Number(q.width === spot?.width) - Number(p.width === spot?.width));
      let want: ReturnType<typeof fit> = null;
      for (const shape of order) {
        const next = fit(shape);
        if (next && (!want || !next.low)) want = next;
        if (want && !want.low) break;
      }
      aim = want;
      aimedAt = {x: hx, y: hy, radius: sight.radius, room: here};
    }
    if (!aim) {
      lift();
      spot = null;
      return;
    }
    const grow = voice === 'shout' || voice === 'think' ? 1.12 : 1;
    /* it drifts after him and does not shake with him; a jump to another side is made at once */
    const drift = toward(Math.min(0.1, t - placed), 10.5);
    placed = t;
    if (spot && spot.choice === aim.choice && spot.width === aim.width && !still) {
      spot.x += (aim.x - spot.x) * drift;
      spot.y += (aim.y - spot.y) * drift;
      /* but not across his face: when he rises fast, or the view is framed anew, it is where it belongs at once */
      const clear = Math.hypot(Math.max(0, Math.abs(spot.x - hx) - aim.a), Math.max(0, Math.abs(spot.y - hy) - aim.b));
      if (clear < sight.radius) {
        spot.x = aim.x;
        spot.y = aim.y;
      }
    } else spot = {x: aim.x, y: aim.y, choice: aim.choice, width: aim.width};
    const {a, b, width} = aim,
      {x, y} = spot,
      [mx, my] = sight.mouth;
    if (width !== drawn.width) text.style.maxWidth = drawn.width = width;
    /* the tail aims at his mouth and stops short of his face */
    const dx = x - mx,
      dy = y - my,
      far = Math.hypot(dx, dy) || 1,
      gap = sight.radius * 0.95 + Math.hypot(mx - hx, my - hy) * 0.5 + 2,
      /* from the middle of the balloon to its own edge, that way */
      rim = Math.hypot((dx / far) * a, (dy / far) * b);
    /* from further away than this the tail only points at his mouth, without reaching across him */
    const tail = Math.max(24, sight.radius * 2);
    /* pushed close to him by the edge of the window, the tail may come nearer to keep its length */
    const stop = Math.max(5, Math.min(gap, far - rim * grow - 13), far - rim * grow - tail);
    const tip: [number, number] = [mx + (dx / far) * stop - x, my + (dy / far) * stop - y];
    /* the outline is drawn again only once the tail's end has moved a pixel, seen from the balloon */
    if (a !== drawn.a || b !== drawn.b || !(Math.hypot(tip[0] - drawn.tipX, tip[1] - drawn.tipY) < 1)) {
      drawn.a = a;
      drawn.b = b;
      drawn.tipX = tip[0];
      drawn.tipY = tip[1];
      const shape = outline(a, b, voice, tip, tilt);
      body.setAttribute('d', shape.body);
      for (let i = 0; i < trail.children.length; i++) {
        const c = trail.children[i],
          dot = shape.trail[i];
        c.setAttribute('r', dot ? String(dot.r) : '0');
        if (dot) {
          c.setAttribute('cx', String(dot.x));
          c.setAttribute('cy', String(dot.y));
        }
      }
      pop.style.setProperty('--from', `${tip[0].toFixed(0)}px ${tip[1].toFixed(0)}px`);
    }
    if (!(Math.abs(x - drawn.x) < 0.5 && Math.abs(y - drawn.y) < 0.5)) {
      drawn.x = x;
      drawn.y = y;
      pop.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    }
    if (!drawn.on) {
      drawn.on = true;
      layer.setAttribute('data-on', '');
    }
  }

  /** nothing of his may lie over a window */
  const behind = () => {
    const s = store.get();
    return s.cover || s.credits || s.photo || !!s.issue;
  };
  const covered = () => behind() || root.classList.contains('intro') || !!document.querySelector('dialog[open]');

  const unwatch = watchHero(sight => {
    const card = store.get().shown,
      at = !covered() && !document.hidden && card !== null && sight.at === card ? card : null;
    const line = director.step(now(), at, sight.scripted);
    /* he flips: nothing hangs in his way, and nothing new goes up until he has landed */
    if (sight.flipping) dismiss();
    else if (line?.id !== shown?.id) {
      if (!line) dismiss();
      else {
        write(line);
        remember(today, [...kept.heard.filter(t => !director.said().includes(t)), ...director.said()]);
      }
    }
    if (shown) put(sight);
  });
  /* the city stands still behind the cover desk, so no frame would take the balloon away */
  const unsubscribe = store.subscribe(() => {
    moved();
    if (behind() || store.get().shown === null) dismiss();
  });
  const unhear = watchDeeds((deed, what) => director[deed](now(), what));
  if (import.meta.env.DEV)
    addEventListener('spidy-dev:say', e => director.force(now(), (e as CustomEvent<Quip>).detail), {signal});

  const listen = <K extends keyof DocumentEventMap>(name: K, f: (e: DocumentEventMap[K]) => void) =>
    document.addEventListener(name, f, {signal, passive: true});
  const stir = () => director.stir(now());
  (['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'] as const).forEach(n => listen(n, stir));

  let over: Element | null = null;
  const point = (target: EventTarget | null) => {
    const el = (target as Element | null)?.closest?.(TARGETS) ?? null,
      card = store.get().shown;
    if (el === over) return;
    over = el;
    director.point(now(), el && card !== null ? about(el, stops[card]) : null);
  };
  listen('pointerover', e => point(e.target));
  listen('focusin', e => point(e.target));
  /* a finger does not rest on anything: the tap itself is the question */
  listen('pointerout', e => e.pointerType !== 'touch' && point(e.relatedTarget));

  let left = 0;
  listen('visibilitychange', () => {
    if (document.hidden) {
      left = now();
      dismiss();
    } else if (left) director.returned(now(), now() - left);
  });

  return () => {
    dismiss();
    clearTimeout(leaving);
    layer.removeAttribute('data-off');
    life.abort();
    unwatch();
    unsubscribe();
    unhear();
  };
}
